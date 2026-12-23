import { describe, expect, it } from "vitest";
import { LogType } from "@/lib/uptimerobot/schema";
import { DAY, NOW, log, monitor } from "@/test/fixtures";
import { buildTimeline } from "./timeline";

const START = NOW - 10 * DAY;

describe("buildTimeline", () => {
    it("reconstruit les pannes à partir des transitions (logs du plus récent au plus ancien)", () => {
        const m = monitor(1, {
            logs: [log(LogType.UP, NOW - 100), log(LogType.DOWN, NOW - 400), log(LogType.UP, START + 10)],
        });
        const tl = buildTimeline(m, START, NOW);
        expect(tl.down).toEqual([[NOW - 400, NOW - 100]]);
        expect(tl.monitored).toEqual([[START, NOW]]);
    });

    it("prolonge la panne en cours jusqu'à maintenant", () => {
        const m = monitor(1, { status: 9, logs: [log(LogType.DOWN, NOW - 60)] });
        expect(buildTimeline(m, START, NOW).down).toEqual([[NOW - 60, NOW]]);
    });

    it("exclut les pauses de la période surveillée", () => {
        const m = monitor(1, { logs: [log(LogType.STARTED, NOW - 100), log(LogType.PAUSED, NOW - 300)] });
        const tl = buildTimeline(m, START, NOW);
        expect(tl.monitored).toEqual([[START, NOW - 300], [NOW - 100, NOW]]);
        expect(tl.down).toEqual([]);
    });

    it("sans logs, applique l'état courant depuis la création", () => {
        const m = monitor(1, { status: 9, create_datetime: NOW - DAY, logs: [] });
        expect(buildTimeline(m, START, NOW).down).toEqual([[NOW - DAY, NOW]]);
    });

    it("ignore la période antérieure à la création", () => {
        const m = monitor(1, { create_datetime: NOW + 10 });
        expect(buildTimeline(m, START, NOW)).toEqual({ down: [], monitored: [] });
    });
});
