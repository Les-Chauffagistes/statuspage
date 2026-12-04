import Link from "next/link";
import { allComponentDefs, componentName } from "@/lib/status/components";
import {
    INCIDENT_IMPACT_LABEL, INCIDENT_STATUS_LABEL,
    type IncidentImpactValue, type IncidentStatusValue,
} from "@/lib/status/labels";
import { formatDateTime } from "@/lib/format";
import { Markdown } from "./Markdown";
import styles from "./status.module.css";

export interface IncidentCardData {
    id: number;
    title: string;
    impact: IncidentImpactValue;
    status: IncidentStatusValue;
    components: string[];
    createdAt: Date;
    resolvedAt: Date | null;
    updates: { id: number; status: IncidentStatusValue; message: string; createdAt: Date; authorName: string | null }[];
}

const IMPACT_CLASS: Record<IncidentImpactValue, string> = {
    MINOR: styles.degraded,
    MAJOR: styles.down,
    CRITICAL: styles.down,
};

/** Noms lisibles des composants (ids de la config, noms Uptime Robot si fournis). */
export function componentLabel(id: string, names?: ReadonlyMap<string, string>): string {
    const def = allComponentDefs().find(c => c.id === id);
    return names?.get(id) ?? (def ? componentName(def) : id);
}

export function IncidentCard({
    incident, names, href, maxUpdates,
}: {
    incident: IncidentCardData;
    names?: ReadonlyMap<string, string>;
    href?: string;
    maxUpdates?: number;
}) {
    const cls = incident.status === "RESOLVED" ? styles.operational : IMPACT_CLASS[incident.impact];
    const updates = maxUpdates ? incident.updates.slice(0, maxUpdates) : incident.updates;
    const link = href ?? `/incidents/${incident.id}`;

    return (
        <article className={`card ${styles.event} ${cls}`}>
            <div className={styles.eventHead}>
                <div>
                    <h3><Link href={link}>{incident.title}</Link></h3>
                    <p className="muted small">
                        Impact {INCIDENT_IMPACT_LABEL[incident.impact].toLowerCase()} · déclaré le {formatDateTime(incident.createdAt)}
                        {incident.resolvedAt && <> · résolu le {formatDateTime(incident.resolvedAt)}</>}
                    </p>
                </div>
                {incident.components.length > 0 && (
                    <div className={styles.tags}>
                        {incident.components.map(id => <span key={id} className={styles.tag}>{componentLabel(id, names)}</span>)}
                    </div>
                )}
            </div>
            <ol className={styles.updates}>
                {updates.map(u => (
                    <li key={u.id} className={styles.update}>
                        <div className={styles.updateHead}>
                            <span className={styles.updateStatus}>{INCIDENT_STATUS_LABEL[u.status]}</span>
                            <span className={styles.updateMeta}>
                                {formatDateTime(u.createdAt)}{u.authorName && <> · {u.authorName}</>}
                            </span>
                        </div>
                        <Markdown>{u.message}</Markdown>
                    </li>
                ))}
            </ol>
            {maxUpdates && incident.updates.length > maxUpdates && (
                <Link href={link} className="link small">
                    Voir les {incident.updates.length} mises à jour
                </Link>
            )}
        </article>
    );
}
