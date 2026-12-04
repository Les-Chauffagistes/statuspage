import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import styles from "../../admin.module.css";
import { deleteIncident, deleteIncidentUpdate, editIncident, postIncidentUpdate } from "../../actions";
import { ConfirmButton } from "../../components/ConfirmButton";
import { EditIncidentForm, IncidentUpdateForm } from "../../components/IncidentForms";
import { Markdown } from "../../../components/status/Markdown";
import { formatDateTime } from "@/lib/format";
import { INCIDENT_STATUS_LABEL } from "@/lib/status/labels";
import { getComponentOptions } from "@/server/component-options";
import { getIncident } from "@/server/incidents";
import { requireAdmin } from "@/server/session";

export default function AdminIncidentPage({ params }: PageProps<"/admin/incidents/[id]">) {
    return (
        <Suspense>
            <Incident params={params} />
        </Suspense>
    );
}

async function Incident({ params }: { params: PageProps<"/admin/incidents/[id]">["params"] }) {
    await connection();
    await requireAdmin();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id <= 0) notFound();
    const [incident, options] = await Promise.all([getIncident(id), getComponentOptions()]);
    if (!incident) notFound();

    return (
        <>
            <div className={styles.header}>
                <h2>{incident.title}</h2>
                <Link href={`/incidents/${incident.id}`} className="link small">Voir la page publique →</Link>
            </div>

            <section>
                <h3 className="section-title">Publier une mise à jour</h3>
                <IncidentUpdateForm action={postIncidentUpdate.bind(null, incident.id)} currentStatus={incident.status} />
            </section>

            <section>
                <h3 className="section-title">Chronologie</h3>
                <div className="card">
                    {incident.updates.map(u => (
                        <div key={u.id} className={styles.updateRow}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                                <strong>{INCIDENT_STATUS_LABEL[u.status]}</strong>
                                <Markdown>{u.message}</Markdown>
                                <span className="muted small">{formatDateTime(u.createdAt)}{u.authorName && ` · ${u.authorName}`}</span>
                            </div>
                            {incident.updates.length > 1 && (
                                <ConfirmButton
                                    action={deleteIncidentUpdate.bind(null, incident.id, u.id)}
                                    confirm="Supprimer cette mise à jour ?"
                                >
                                    <Trash2 size={14} />
                                </ConfirmButton>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            <section>
                <h3 className="section-title">Modifier l&apos;incident</h3>
                <EditIncidentForm
                    action={editIncident.bind(null, incident.id)}
                    options={options}
                    defaults={{ title: incident.title, impact: incident.impact, components: incident.components }}
                />
            </section>

            <div className={styles.actions}>
                <ConfirmButton
                    action={deleteIncident.bind(null, incident.id)}
                    confirm="Supprimer définitivement cet incident et toutes ses mises à jour ?"
                >
                    <Trash2 size={16} /> Supprimer l&apos;incident
                </ConfirmButton>
            </div>
        </>
    );
}
