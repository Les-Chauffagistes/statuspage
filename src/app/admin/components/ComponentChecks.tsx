import type { ComponentOption } from "@/server/component-options";
import styles from "../admin.module.css";

export function ComponentChecks({ options, selected = [] }: { options: ComponentOption[]; selected?: string[] }) {
    return (
        <fieldset className={styles.fieldset}>
            <legend>Composants concernés</legend>
            <div className={styles.checks}>
                {options.map(o => (
                    <label key={o.id}>
                        <input type="checkbox" name="components" value={o.id} defaultChecked={selected.includes(o.id)} />
                        {o.name}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
