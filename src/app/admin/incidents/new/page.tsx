import { connection } from "next/server";
import { Suspense } from "react";
import { createIncident } from "../../actions";
import { CreateIncidentForm } from "../../components/IncidentForms";
import { getComponentOptions } from "@/server/component-options";
import { requireAdmin } from "@/server/session";

export default function NewIncidentPage() {
    return (
        <>
            <h2>Déclarer un incident</h2>
            <Suspense>
                <Form />
            </Suspense>
        </>
    );
}

async function Form() {
    await connection();
    await requireAdmin();
    return <CreateIncidentForm action={createIncident} options={await getComponentOptions()} />;
}
