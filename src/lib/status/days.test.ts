import { describe, expect, it } from "vitest";
import { lastDays } from "./days";

describe("lastDays", () => {
    it("découpe en jours civils de Paris, aujourd'hui inclus", () => {
        // 2026-12-04T12:00:00Z → 13 h à Paris (UTC+1)
        const days = lastDays(3, Date.UTC(2026, 11, 4, 12) / 1000);
        expect(days.map(d => d.key)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
        expect(days[2].start).toBe(Date.UTC(2026, 11, 3, 23) / 1000);
        expect(days[2].end - days[2].start).toBe(86_400);
    });

    it("gère le passage à l'heure d'été (jour de 23 h)", () => {
        const days = lastDays(1, Date.UTC(2026, 2, 29, 12) / 1000);
        expect(days[0].key).toBe("2026-03-29");
        expect(days[0].end - days[0].start).toBe(23 * 3600);
    });

    it("rattache 00h30 à Paris au bon jour", () => {
        // 2026-12-04T23:30:00Z = 2026-12-05 00:30 à Paris
        const days = lastDays(1, Date.UTC(2026, 11, 4, 23, 30) / 1000);
        expect(days[0].key).toBe("2026-12-05");
    });
});
