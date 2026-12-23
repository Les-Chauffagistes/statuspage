import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { IncidentCard } from "../../components/status/IncidentCard";
import styles from "../../components/status/status.module.css";
import { getIncident } from "@/server/incidents";

export default function IncidentPage({ params }: PageProps<"/incidents/[id]">) {
    return (
        <div className="page">
            <Link href="/incidents" className="link small">← Historique des incidents</Link>
            <Suspense fallback={<div className={styles.skeleton} style={{ height: 300 }} />}>
                <IncidentDetail params={params} />
            </Suspense>
        </div>
    );
}

async function IncidentDetail({ params }: { params: PageProps<"/incidents/[id]">["params"] }) {
    await connection();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id <= 0) notFound();
    const incident = await getIncident(id);
    if (!incident) notFound();
    return <IncidentCard incident={incident} />;
}
