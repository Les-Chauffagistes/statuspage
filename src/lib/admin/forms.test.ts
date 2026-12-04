import { describe, expect, it } from "vitest";
import { createIncidentSchema, formToObject, maintenanceSchema } from "./forms";

function form(entries: [string, string][]) {
    const f = new FormData();
    for (const [k, v] of entries) f.append(k, v);
    return f;
}

describe("formulaires admin", () => {
    it("valide un incident et dédoublonne les composants", () => {
        const data = formToObject(form([
            ["title", "Proxy injoignable"], ["impact", "CRITICAL"], ["status", "INVESTIGATING"],
            ["components", "ck-proxy"], ["components", "ck-proxy"], ["message", "On regarde"],
        ]));
        const parsed = createIncidentSchema.parse(data);
        expect(parsed.components).toEqual(["ck-proxy"]);
    });

    it("refuse un composant inconnu ou un statut invalide", () => {
        const base = { title: "Titre ok", impact: "MINOR", status: "INVESTIGATING", message: "m" };
        expect(createIncidentSchema.safeParse({ ...base, components: ["inconnu"] }).success).toBe(false);
        expect(createIncidentSchema.safeParse({ ...base, status: "FOO", components: [] }).success).toBe(false);
    });

    it("accepte un incident sans composant", () => {
        const data = formToObject(form([["title", "Titre ok"], ["impact", "MINOR"], ["status", "RESOLVED"], ["message", "m"]]));
        expect(createIncidentSchema.parse(data).components).toEqual([]);
    });

    it("exige une fin de maintenance après le début", () => {
        const base = { title: "Maintenance", description: "d", components: ["pool"] };
        expect(maintenanceSchema.safeParse({
            ...base, scheduledStart: "2026-12-05T10:00:00.000Z", scheduledEnd: "2026-12-05T09:00:00.000Z",
        }).success).toBe(false);
        const ok = maintenanceSchema.parse({
            ...base, scheduledStart: "2026-12-05T10:00:00.000Z", scheduledEnd: "2026-12-05T11:00:00.000Z",
        });
        expect(ok.scheduledStart).toBeInstanceOf(Date);
    });
});
