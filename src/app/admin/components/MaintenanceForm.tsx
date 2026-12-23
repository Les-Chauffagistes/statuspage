"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/admin/forms";
import type { ComponentOption } from "@/server/component-options";
import styles from "../admin.module.css";
import { ComponentChecks } from "./ComponentChecks";
import { FormFeedback } from "./FormFeedback";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** Date → valeur d'un champ datetime-local, dans le fuseau du navigateur. */
function toLocalInput(date: Date | undefined): string {
    if (!date) return "";
    const d = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return d.toISOString().slice(0, 16);
}

/** Valeur datetime-local (heure locale du navigateur) → ISO avec fuseau. */
function toIso(local: string): string {
    return local ? new Date(local).toISOString() : "";
}

export function MaintenanceForm({
    action, options, defaults, submitLabel,
}: {
    action: Action;
    options: ComponentOption[];
    defaults?: { title: string; description: string; components: string[]; scheduledStart: Date; scheduledEnd: Date };
    submitLabel: string;
}) {
    const [state, formAction, pending] = useActionState(action, {});
    const [start, setStart] = useState(() => toLocalInput(defaults?.scheduledStart));
    const [end, setEnd] = useState(() => toLocalInput(defaults?.scheduledEnd));

    return (
        <form action={formAction} className={`card ${styles.form}`}>
            <label>
                Titre
                <input name="title" required minLength={3} maxLength={200} defaultValue={defaults?.title} placeholder="Ex. Mise à jour du nœud Bitcoin" />
            </label>
            <div className={styles.row}>
                <label>
                    Début
                    <input type="datetime-local" required value={start} onChange={e => setStart(e.target.value)} />
                </label>
                <label>
                    Fin
                    <input type="datetime-local" required value={end} onChange={e => setEnd(e.target.value)} />
                </label>
            </div>
            <input type="hidden" name="scheduledStart" value={toIso(start)} />
            <input type="hidden" name="scheduledEnd" value={toIso(end)} />
            <ComponentChecks options={options} selected={defaults?.components} />
            <label>
                Description
                <textarea name="description" required maxLength={10_000} defaultValue={defaults?.description} />
                <span className={styles.hint}>Markdown accepté. Pendant la maintenance, les composants cochés sont affichés « En maintenance ».</span>
            </label>
            <FormFeedback state={state} />
            <div className={styles.actions}>
                <button type="submit" className="primary" disabled={pending}>
                    {pending ? "Enregistrement…" : submitLabel}
                </button>
            </div>
        </form>
    );
}
