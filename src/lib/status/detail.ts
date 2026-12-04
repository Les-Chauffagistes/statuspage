import { LogType, type Monitor } from "@/lib/uptimerobot/schema";
import {
    apiRatios, componentTimeline, componentView, monitorStatus,
    type ComponentStatus, type ComponentTimeline, type ComponentView, type RatioDays, type StatusContext,
} from "./aggregate";
import type { ComponentDef } from "./components";
import { isSingleMonitor, monitorIds } from "./health";
import type { Interval } from "./intervals";

export interface LatencyPoint {
    /** Timestamp unix, secondes */
    t: number;
    /** Temps de réponse, millisecondes */
    ms: number;
}

export interface LatencySeries {
    name: string;
    /** Du plus ancien au plus récent */
    points: LatencyPoint[];
    average: number | null;
    min: number | null;
    max: number | null;
}

export interface OutageEvent {
    start: number;
    end: number;
    /** La panne court toujours */
    ongoing: boolean;
    kind: "down" | "degraded";
    /** Cause rapportée par Uptime Robot, ou moniteurs concernés pour un regroupement */
    cause?: string;
}

export interface MonitorDetail {
    id: number;
    name: string;
    kind: string;
    intervalSeconds: number;
    status: ComponentStatus;
    uptime: Record<RatioDays, number | null>;
    averageLatency: number | null;
}

export interface ComponentDetail {
    view: ComponentView;
    /** Type de vérification et fréquence, pour un composant à moniteur unique */
    check?: { kind: string; intervalSeconds: number };
    latency: LatencySeries[];
    /** Détail par moniteur, seulement si le composant déclare un `breakdown` */
    members?: { name: string; monitors: MonitorDetail[] }[];
    outages: OutageEvent[];
}

const MONITOR_KIND: Record<number, string> = {
    1: "HTTP(S)",
    2: "Mot-clé",
    3: "Ping",
    4: "Port",
    5: "Heartbeat",
};

export function monitorKind(type: number): string {
    return MONITOR_KIND[type] ?? "Autre";
}

/** Points de latence d'un moniteur, du plus ancien au plus récent. */
export function latencyPoints(monitor: Monitor | undefined): LatencyPoint[] {
    return (monitor?.response_times ?? [])
        .map(r => ({ t: r.datetime, ms: r.value }))
        .toSorted((a, b) => a.t - b.t);
}

/** Moyenne de plusieurs séries, regroupées par tranches de `bucketSeconds`. */
export function mergeLatency(series: readonly LatencyPoint[][], bucketSeconds = 3600): LatencyPoint[] {
    const buckets = new Map<number, number[]>();
    for (const point of series.flat()) {
        const key = Math.floor(point.t / bucketSeconds) * bucketSeconds;
        buckets.set(key, [...(buckets.get(key) ?? []), point.ms]);
    }
    return [...buckets.entries()]
        .map(([t, values]) => ({ t, ms: Math.round(values.reduce((a, b) => a + b, 0) / values.length) }))
        .toSorted((a, b) => a.t - b.t);
}

export function toSeries(name: string, points: LatencyPoint[]): LatencySeries {
    const values = points.map(p => p.ms);
    return {
        name,
        points,
        average: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
        min: values.length ? Math.min(...values) : null,
        max: values.length ? Math.max(...values) : null,
    };
}

/** Cause de la panne d'un moniteur débutant dans [start, end[. */
export function downReason(monitor: Monitor | undefined, [start, end]: Interval): string | undefined {
    const log = monitor?.logs
        .filter(l => l.type === LogType.DOWN && l.datetime >= start && l.datetime < end)
        .toSorted((a, b) => a.datetime - b.datetime)[0];
    return log?.reason?.detail;
}

/** Pannes et dégradations, de la plus récente à la plus ancienne. */
export function outageEvents(
    timeline: ComponentTimeline,
    now: number,
    cause: (interval: Interval) => string | undefined = () => undefined,
    limit = 20,
): OutageEvent[] {
    const events: OutageEvent[] = [
        ...timeline.down.map(i => ({ interval: i, kind: "down" as const })),
        ...timeline.degraded.map(i => ({ interval: i, kind: "degraded" as const })),
    ].map(({ interval, kind }) => ({
        start: interval[0],
        end: interval[1],
        ongoing: interval[1] >= now,
        kind,
        cause: cause(interval),
    }));
    return events.toSorted((a, b) => b.start - a.start).slice(0, limit);
}

function monitorDetail(id: number, ctx: StatusContext): MonitorDetail {
    const monitor = ctx.byId.get(id);
    return {
        id,
        name: monitor?.friendly_name ?? String(id),
        kind: monitorKind(monitor?.type ?? 0),
        intervalSeconds: monitor?.interval ?? 0,
        status: monitorStatus(monitor),
        uptime: apiRatios(monitor),
        averageLatency: toSeries("", latencyPoints(monitor)).average,
    };
}

/**
 * Détail d'un composant pour sa page dédiée. Un regroupement sans `breakdown`
 * reste opaque : une seule courbe de latence (moyenne de ses moniteurs) et
 * aucune mention des moniteurs internes.
 */
export function componentDetail(
    def: ComponentDef,
    ctx: StatusContext,
    maintenanceComponentIds: ReadonlySet<string> = new Set(),
): ComponentDetail {
    const view = componentView(def, ctx, maintenanceComponentIds);
    const timeline = componentTimeline(def.health, ctx.timelines);
    const ids = monitorIds(def.health);

    if (isSingleMonitor(def.health)) {
        const monitor = ctx.byId.get(def.health.id);
        return {
            view,
            check: monitor && { kind: monitorKind(monitor.type), intervalSeconds: monitor.interval },
            latency: [toSeries(view.name, latencyPoints(monitor))],
            outages: outageEvents(timeline, ctx.now, interval => downReason(monitor, interval)),
        };
    }

    if (def.breakdown) {
        // Cause d'une panne de regroupement : les moniteurs en panne à son début.
        const cause = ([start]: Interval) => ids
            .filter(id => (ctx.timelines.get(id)?.down ?? []).some(([s, e]) => s <= start && start < e))
            .map(id => ctx.byId.get(id)?.friendly_name ?? String(id))
            .join(", ") || undefined;
        return {
            view,
            latency: def.breakdown.flatMap(part => part.monitorIds)
                .map(id => toSeries(ctx.byId.get(id)?.friendly_name ?? String(id), latencyPoints(ctx.byId.get(id)))),
            members: def.breakdown.map(part => ({
                name: part.name,
                monitors: part.monitorIds.map(id => monitorDetail(id, ctx)),
            })),
            outages: outageEvents(timeline, ctx.now, cause),
        };
    }

    return {
        view,
        latency: [toSeries(view.name, mergeLatency(ids.map(id => latencyPoints(ctx.byId.get(id)))))],
        outages: outageEvents(timeline, ctx.now),
    };
}
