import { describe, expect, it } from "vitest";
import { LogType, type Monitor } from "@/lib/uptimerobot/schema";
import { NOW, log, monitor } from "@/test/fixtures";
import { createContext } from "./aggregate";
import { grouped, single } from "./components";
import { componentDetail, downReason, latencyPoints, mergeLatency, outageEvents, toSeries } from "./detail";
import { allOf, anyOf, monitor as m } from "./health";

const rt = (datetime: number, value: number) => ({ datetime, value });

describe("latence", () => {
    it("remet les points dans l'ordre chronologique", () => {
        const mon = monitor(1, { response_times: [rt(300, 30), rt(100, 10), rt(200, 20)] });
        expect(latencyPoints(mon).map(p => p.t)).toEqual([100, 200, 300]);
    });

    it("moyenne plusieurs séries par tranche horaire", () => {
        const merged = mergeLatency([
            [{ t: 3600, ms: 100 }, { t: 7200, ms: 300 }],
            [{ t: 3660, ms: 200 }],
        ]);
        expect(merged).toEqual([{ t: 3600, ms: 150 }, { t: 7200, ms: 300 }]);
    });

    it("calcule moyenne, min et max", () => {
        expect(toSeries("x", [{ t: 1, ms: 100 }, { t: 2, ms: 300 }])).toMatchObject({ average: 200, min: 100, max: 300 });
        expect(toSeries("x", [])).toMatchObject({ average: null, min: null, max: null });
    });
});

describe("pannes récentes", () => {
    it("liste pannes et dégradations, de la plus récente à la plus ancienne", () => {
        const events = outageEvents({ down: [[10, 20], [100, 200]], degraded: [[50, 60]], monitored: [] }, 200);
        expect(events.map(e => [e.start, e.kind, e.ongoing])).toEqual([
            [100, "down", true],
            [50, "degraded", false],
            [10, "down", false],
        ]);
    });

    it("retrouve la cause dans les logs", () => {
        const mon = monitor(1, {
            logs: [{ type: LogType.DOWN, datetime: 150, duration: 10, reason: { code: "502", detail: "Bad Gateway" } }],
        });
        expect(downReason(mon, [150, 160])).toBe("Bad Gateway");
        expect(downReason(mon, [10, 20])).toBeUndefined();
    });
});

describe("componentDetail", () => {
    const monitors: Monitor[] = [
        monitor(1, {
            friendly_name: "Site", type: 1, status: 9, response_times: [rt(NOW - 100, 200)],
            logs: [{ type: LogType.DOWN, datetime: NOW - 600, duration: 600, reason: { code: "503", detail: "Service Unavailable" } }],
        }),
        monitor(2, { friendly_name: "Front", response_times: [rt(NOW - 3600, 100)] }),
        monitor(3, { friendly_name: "API", response_times: [rt(NOW - 3600, 300)] }),
        monitor(4, { friendly_name: "Pool A", status: 9, logs: [log(LogType.DOWN, NOW - 300)] }),
        monitor(5, { friendly_name: "Pool B" }),
    ];
    const ctx = createContext(monitors, NOW);

    it("moniteur seul : type de vérification, latence et cause des pannes", () => {
        const detail = componentDetail(single("site", 1), ctx);
        expect(detail.check).toEqual({ kind: "HTTP(S)", intervalSeconds: 300 });
        expect(detail.latency).toHaveLength(1);
        expect(detail.outages[0]).toMatchObject({ kind: "down", ongoing: true, cause: "Service Unavailable" });
        expect(detail.members).toBeUndefined();
    });

    it("regroupement opaque : une seule courbe moyenne, aucun moniteur interne exposé", () => {
        const detail = componentDetail(grouped("auth", "Authentification", allOf(m(2), m(3))), ctx);
        expect(detail.latency).toHaveLength(1);
        expect(detail.latency[0]).toMatchObject({ name: "Authentification", average: 200 });
        expect(detail.members).toBeUndefined();
        expect(JSON.stringify(detail)).not.toContain("Front");
    });

    it("regroupement avec détail : une courbe et une fiche par moniteur, cause = moniteurs en panne", () => {
        const def = grouped("pool", "Pool", anyOf(m(4), m(5)), {
            breakdown: [{ name: "A", monitorIds: [4] }, { name: "B", monitorIds: [5] }],
        });
        const detail = componentDetail(def, ctx);
        expect(detail.latency.map(s => s.name)).toEqual(["Pool A", "Pool B"]);
        expect(detail.members?.map(p => p.monitors.map(x => x.status))).toEqual([["down"], ["operational"]]);
        expect(detail.outages[0]).toMatchObject({ kind: "degraded", cause: "Pool A" });
    });
});
