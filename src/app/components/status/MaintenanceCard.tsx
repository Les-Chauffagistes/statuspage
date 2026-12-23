import { MAINTENANCE_PHASE_LABEL, maintenancePhase } from "@/lib/status/labels";
import { formatDateTime } from "@/lib/format";
import { componentLabel } from "./IncidentCard";
import { Markdown } from "./Markdown";
import styles from "./status.module.css";

export interface MaintenanceCardData {
    id: number;
    title: string;
    description: string;
    components: string[];
    scheduledStart: Date;
    scheduledEnd: Date;
    cancelledAt: Date | null;
}

export function MaintenanceCard({
    maintenance, names, now,
}: {
    maintenance: MaintenanceCardData;
    names?: ReadonlyMap<string, string>;
    now: Date;
}) {
    const phase = maintenancePhase(maintenance, now);
    const cls = phase === "in_progress" ? styles.maintenance : styles.unknown;
    return (
        <article className={`card ${styles.event} ${cls}`}>
            <div className={styles.eventHead}>
                <div>
                    <h3>{maintenance.title}</h3>
                    <p className="muted small">
                        {MAINTENANCE_PHASE_LABEL[phase]} · du {formatDateTime(maintenance.scheduledStart)} au {formatDateTime(maintenance.scheduledEnd)}
                    </p>
                </div>
                {maintenance.components.length > 0 && (
                    <div className={styles.tags}>
                        {maintenance.components.map(id => <span key={id} className={styles.tag}>{componentLabel(id, names)}</span>)}
                    </div>
                )}
            </div>
            <Markdown>{maintenance.description}</Markdown>
        </article>
    );
}
