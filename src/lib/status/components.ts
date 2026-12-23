import { allOf, anyOf, isSingleMonitor, monitor, monitorIds, type HealthExpr } from "./health";

/**
 * Configuration métier des composants affichés. Les moniteurs Uptime Robot
 * sont atomiques ; un composant combine un ou plusieurs moniteurs via une
 * expression de santé (voir ./health.ts).
 *
 * Les moniteurs absents de cette configuration (ex. « Boutique »,
 * « API Chauffagistes (Legacy) ») ne sont pas affichés.
 */

export const MONITOR = {
    SITE_WEB: 804007745,
    HEATBOARD: 804007752,
    BITCOIN_SERVICES: 804008019,
    HISTORY_SERVER: 804008044,
    AUTH_FRONT: 804008144,
    AUTH_API: 804008149,
    CK_PROXY: 804008741,
    POOL_A: 804008814,
    NODE_A: 804008827,
    POOL_B: 804255946,
    API_CHAUFFAGISTES: 804671061,
    NODE_B: 804883319,
} as const;

export interface ComponentDef {
    /** Identifiant stable (référencé par les incidents et maintenances en base) */
    id: string;
    /** Nom affiché. Facultatif pour un moniteur seul : son nom Uptime Robot est utilisé. */
    name?: string;
    description?: string;
    health: HealthExpr;
    /**
     * Composant critique : sa panne est une panne majeure, affichée en plein
     * écran (ex. le proxy, point d'entrée unique des mineurs).
     */
    critical?: boolean;
    /**
     * Détail affiché à l'utilisateur, par sous-ensemble de moniteurs (ex. une
     * section par instance). Omis : le regroupement reste opaque, ce qui
     * convient quand la distinction n'a d'intérêt qu'en interne.
     */
    breakdown?: { name: string; monitorIds: readonly number[] }[];
}

export interface ComponentGroupDef {
    id: string;
    name: string;
    components: ComponentDef[];
}

/** Composant constitué d'un seul moniteur, affiché sous son nom Uptime Robot. */
export function single(id: string, monitorId: number, options: Omit<ComponentDef, "id" | "health"> = {}): ComponentDef {
    return { id, health: monitor(monitorId), ...options };
}

/** Composant regroupant plusieurs moniteurs. */
export function grouped(id: string, name: string, health: HealthExpr, options: Omit<ComponentDef, "id" | "name" | "health"> = {}): ComponentDef {
    return { id, name, health, ...options };
}

export const COMPONENT_GROUPS: ComponentGroupDef[] = [
    {
        id: "minage",
        name: "Minage",
        components: [
            single("ck-proxy", MONITOR.CK_PROXY, {
                critical: true,
                description: "Point d'entrée stratum des mineurs",
            }),
            grouped(
                "pool",
                "Pool de minage",
                // Deux instances redondantes : en panne seulement si les deux
                // ckpool, ou les deux nœuds, tombent en même temps.
                allOf(
                    anyOf(monitor(MONITOR.POOL_A), monitor(MONITOR.POOL_B)),
                    anyOf(monitor(MONITOR.NODE_A), monitor(MONITOR.NODE_B)),
                ),
                {
                    description: "ckpool + nœud Bitcoin, redondés sur deux instances",
                    breakdown: [
                        { name: "Instance A", monitorIds: [MONITOR.POOL_A, MONITOR.NODE_A] },
                        { name: "Instance B", monitorIds: [MONITOR.POOL_B, MONITOR.NODE_B] },
                    ],
                },
            ),
        ],
    },
    {
        id: "services",
        name: "Services",
        components: [
            single("site-web", MONITOR.SITE_WEB),
            single("heatboard", MONITOR.HEATBOARD),
            single("api", MONITOR.API_CHAUFFAGISTES),
            // Le front et l'API d'auth ne vont pas l'un sans l'autre.
            grouped("auth", "Authentification", allOf(monitor(MONITOR.AUTH_FRONT), monitor(MONITOR.AUTH_API)), {
                description: "Connexion aux services Chauffagistes",
            }),
        ],
    },
    {
        id: "infrastructure",
        name: "Infrastructure",
        components: [
            single("bitcoin-services", MONITOR.BITCOIN_SERVICES),
            single("history-server", MONITOR.HISTORY_SERVER),
        ],
    },
];

export function allComponentDefs(groups: ComponentGroupDef[] = COMPONENT_GROUPS): ComponentDef[] {
    return groups.flatMap(g => g.components);
}

export function monitorIdsOf(def: ComponentDef): number[] {
    return monitorIds(def.health);
}

/**
 * Nom affiché d'un composant : son nom déclaré, sinon le nom Uptime Robot de
 * son moniteur (composant à moniteur unique), sinon son id.
 */
export function componentName(def: ComponentDef, monitorName: (id: number) => string | undefined = () => undefined): string {
    return def.name ?? (isSingleMonitor(def.health) ? monitorName(def.health.id) : undefined) ?? def.id;
}
