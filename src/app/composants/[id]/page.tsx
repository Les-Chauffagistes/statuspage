import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import styles from "../detail.module.css";
import statusStyles from "../../components/status/status.module.css";
import { AutoRefresh } from "../../components/status/AutoRefresh";
import { HistoryBars } from "../../components/status/HistoryBars";
import { IncidentCard } from "../../components/status/IncidentCard";
import { LatencyChart } from "../../components/status/LatencyChart";
import { MaintenanceCard } from "../../components/status/MaintenanceCard";
import { StatusIcon } from "../../components/status/StatusIcon";
import { formatDuration, formatRatio, formatRelative, formatShortDateTime } from "@/lib/format";
import { RATIO_DAYS, type DayStatus } from "@/lib/status/aggregate";
import { allComponentDefs, componentName } from "@/lib/status/components";
import { COMPONENT_STATUS_LABEL, DAY_STATUS_LABEL } from "@/lib/status/labels";
import { getComponentPage } from "@/server/status";

export async function generateMetadata({ params }: PageProps<"/composants/[id]">): Promise<Metadata> {
    const { id } = await params;
    const def = allComponentDefs().find(c => c.id === id);
    return { title: def ? `État : ${componentName(def)}` : "Composant" };
}

export default function ComponentPage({ params }: PageProps<"/composants/[id]">) {
    return (
        <div className="page">
            <Link href="/" className="link small">← Tous les services</Link>
            <Suspense fallback={<div className={statusStyles.skeleton} style={{ height: 600 }} />}>
                <ComponentContent params={params} />
            </Suspense>
        </div>
    );
}

const RATIO_LABEL: Record<(typeof RATIO_DAYS)[number], string> = { 1: "24 h", 7: "7 jours", 30: "30 jours", 90: "90 jours" };
const LEGEND: DayStatus[] = ["operational", "minor", "degraded", "down", "nodata"];

async function ComponentContent({ params }: { params: PageProps<"/composants/[id]">["params"] }) {
    await connection();
    const now = new Date();
    const data = await getComponentPage((await params).id, now);
    if (!data) notFound();
    const { detail, incidents, maintenances } = data;
    const { view } = detail;
    const singleLatency = detail.latency.length === 1 ? detail.latency[0] : null;

    return (
        <>
            <AutoRefresh />

            <header className={`card ${styles.header}`}>
                <div className={styles.titleRow}>
                    <h1>{view.name}</h1>
                    <span className={`${statusStyles.pill} ${statusStyles[view.status]}`} style={{ fontSize: "0.95rem" }}>
                        <StatusIcon status={view.status} size={20} aria-hidden />
                        {COMPONENT_STATUS_LABEL[view.status]}
                    </span>
                </div>
                {view.description && <p className="muted">{view.description}</p>}
                <div className={styles.meta}>
                    {detail.check && (
                        <span>Vérification {detail.check.kind} toutes les {formatDuration(detail.check.intervalSeconds)}</span>
                    )}
                    {view.downSince && <span>En panne depuis {formatDuration(now.getTime() / 1000 - view.downSince)}</span>}
                    <span>Données vérifiées {formatRelative(data.fetchedAt, now.getTime())}</span>
                </div>
            </header>

            <section aria-labelledby="dispo">
                <h2 id="dispo" className="section-title">Disponibilité</h2>
                <div className={styles.tiles}>
                    {RATIO_DAYS.map(d => (
                        <div key={d} className={`card ${styles.tile}`}>
                            <span>{RATIO_LABEL[d]}</span>
                            <strong>{formatRatio(view.uptime[d])}</strong>
                        </div>
                    ))}
                    {singleLatency?.average != null && (
                        <div className={`card ${styles.tile}`}>
                            <span>Latence moy. 7 j</span>
                            <strong>{singleLatency.average} ms</strong>
                        </div>
                    )}
                </div>
            </section>

            <section className={`card ${styles.panel}`} aria-labelledby="historique">
                <h2 id="historique" className="section-title" style={{ marginBottom: 0 }}>Historique sur 90 jours</h2>
                <HistoryBars days={view.history} label={view.name} />
                <div className={styles.legend}>
                    {LEGEND.map(s => (
                        <span key={s}><i className={`${styles.swatch} ${statusStyles[s]}`} />{DAY_STATUS_LABEL[s]}</span>
                    ))}
                </div>
            </section>

            <section className={`card ${styles.panel}`} aria-labelledby="latence">
                <h2 id="latence" className="section-title" style={{ marginBottom: 0 }}>Temps de réponse sur 7 jours</h2>
                <div className={styles.charts}>
                    {detail.latency.map(s => (
                        <LatencyChart key={s.name} series={s} title={detail.latency.length === 1 ? "Moyenne horaire" : s.name} />
                    ))}
                </div>
            </section>

            {detail.members && (
                <section className={`card ${styles.panel}`} aria-labelledby="detail">
                    <h2 id="detail" className="section-title" style={{ marginBottom: 0 }}>Détail</h2>
                    {detail.members.map(part => (
                        <div key={part.name} className={styles.part}>
                            <h3>{part.name}</h3>
                            <div className={styles.tableScroll}>
                                <table className={styles.table}>
                                    <thead>
                                        <tr>
                                            <th scope="col">Service</th>
                                            <th scope="col">État</th>
                                            <th scope="col" className={styles.num}>90 j</th>
                                            <th scope="col" className={styles.num}>Latence moy.</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {part.monitors.map(m => (
                                            <tr key={m.id}>
                                                <td>{m.name}</td>
                                                <td>
                                                    <span className={`${statusStyles.pill} ${statusStyles[m.status]}`}>
                                                        <StatusIcon status={m.status} size={14} aria-hidden />
                                                        {COMPONENT_STATUS_LABEL[m.status]}
                                                    </span>
                                                </td>
                                                <td className={styles.num}>{formatRatio(m.uptime[90])}</td>
                                                <td className={styles.num}>{m.averageLatency === null ? "—" : `${m.averageLatency} ms`}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </section>
            )}

            <section className="card" aria-labelledby="pannes">
                <div className={styles.panel} style={{ paddingBottom: detail.outages.length ? 0 : undefined }}>
                    <h2 id="pannes" className="section-title" style={{ marginBottom: 0 }}>Pannes récentes</h2>
                    {detail.outages.length === 0 && <p className="muted small">Aucune panne sur les 90 derniers jours.</p>}
                </div>
                {detail.outages.length > 0 && (
                    <div className={styles.tableScroll}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th scope="col">Début</th>
                                    <th scope="col">Type</th>
                                    <th scope="col" className={styles.num}>Durée</th>
                                    <th scope="col">Cause</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detail.outages.map(o => (
                                    <tr key={`${o.kind}-${o.start}`}>
                                        <td style={{ whiteSpace: "nowrap" }}>{formatShortDateTime(o.start * 1000)}</td>
                                        <td>
                                            <span className={`${statusStyles.pill} ${statusStyles[o.kind]}`}>
                                                {o.kind === "down" ? "Panne" : "Dégradé"}
                                            </span>
                                        </td>
                                        <td className={styles.num}>
                                            {formatDuration(o.end - o.start)}{o.ongoing && " (en cours)"}
                                        </td>
                                        <td className="muted">{o.cause ?? "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {maintenances.length > 0 && (
                <section>
                    <h2 className="section-title">Maintenances planifiées</h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        {maintenances.map(m => <MaintenanceCard key={m.id} maintenance={m} now={now} />)}
                    </div>
                </section>
            )}

            <section>
                <h2 className="section-title">Incidents</h2>
                {incidents.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        {incidents.map(i => <IncidentCard key={i.id} incident={i} maxUpdates={1} />)}
                    </div>
                ) : (
                    <p className={`card ${statusStyles.empty}`}>Aucun incident déclaré pour ce service.</p>
                )}
            </section>
        </>
    );
}
