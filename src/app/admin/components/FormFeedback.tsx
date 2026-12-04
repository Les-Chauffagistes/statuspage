import type { FormState } from "@/lib/admin/forms";
import styles from "../admin.module.css";

export function FormFeedback({ state, success = "Enregistré" }: { state: FormState; success?: string }) {
    if (state.error) return <p className={styles.error} role="alert">{state.error}</p>;
    if (state.ok) return <p className={styles.success} role="status">{success}</p>;
    return null;
}
