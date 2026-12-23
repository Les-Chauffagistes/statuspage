import { connection } from "next/server";
import { Suspense } from "react";
import { createMaintenance } from "../../actions";
import { MaintenanceForm } from "../../components/MaintenanceForm";
import { getComponentOptions } from "@/server/component-options";
import { requireAdmin } from "@/server/session";

export default function NewMaintenancePage() {
    return (
        <>
            <h2>Planifier une maintenance</h2>
            <Suspense>
                <Form />
            </Suspense>
        </>
    );
}

async function Form() {
    await connection();
    await requireAdmin();
    return <MaintenanceForm action={createMaintenance} options={await getComponentOptions()} submitLabel="Planifier" />;
}
