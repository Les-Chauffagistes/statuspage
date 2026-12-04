import { MonitorStatus, type Monitor } from "@/lib/uptimerobot/schema";
import { componentName, type ComponentDef, type ComponentGroupDef } from "./components";
import { lastDays } from "./days";
import { downIntervals, isDown, isSingleMonitor, monitorIds, type HealthExpr } from "./health";
import { clip, subtract, totalDuration, union, type Interval } from "./intervals";
import { buildTimeline, type MonitorTimeline } from "./timeline";

export const HISTORY_DAYS = 90;
export const RATIO_DAYS = [1, 7, 30, 90] as const;
export type RatioDays = (typeof RATIO_DAYS)[number];

export type ComponentStatus = "operational" | "degraded" | "down" | "maintenance" | "unknown";
export type DayStatus = "operational" | "minor" | "degraded" | "down" | "nodata";

/** Au-delà de cette durée cumulée sur la journée, une coupure n'est plus considérée comme brève. */
export const SHORT_OUTAGE_SECONDS = 10 * 60;
export type OverallStatus = "operational" | "maintenance" | "degraded" | "partial_outage" | "major_outage";

export interface DayBar {
    key: string;
    status: DayStatus;
    downSeconds: number;
    degradedSeconds: number;
}

export interface MemberView {
    monitorId: number;
    name: string;
    status: ComponentStatus;
}

export interface ComponentView {
    id: string;
    name: string;
    description?: string;
    critical: boolean;
    status: ComponentStatus;
    /** Début de la panne en cours (secondes unix), si le composant est en panne */
    downSince?: number;
    /** Détail par sous-ensemble de moniteurs (si le composant en déclare un) */
    breakdown?: { name: string; members: MemberView[] }[];
    uptime: Record<RatioDays, number | null>;
    history: DayBar[];
}

export interface GroupView {
    id: string;
    name: string;
    components: ComponentView[];
}

export interface AggregateInput {
    monitors: readonly Monitor[];
    /** Timestamp courant, secondes unix */
    now: number;
    groups: ComponentGroupDef[];
    /** Composants actuellement en maintenance planifiée */
    maintenanceComponentIds?: ReadonlySet<string>;
}

export interface ComponentTimeline {
    down: Interval[];
    degraded: Interval[];
    monitored: Interval[];
}

export function monitorStatus(monitor: Monitor | undefined): ComponentStatus {
    switch (monitor?.status) {
        case MonitorStatus.UP: return "operational";
        case MonitorStatus.SEEMS_DOWN: return "degraded";
        case MonitorStatus.DOWN: return "down";
        default: return "unknown";
    }
}

/**
 * Statut courant d'un composant :
 * - « down » si son expression de santé est en panne ;
 * - « degraded » si un de ses moniteurs est en panne (ou semble l'être) sans
 *   que l'expression le soit (redondance qui joue son rôle) ;
 * - « unknown » si aucun moniteur n'a d'état connu.
 */
export function componentStatus(health: HealthExpr, byId: ReadonlyMap<number, Monitor>): ComponentStatus {
    const statusOf = (id: number) => monitorStatus(byId.get(id));
    if (isDown(health, id => statusOf(id) === "down")) return "down";

    const all = monitorIds(health).map(statusOf);
    if (all.some(s => s === "down" || s === "degraded")) return "degraded";
    if (all.every(s => s === "unknown")) return "unknown";
    return "operational";
}

export function componentTimeline(health: HealthExpr, timelines: ReadonlyMap<number, MonitorTimeline>): ComponentTimeline {
    const tl = (id: number) => timelines.get(id) ?? { down: [], monitored: [] };
    const ids = monitorIds(health);
    const down = downIntervals(health, id => tl(id).down);
    return {
        down,
        degraded: subtract(union(...ids.map(id => tl(id).down)), down),
        monitored: union(...ids.map(id => tl(id).monitored)),
    };
}

/**
 * Statut d'une journée de l'historique :
 * - plus de 10 min de panne → « down » ;
 * - sinon, plus de 10 min de panne + dégradation cumulées → « degraded » ;
 * - sinon, une coupure brève (≤ 10 min) → « minor », vert nuancé plutôt que rouge ;
 * - sinon « operational ».
 */
export function dayStatus(monitoredSeconds: number, downSeconds: number, degradedSeconds: number): DayStatus {
    if (monitoredSeconds === 0) return "nodata";
    if (downSeconds > SHORT_OUTAGE_SECONDS) return "down";
    if (downSeconds + degradedSeconds > SHORT_OUTAGE_SECONDS) return "degraded";
    if (downSeconds + degradedSeconds > 0) return "minor";
    return "operational";
}

function dayBars(t: ComponentTimeline, now: number): DayBar[] {
    return lastDays(HISTORY_DAYS, now).map(day => {
        const monitored = totalDuration(clip(t.monitored, day.start, day.end));
        const downSeconds = totalDuration(clip(t.down, day.start, day.end));
        const degradedSeconds = totalDuration(clip(t.degraded, day.start, day.end));
        return { key: day.key, status: dayStatus(monitored, downSeconds, degradedSeconds), downSeconds, degradedSeconds };
    });
}

export function computedRatios(t: ComponentTimeline, now: number): Record<RatioDays, number | null> {
    const entries = RATIO_DAYS.map(days => {
        const start = now - days * 86_400;
        const monitored = totalDuration(clip(t.monitored, start, now));
        const down = totalDuration(clip(t.down, start, now));
        return [days, monitored === 0 ? null : (1 - down / monitored) * 100] as const;
    });
    return Object.fromEntries(entries) as Record<RatioDays, number | null>;
}

export function apiRatios(monitor: Monitor | undefined): Record<RatioDays, number | null> {
    const values = monitor?.custom_uptime_ratio?.split("-").map(Number) ?? [];
    const entries = RATIO_DAYS.map((days, i) => {
        const v = values[i];
        return [days, v === undefined || Number.isNaN(v) ? null : v] as const;
    });
    return Object.fromEntries(entries) as Record<RatioDays, number | null>;
}

function isHidden(def: ComponentDef, byId: ReadonlyMap<number, Monitor>): boolean {
    // Un moniteur absent ou mis en pause n'est pas affiché.
    const monitors = monitorIds(def.health).map(id => byId.get(id));
    return monitors.every(m => m === undefined || m.status === MonitorStatus.PAUSED);
}

/** Données pré-calculées partagées par tous les composants d'un rendu. */
export interface StatusContext {
    now: number;
    byId: ReadonlyMap<number, Monitor>;
    timelines: ReadonlyMap<number, MonitorTimeline>;
}

export function createContext(monitors: readonly Monitor[], now: number): StatusContext {
    const windowStart = lastDays(HISTORY_DAYS, now)[0].start;
    return {
        now,
        byId: new Map(monitors.map(m => [m.id, m])),
        timelines: new Map(monitors.map(m => [m.id, buildTimeline(m, windowStart, now)])),
    };
}

export function componentView(
    def: ComponentDef,
    ctx: StatusContext,
    maintenanceComponentIds: ReadonlySet<string> = new Set(),
): ComponentView {
    const { byId, timelines, now } = ctx;
    const single = isSingleMonitor(def.health) ? byId.get(def.health.id) : undefined;
    let status = componentStatus(def.health, byId);
    const timeline = componentTimeline(def.health, timelines);

    // Moniteur seul : ratios d'Uptime Robot. Regroupement : recalculés sur la panne combinée.
    const uptime = isSingleMonitor(def.health) ? apiRatios(single) : computedRatios(timeline, now);
    const breakdown = def.breakdown?.map(part => ({
        name: part.name,
        members: part.monitorIds.map(id => ({
            monitorId: id,
            name: byId.get(id)?.friendly_name ?? String(id),
            status: monitorStatus(byId.get(id)),
        })),
    }));

    // Début de la panne en cours : dernier intervalle de panne qui court jusqu'à maintenant.
    const lastDown = timeline.down.at(-1);
    const downSince = status === "down" && lastDown && lastDown[1] >= now ? lastDown[0] : undefined;

    if (maintenanceComponentIds.has(def.id)) status = "maintenance";

    return {
        id: def.id,
        name: componentName(def, id => byId.get(id)?.friendly_name),
        description: def.description,
        critical: def.critical === true,
        status,
        downSince,
        breakdown,
        uptime,
        history: dayBars(timeline, now),
    };
}

export function isComponentHidden(def: ComponentDef, byId: ReadonlyMap<number, Monitor>): boolean {
    return isHidden(def, byId);
}

export function aggregate(input: AggregateInput): GroupView[] {
    const { monitors, now, groups, maintenanceComponentIds = new Set() } = input;
    const ctx = createContext(monitors, now);

    return groups
        .map(group => ({
            id: group.id,
            name: group.name,
            components: group.components
                .filter(def => !isHidden(def, ctx.byId))
                .map(def => componentView(def, ctx, maintenanceComponentIds)),
        }))
        .filter(group => group.components.length > 0);
}

export type IncidentImpactLevel = "MINOR" | "MAJOR" | "CRITICAL";

const OVERALL_RANK: Record<OverallStatus, number> = {
    operational: 0,
    maintenance: 1,
    degraded: 2,
    partial_outage: 3,
    major_outage: 4,
};

const IMPACT_TO_OVERALL: Record<IncidentImpactLevel, OverallStatus> = {
    MINOR: "degraded",
    MAJOR: "partial_outage",
    CRITICAL: "major_outage",
};

/**
 * Statut global : panne majeure si un composant critique est en panne,
 * sinon le pire des statuts des composants et des incidents ouverts.
 */
export function overallStatus(groups: readonly GroupView[], openIncidentImpacts: readonly IncidentImpactLevel[] = []): OverallStatus {
    const components = groups.flatMap(g => g.components);
    const candidates: OverallStatus[] = openIncidentImpacts.map(i => IMPACT_TO_OVERALL[i]);
    for (const c of components) {
        if (c.status === "down") candidates.push(c.critical ? "major_outage" : "partial_outage");
        else if (c.status === "degraded") candidates.push("degraded");
        else if (c.status === "maintenance") candidates.push("maintenance");
    }
    return candidates.reduce<OverallStatus>(
        (worst, s) => (OVERALL_RANK[s] > OVERALL_RANK[worst] ? s : worst),
        "operational",
    );
}

/** Composants critiques actuellement en panne (déclenchent l'affichage plein écran). */
export function criticalOutages(groups: readonly GroupView[]): ComponentView[] {
    return groups.flatMap(g => g.components).filter(c => c.critical && c.status === "down");
}
