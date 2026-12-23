import type { Metadata } from "next";
import { Suspense } from "react";
import { Connexion } from "./Connexion";

export const metadata: Metadata = {
    title: "Connexion",
    robots: { index: false, follow: false },
};

export default function ConnexionPage() {
    return (
        <div className="page" style={{ alignItems: "center", justifyContent: "center" }}>
            <Suspense>
                <Connexion />
            </Suspense>
        </div>
    );
}
