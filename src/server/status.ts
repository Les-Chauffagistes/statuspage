import "server-only";
import {
    aggregate, createContext, criticalOutages, isComponentHidden, overallStatus,
    type GroupView, type OverallStatus,
} from "@/lib/status/aggregate";
import { allComponentDefs, COMPONENT_GROUPS } from "@/lib/status/components";
import { componentDetail, type ComponentDetail } from "@/lib/status/detail";
import { maintenancePhase } from "@/lib/status/labels";
import { getIncidentsForComponent, getOpenIncidents } from "./incidents";
import { logger } from "./logger";
import { getCurrentAndUpcomingMaintenances } from "./maintenances";
import { getMonitors } from "./monitors";

export interface StatusView {
    groups: GroupView[];
    overall: OverallStatus;
    /** `null` si les données Uptime Robot sont indisponibles */
    fetchedAt: number | null;
    stale: boolean;
    names: Map<string, string>;
    openIncidents: Awaited<ReturnType<typeof getOpenIncidents>>;
    maintenances: Awaited<ReturnType<typeof getCurrentAndUpcomingMaintenances>>;
    critical: GroupView["components"];
}

export async function getStatusView(now = new Date()): Promise<StatusView> {
    const [monitors, openIncidents, maintenances] = await Promise.all([
        getMonitors().catch(error => {
            logger.error("Données Uptime Robot indisponibles", { error: String(error) });
            return null;
        }),
        getOpenIncidents(),
        getCurrentAndUpcomingMaintenances(now),
    ]);

    const maintenanceComponentIds = new Set(
        maintenances.filter(m => maintenancePhase(m, now) === "in_progress").flatMap(m => m.components),
    );

    const groups = monitors
        ? aggregate({
            monitors: monitors.data,
            now: Math.floor(now.getTime() / 1000),
            groups: COMPONENT_GROUPS,
            maintenanceComponentIds,
        })
        : [];

    return {
        groups,
        overall: overallStatus(groups, openIncidents.map(i => i.impact)),
        fetchedAt: monitors?.fetchedAt ?? null,
        stale: monitors?.stale ?? true,
        names: new Map(groups.flatMap(g => g.components.map(c => [c.id, c.name] as const))),
        openIncidents,
        maintenances,
        critical: criticalOutages(groups),
    };
}

export interface ComponentPageData {
    detail: ComponentDetail;
    fetchedAt: number;
    stale: boolean;
    incidents: Awaited<ReturnType<typeof getIncidentsForComponent>>;
    maintenances: Awaited<ReturnType<typeof getCurrentAndUpcomingMaintenances>>;
}

/**
 * Données de la page d'un composant. `null` si le composant n'existe pas, est
 * masqué, ou si les données Uptime Robot sont indisponibles.
 */
export async function getComponentPage(componentId: string, now = new Date()): Promise<ComponentPageData | null> {
    const def = allComponentDefs().find(c => c.id === componentId);
    if (!def) return null;

    const [monitors, incidents, maintenances] = await Promise.all([
        getMonitors().catch(error => {
            logger.error("Données Uptime Robot indisponibles", { error: String(error) });
            return null;
        }),
        getIncidentsForComponent(componentId),
        getCurrentAndUpcomingMaintenances(now),
    ]);
    if (!monitors) return null;

    const ctx = createContext(monitors.data, Math.floor(now.getTime() / 1000));
    if (isComponentHidden(def, ctx.byId)) return null;

    const relevant = maintenances.filter(m => m.components.includes(componentId));
    const inMaintenance = new Set(relevant.some(m => maintenancePhase(m, now) === "in_progress") ? [componentId] : []);

    return {
        detail: componentDetail(def, ctx, inMaintenance),
        fetchedAt: monitors.fetchedAt,
        stale: monitors.stale,
        incidents,
        maintenances: relevant,
    };
}
