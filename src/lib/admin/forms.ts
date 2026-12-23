import { z } from "zod";
import { allComponentDefs } from "@/lib/status/components";

const componentIds = new Set(allComponentDefs().map(c => c.id));

const components = z
    .array(z.string())
    .transform(ids => [...new Set(ids)])
    .refine(ids => ids.every(id => componentIds.has(id)), "Composant inconnu");

const status = z.enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"], {
    error: "Statut invalide",
});
const impact = z.enum(["MINOR", "MAJOR", "CRITICAL"], { error: "Impact invalide" });
const title = z.string().trim().min(3, "Titre trop court").max(200, "Titre trop long");
const message = z.string().trim().min(1, "Message requis").max(10_000, "Message trop long");

/**
 * Les champs `datetime-local` n'ont pas de fuseau : le formulaire convertit
 * côté navigateur et envoie une date ISO avec décalage, qui fait foi.
 */
const isoDate = z.iso.datetime({ offset: true, error: "Date invalide" }).transform(s => new Date(s));

export const createIncidentSchema = z.object({ title, impact, status, components, message });
export const editIncidentSchema = z.object({ title, impact, components });
export const incidentUpdateSchema = z.object({ status, message });

export const maintenanceSchema = z
    .object({
        title,
        description: message,
        components,
        scheduledStart: isoDate,
        scheduledEnd: isoDate,
    })
    .refine(m => m.scheduledEnd > m.scheduledStart, {
        message: "La fin doit être après le début",
        path: ["scheduledEnd"],
    });

/** Convertit un FormData en objet simple (`components` multiple → tableau). */
export function formToObject(form: FormData): Record<string, unknown> {
    const obj: Record<string, unknown> = {};
    for (const key of new Set(form.keys())) {
        if (key.startsWith("$")) continue; // champs internes de React
        obj[key] = key === "components" ? form.getAll(key) : form.get(key);
    }
    obj.components ??= [];
    return obj;
}

/** `savedAt` change à chaque succès : sert de `key` pour réinitialiser un formulaire. */
export type FormState = { error?: string; ok?: boolean; savedAt?: number };

export function firstError(error: z.ZodError): string {
    return error.issues[0]?.message ?? "Formulaire invalide";
}
