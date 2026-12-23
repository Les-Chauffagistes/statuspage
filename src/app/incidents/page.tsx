import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { IncidentCard } from "../components/status/IncidentCard";
import styles from "../components/status/status.module.css";
import { listIncidents } from "@/server/incidents";

export const metadata: Metadata = { title: "Historique des incidents" };

export default function IncidentsPage() {
    return (
        <div className="page">
            <header>
                <h1>Historique des incidents</h1>
                <p className="muted small" style={{ marginTop: 6 }}>Les 50 derniers incidents déclarés.</p>
            </header>
            <Suspense fallback={<div className={styles.skeleton} style={{ height: 300 }} />}>
                <IncidentList />
            </Suspense>
        </div>
    );
}

async function IncidentList() {
    await connection();
    const incidents = await listIncidents(50);
    if (incidents.length === 0) return <p className={`card ${styles.empty}`}>Aucun incident déclaré.</p>;
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {incidents.map(i => <IncidentCard key={i.id} incident={i} maxUpdates={1} />)}
        </div>
    );
}
