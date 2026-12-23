"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/admin/forms";
import type { IncidentImpactValue, IncidentStatusValue } from "@/lib/status/labels";
import type { ComponentOption } from "@/server/component-options";
import styles from "../admin.module.css";
import { ComponentChecks } from "./ComponentChecks";
import { ImpactSelect, StatusSelect } from "./Fields";
import { FormFeedback } from "./FormFeedback";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

const MARKDOWN_HINT = "Markdown accepté (liens, listes, **gras**…).";

export function CreateIncidentForm({ action, options }: { action: Action; options: ComponentOption[] }) {
    const [state, formAction, pending] = useActionState(action, {});
    return (
        <form action={formAction} className={`card ${styles.form}`}>
            <label>
                Titre
                <input name="title" required minLength={3} maxLength={200} placeholder="Ex. Connexion au proxy impossible" />
            </label>
            <div className={styles.row}>
                <ImpactSelect />
                <StatusSelect />
            </div>
            <ComponentChecks options={options} />
            <label>
                Premier message
                <textarea name="message" required maxLength={10_000} placeholder="Nous enquêtons sur…" />
                <span className={styles.hint}>{MARKDOWN_HINT}</span>
            </label>
            <FormFeedback state={state} />
            <div className={styles.actions}>
                <button type="submit" className="primary" disabled={pending}>
                    {pending ? "Publication…" : "Publier l'incident"}
                </button>
            </div>
        </form>
    );
}

export function EditIncidentForm({
    action, options, defaults,
}: {
    action: Action;
    options: ComponentOption[];
    defaults: { title: string; impact: IncidentImpactValue; components: string[] };
}) {
    const [state, formAction, pending] = useActionState(action, {});
    return (
        <form action={formAction} className={`card ${styles.form}`}>
            <label>
                Titre
                <input name="title" required minLength={3} maxLength={200} defaultValue={defaults.title} />
            </label>
            <div className={styles.row}>
                <ImpactSelect defaultValue={defaults.impact} />
            </div>
            <ComponentChecks options={options} selected={defaults.components} />
            <FormFeedback state={state} />
            <div className={styles.actions}>
                <button type="submit" className="secondary" disabled={pending}>
                    {pending ? "Enregistrement…" : "Enregistrer"}
                </button>
            </div>
        </form>
    );
}

export function IncidentUpdateForm({ action, currentStatus }: { action: Action; currentStatus: IncidentStatusValue }) {
    const [state, formAction, pending] = useActionState(action, {});
    return (
        // `key` sur l'état : le formulaire est vidé après chaque publication réussie.
        <form action={formAction} className={`card ${styles.form}`} key={state.savedAt ?? 0}>
            <StatusSelect defaultValue={currentStatus} />
            <label>
                Message
                <textarea name="message" required maxLength={10_000} />
                <span className={styles.hint}>{MARKDOWN_HINT}</span>
            </label>
            <FormFeedback state={state} success="Mise à jour publiée" />
            <div className={styles.actions}>
                <button type="submit" className="primary" disabled={pending}>
                    {pending ? "Publication…" : "Publier la mise à jour"}
                </button>
            </div>
        </form>
    );
}
