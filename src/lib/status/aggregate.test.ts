import { describe, expect, it } from "vitest";
import { LogType, type Monitor } from "@/lib/uptimerobot/schema";
import { DAY, NOW, log, monitor } from "@/test/fixtures";
import { aggregate, criticalOutages, dayStatus, overallStatus, SHORT_OUTAGE_SECONDS, type ComponentView } from "./aggregate";
import { grouped, single, type ComponentGroupDef } from "./components";
import { allOf, anyOf, monitor as m } from "./health";

const PROXY = 1, POOL_A = 2, NODE_A = 3, POOL_B = 4, NODE_B = 5, WEB = 6, AUTH_FRONT = 7, AUTH_API = 8;

const GROUPS: ComponentGroupDef[] = [
    {
        id: "minage",
        name: "Minage",
        components: [
            single("proxy", PROXY, { critical: true }),
            grouped(
                "pool",
                "Pool",
                allOf(anyOf(m(POOL_A), m(POOL_B)), anyOf(m(NODE_A), m(NODE_B))),
                {
                    breakdown: [
                        { name: "A", monitorIds: [POOL_A, NODE_A] },
                        { name: "B", monitorIds: [POOL_B, NODE_B] },
                    ],
                },
            ),
        ],
    },
    {
        id: "services",
        name: "Services",
        components: [
            single("web", WEB),
            grouped("auth", "Authentification", allOf(m(AUTH_FRONT), m(AUTH_API))),
        ],
    },
];

function run(statuses: Partial<Record<number, Monitor["status"]>>, logs: Partial<Record<number, Monitor["logs"]>> = {}, maintenance?: Set<string>) {
    const monitors = [PROXY, POOL_A, NODE_A, POOL_B, NODE_B, WEB, AUTH_FRONT, AUTH_API].map(id =>
        monitor(id, { status: statuses[id] ?? 2, logs: logs[id] ?? [] }));
    return aggregate({ monitors, now: NOW, groups: GROUPS, maintenanceComponentIds: maintenance });
}

function component(groups: ReturnType<typeof run>, id: string): ComponentView {
    const c = groups.flatMap(g => g.components).find(x => x.id === id);
    if (!c) throw new Error(`composant ${id} absent`);
    return c;
}

describe("agrégation du cluster pool", () => {
    it("tout est up → opérationnel", () => {
        const groups = run({});
        expect(component(groups, "pool").status).toBe("operational");
        expect(overallStatus(groups)).toBe("operational");
    });

    it("une instance entière down → dégradé, pas en panne", () => {
        const groups = run({ [POOL_A]: 9, [NODE_A]: 9 });
        expect(component(groups, "pool").status).toBe("degraded");
        expect(overallStatus(groups)).toBe("degraded");
    });

    it("ckpool-A et node-B down (rôles différents) → dégradé seulement", () => {
        expect(component(run({ [POOL_A]: 9, [NODE_B]: 9 }), "pool").status).toBe("degraded");
    });

    it("ckpool-A ET ckpool-B down → en panne", () => {
        const groups = run({ [POOL_A]: 9, [POOL_B]: 9 });
        expect(component(groups, "pool").status).toBe("down");
        expect(overallStatus(groups)).toBe("partial_outage");
    });

    it("node-A ET node-B down → en panne", () => {
        expect(component(run({ [NODE_A]: 9, [NODE_B]: 9 }), "pool").status).toBe("down");
    });

    it("expose le détail par instance", () => {
        const pool = component(run({ [POOL_A]: 9 }), "pool");
        expect(pool.breakdown?.map(i => i.members.map(m => m.status))).toEqual([
            ["down", "operational"],
            ["operational", "operational"],
        ]);
    });

    it("historique : panne seulement pendant le recouvrement des deux ckpool", () => {
        const groups = run({}, {
            [POOL_A]: [log(LogType.UP, NOW - 3000), log(LogType.DOWN, NOW - 5000)],
            [POOL_B]: [log(LogType.UP, NOW - 2000), log(LogType.DOWN, NOW - 4000)],
        });
        const today = component(groups, "pool").history.at(-1)!;
        expect(today.downSeconds).toBe(1000); // [NOW-4000, NOW-3000[
        expect(today.degradedSeconds).toBe(2000); // [NOW-5000, NOW-4000[ ∪ [NOW-3000, NOW-2000[
        expect(today.status).toBe("down");
    });

    it("ratios du cluster calculés sur la panne conjointe", () => {
        const groups = run({}, {
            [NODE_A]: [log(LogType.UP, NOW - DAY / 2), log(LogType.DOWN, NOW - DAY / 2 - 864)],
            [NODE_B]: [log(LogType.UP, NOW - DAY / 2), log(LogType.DOWN, NOW - DAY / 2 - 864)],
        });
        expect(component(groups, "pool").uptime[1]).toBeCloseTo(99, 5);
    });
});

describe("regroupement en série (auth front + API)", () => {
    it("un seul composant affiché, sans détail interne", () => {
        const auth = component(run({}), "auth");
        expect(auth.name).toBe("Authentification");
        expect(auth.breakdown).toBeUndefined();
        expect(run({}).flatMap(g => g.components).map(c => c.id)).not.toContain("auth-front");
    });

    it("le front OU l'API en panne → composant en panne", () => {
        expect(component(run({ [AUTH_FRONT]: 9 }), "auth").status).toBe("down");
        expect(component(run({ [AUTH_API]: 9 }), "auth").status).toBe("down");
    });

    it("historique : union des pannes du front et de l'API", () => {
        const groups = run({}, {
            [AUTH_FRONT]: [log(LogType.UP, NOW - 3000), log(LogType.DOWN, NOW - 4000)],
            [AUTH_API]: [log(LogType.UP, NOW - 1000), log(LogType.DOWN, NOW - 2000)],
        });
        const today = component(groups, "auth").history.at(-1)!;
        expect(today.downSeconds).toBe(2000);
        expect(today.degradedSeconds).toBe(0);
    });
});

describe("statut global", () => {
    it("proxy (critique) down → panne majeure", () => {
        const groups = run({ [PROXY]: 9, [POOL_A]: 9 });
        expect(overallStatus(groups)).toBe("major_outage");
        expect(criticalOutages(groups).map(c => c.id)).toEqual(["proxy"]);
    });

    it("service non critique down → panne partielle, sans plein écran", () => {
        const groups = run({ [WEB]: 9 });
        expect(overallStatus(groups)).toBe("partial_outage");
        expect(criticalOutages(groups)).toEqual([]);
    });

    it("donne la date de début de la panne en cours", () => {
        const groups = run({ [PROXY]: 9 }, { [PROXY]: [log(LogType.DOWN, NOW - 120), log(LogType.UP, NOW - DAY)] });
        expect(component(groups, "proxy").downSince).toBe(NOW - 120);
    });

    it("un incident ouvert remonte le statut global", () => {
        const groups = run({});
        expect(overallStatus(groups, ["MINOR"])).toBe("degraded");
        expect(overallStatus(groups, ["MAJOR", "MINOR"])).toBe("partial_outage");
    });

    it("maintenance en cours → composant en maintenance, pas en panne", () => {
        const groups = run({ [WEB]: 9 }, {}, new Set(["web"]));
        expect(component(groups, "web").status).toBe("maintenance");
        expect(overallStatus(groups)).toBe("maintenance");
    });

    it("masque les composants dont tous les moniteurs sont en pause", () => {
        const groups = run({ [WEB]: 0, [AUTH_FRONT]: 0, [AUTH_API]: 0 });
        expect(groups.map(g => g.id)).toEqual(["minage"]);
    });

    it("utilise les ratios fournis par Uptime Robot pour un moniteur simple", () => {
        const monitors = [monitor(WEB, { custom_uptime_ratio: "100.000-99.500-99.000-98.250" })];
        const [group] = aggregate({ monitors, now: NOW, groups: [GROUPS[1]] });
        expect(group.components[0].uptime).toEqual({ 1: 100, 7: 99.5, 30: 99, 90: 98.25 });
        expect(group.components[0].history).toHaveLength(90);
    });
});

describe("statut d'une journée", () => {
    const H = 3600;

    it("coupure brève (≤ 10 min) → vert nuancé, pas rouge", () => {
        expect(dayStatus(24 * H, 5 * 60, 0)).toBe("minor");
        expect(dayStatus(24 * H, SHORT_OUTAGE_SECONDS, 0)).toBe("minor");
        expect(dayStatus(24 * H, 0, 4 * 60)).toBe("minor");
        expect(dayStatus(24 * H, 4 * 60, 5 * 60)).toBe("minor");
    });

    it("au-delà de 10 min de panne → rouge", () => {
        expect(dayStatus(24 * H, SHORT_OUTAGE_SECONDS + 1, 0)).toBe("down");
    });

    it("panne courte mais dégradation longue → orange", () => {
        expect(dayStatus(24 * H, 5 * 60, 30 * 60)).toBe("degraded");
        expect(dayStatus(24 * H, 0, 11 * 60)).toBe("degraded");
    });

    it("aucune coupure ou pas de données", () => {
        expect(dayStatus(24 * H, 0, 0)).toBe("operational");
        expect(dayStatus(0, 0, 0)).toBe("nodata");
    });

    it("s'applique à l'historique d'un moniteur", () => {
        const groups = run({}, { [WEB]: [log(LogType.UP, NOW - 1000), log(LogType.DOWN, NOW - 1300)] });
        expect(component(groups, "web").history.at(-1)).toMatchObject({ status: "minor", downSeconds: 300 });
    });
});
