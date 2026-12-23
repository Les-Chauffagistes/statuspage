import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Ban, RotateCcw, Trash2 } from "lucide-react";
import styles from "../../admin.module.css";
import { deleteMaintenance, editMaintenance, setMaintenanceCancelled } from "../../actions";
import { ConfirmButton } from "../../components/ConfirmButton";
import { MaintenanceForm } from "../../components/MaintenanceForm";
import { MAINTENANCE_PHASE_LABEL, maintenancePhase } from "@/lib/status/labels";
import { getComponentOptions } from "@/server/component-options";
import { getMaintenance } from "@/server/maintenances";
import { requireAdmin } from "@/server/session";

export default function AdminMaintenancePage({ params }: PageProps<"/admin/maintenances/[id]">) {
    return (
        <Suspense>
            <Maintenance params={params} />
        </Suspense>
    );
}

async function Maintenance({ params }: { params: PageProps<"/admin/maintenances/[id]">["params"] }) {
    await connection();
    await requireAdmin();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id <= 0) notFound();
    const [maintenance, options] = await Promise.all([getMaintenance(id), getComponentOptions()]);
    if (!maintenance) notFound();
    const cancelled = maintenance.cancelledAt !== null;

    return (
        <>
            <div className={styles.header}>
                <h2>{maintenance.title}</h2>
                <span className={styles.badge}>{MAINTENANCE_PHASE_LABEL[maintenancePhase(maintenance)]}</span>
            </div>
            <MaintenanceForm action={editMaintenance.bind(null, maintenance.id)} options={options} defaults={maintenance} submitLabel="Enregistrer" />
            <div className={styles.actions}>
                <ConfirmButton
                    action={setMaintenanceCancelled.bind(null, maintenance.id, !cancelled)}
                    confirm={cancelled ? "Rétablir cette maintenance ?" : "Annuler cette maintenance ?"}
                    className="secondary"
                >
                    {cancelled ? <><RotateCcw size={16} /> Rétablir</> : <><Ban size={16} /> Annuler la maintenance</>}
                </ConfirmButton>
                <ConfirmButton action={deleteMaintenance.bind(null, maintenance.id)} confirm="Supprimer définitivement cette maintenance ?">
                    <Trash2 size={16} /> Supprimer
                </ConfirmButton>
            </div>
        </>
    );
}
