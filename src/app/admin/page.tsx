import { connection } from "next/server";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import Link from "next/link";
import styles from "./admin.module.css";
import statusStyles from "../components/status/status.module.css";
import { formatDateTime } from "@/lib/format";
import {
    INCIDENT_IMPACT_LABEL, INCIDENT_STATUS_LABEL, MAINTENANCE_PHASE_LABEL, maintenancePhase,
} from "@/lib/status/labels";
import { listIncidents } from "@/server/incidents";
import { listMaintenances } from "@/server/maintenances";
import { requireAdmin } from "@/server/session";

export default function AdminPage() {
    return (
        <Suspense fallback={<div className={statusStyles.skeleton} style={{ height: 400 }} />}>
            <Dashboard />
        </Suspense>
    );
}

async function Dashboard() {
    await connection();
    await requireAdmin();
    const now = new Date();
    const [incidents, maintenances] = await Promise.all([listIncidents(30), listMaintenances(30)]);

    return (
        <>
            <section>
                <div className={styles.header} style={{ marginBottom: 12 }}>
                    <h2 className="section-title" style={{ marginBottom: 0 }}>Incidents</h2>
                    <Link href="/admin/incidents/new" className="button primary"><Plus size={16} /> Déclarer un incident</Link>
                </div>
                <ul className={`card ${styles.list}`}>
                    {incidents.length === 0 && <li className="muted">Aucun incident.</li>}
                    {incidents.map(i => (
                        <li key={i.id}>
                            <div>
                                <Link href={`/admin/incidents/${i.id}`}><strong>{i.title}</strong></Link>
                                <p className="muted small">
                                    {formatDateTime(i.createdAt)} · impact {INCIDENT_IMPACT_LABEL[i.impact].toLowerCase()} · {i.updates.length} mise(s) à jour
                                </p>
                            </div>
                            <span className={`${statusStyles.pill} ${i.status === "RESOLVED" ? statusStyles.operational : statusStyles.degraded}`}>
                                {INCIDENT_STATUS_LABEL[i.status]}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>

            <section>
                <div className={styles.header} style={{ marginBottom: 12 }}>
                    <h2 className="section-title" style={{ marginBottom: 0 }}>Maintenances</h2>
                    <Link href="/admin/maintenances/new" className="button primary"><Plus size={16} /> Planifier une maintenance</Link>
                </div>
                <ul className={`card ${styles.list}`}>
                    {maintenances.length === 0 && <li className="muted">Aucune maintenance.</li>}
                    {maintenances.map(m => {
                        const phase = maintenancePhase(m, now);
                        return (
                            <li key={m.id}>
                                <div>
                                    <Link href={`/admin/maintenances/${m.id}`}><strong>{m.title}</strong></Link>
                                    <p className="muted small">du {formatDateTime(m.scheduledStart)} au {formatDateTime(m.scheduledEnd)}</p>
                                </div>
                                <span className={`${statusStyles.pill} ${phase === "in_progress" ? statusStyles.maintenance : statusStyles.unknown}`}>
                                    {MAINTENANCE_PHASE_LABEL[phase]}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </>
    );
}
