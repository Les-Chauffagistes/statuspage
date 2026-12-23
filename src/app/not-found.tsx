import Link from "next/link";

export default function NotFound() {
    return (
        <div className="page" style={{ alignItems: "center", textAlign: "center", justifyContent: "center" }}>
            <h1 style={{ fontSize: "3rem" }}>404</h1>
            <p className="muted">Cette page n&apos;existe pas.</p>
            <Link href="/" className="button primary">Retour au statut</Link>
        </div>
    );
}
