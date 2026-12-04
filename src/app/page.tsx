import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { AutoRefresh } from "./components/status/AutoRefresh";
import { ComponentGroups } from "./components/status/ComponentGroups";
import { IncidentCard } from "./components/status/IncidentCard";
import { MaintenanceCard } from "./components/status/MaintenanceCard";
import { MajorOutage } from "./components/status/MajorOutage";
import { OverallBanner } from "./components/status/OverallBanner";
import styles from "./components/status/status.module.css";
import { formatRelative } from "@/lib/format";
import { getRecentResolvedIncidents } from "@/server/incidents";
import { getStatusView } from "@/server/status";

const RECENT_DAYS = 7;

export default function Home() {
    return (
        <Suspense fallback={<HomeSkeleton />}>
            <StatusPage />
        </Suspense>
    );
}

function HomeSkeleton() {
    return (
        <div className="page" aria-busy>
            <div className={styles.skeleton} style={{ height: 90 }} />
            <div className={styles.skeleton} style={{ height: 320 }} />
            <div className={styles.skeleton} style={{ height: 420 }} />
        </div>
    );
}

async function StatusPage() {
    await connection();
    const now = new Date();
    const [view, recent] = await Promise.all([
        getStatusView(now),
        getRecentResolvedIncidents(RECENT_DAYS, now),
    ]);

    const subtitle = view.fetchedAt === null
        ? "Données de supervision momentanément indisponibles"
        : `Vérifié ${formatRelative(view.fetchedAt, now.getTime())}${view.stale ? " · actualisation en cours" : ""}`;

    // Message affiché en plein écran : priorité à l'incident qui concerne un composant critique en panne.
    const criticalIds = new Set(view.critical.map(c => c.id));
    const outageIncident = view.openIncidents.find(i => i.components.some(id => criticalIds.has(id))) ?? view.openIncidents[0];
    const latestOpenUpdate = outageIncident?.updates[0]?.message;

    return (
        <>
            <AutoRefresh />
            {view.critical.length > 0 && (
                <MajorOutage
                    componentNames={view.critical.map(c => c.name)}
                    since={view.critical[0].downSince}
                    latestUpdate={latestOpenUpdate}
                />
            )}

            <div className="page">
                <OverallBanner status={view.overall} subtitle={subtitle} />

                {view.openIncidents.length > 0 && (
                    <section>
                        <h2 className="section-title">Incidents en cours</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {view.openIncidents.map(i => <IncidentCard key={i.id} incident={i} names={view.names} maxUpdates={3} />)}
                        </div>
                    </section>
                )}

                {view.maintenances.length > 0 && (
                    <section>
                        <h2 className="section-title">Maintenances planifiées</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {view.maintenances.map(m => <MaintenanceCard key={m.id} maintenance={m} names={view.names} now={now} />)}
                        </div>
                    </section>
                )}

                <section id="services" style={{ display: "flex", flexDirection: "column", gap: 16, scrollMarginTop: 90 }}>
                    <h2 className="section-title" style={{ marginBottom: 0 }}>Services</h2>
                    {view.groups.length > 0
                        ? <ComponentGroups groups={view.groups} />
                        : <p className={`card ${styles.empty}`}>L&apos;état des services ne peut pas être affiché pour le moment.</p>}
                </section>

                <section>
                    <h2 className="section-title">Incidents des {RECENT_DAYS} derniers jours</h2>
                    {recent.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {recent.map(i => <IncidentCard key={i.id} incident={i} names={view.names} maxUpdates={1} />)}
                        </div>
                    ) : (
                        <p className={`card ${styles.empty}`}>Aucun incident signalé.</p>
                    )}
                    <p className="small" style={{ marginTop: 12 }}>
                        <Link href="/incidents" className="link">Historique complet des incidents →</Link>
                    </p>
                </section>
            </div>
        </>
    );
}
