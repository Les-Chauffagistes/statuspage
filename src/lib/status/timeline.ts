import { LogType, MonitorStatus, type Monitor } from "@/lib/uptimerobot/schema";
import { normalize, type Interval } from "./intervals";

export interface MonitorTimeline {
    /** Périodes pendant lesquelles le moniteur était en panne */
    down: Interval[];
    /** Périodes réellement surveillées (hors pause, après création) */
    monitored: Interval[];
}

type State = "up" | "down" | "paused";

function stateOfLog(type: number): State | null {
    switch (type) {
        case LogType.DOWN: return "down";
        case LogType.UP:
        case LogType.STARTED: return "up";
        case LogType.PAUSED: return "paused";
        default: return null;
    }
}

function stateOfStatus(status: number): State {
    if (status === MonitorStatus.DOWN) return "down";
    if (status === MonitorStatus.PAUSED) return "paused";
    return "up";
}

/**
 * Reconstruit la chronologie d'un moniteur sur [windowStart, now[ à partir de
 * ses logs. Chaque log marque une transition d'état valable jusqu'au log
 * suivant (ou jusqu'à maintenant pour le dernier). Avant le premier log de la
 * fenêtre, le moniteur est supposé « up » s'il existait déjà.
 */
export function buildTimeline(monitor: Monitor, windowStart: number, now: number): MonitorTimeline {
    const start = Math.max(windowStart, monitor.create_datetime);
    if (start >= now) return { down: [], monitored: [] };

    const transitions = monitor.logs
        .map(log => ({ at: log.datetime, state: stateOfLog(log.type) }))
        .filter((t): t is { at: number; state: State } => t.state !== null)
        .toSorted((a, b) => a.at - b.at);

    if (transitions.length === 0) {
        // Aucune transition dans la fenêtre : l'état courant vaut pour toute la période.
        transitions.push({ at: start, state: stateOfStatus(monitor.status) });
    } else if (transitions[0].at > start) {
        transitions.unshift({ at: start, state: "up" });
    }

    const down: Interval[] = [];
    const monitored: Interval[] = [];
    transitions.forEach((t, i) => {
        const s = Math.max(t.at, start);
        const e = Math.min(transitions[i + 1]?.at ?? now, now);
        if (e <= s) return;
        if (t.state !== "paused") monitored.push([s, e]);
        if (t.state === "down") down.push([s, e]);
    });

    return { down: normalize(down), monitored: normalize(monitored) };
}
