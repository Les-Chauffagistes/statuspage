import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import styles from "./admin.module.css";
import { LogoutButton } from "./components/LogoutButton";
import statusStyles from "../components/status/status.module.css";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = {
    title: "Administration",
    robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
    return (
        <div className="page">
            <Suspense fallback={<div className={statusStyles.skeleton} style={{ height: 48 }} />}>
                <AdminHeader />
            </Suspense>
            {children}
        </div>
    );
}

async function AdminHeader() {
    const admin = await requireAdmin();
    return (
        <header className={styles.header}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Link href="/admin"><h1>Administration</h1></Link>
                <span className={styles.badge}>{admin.pseudo ?? `#${admin.userId}`}</span>
            </div>
            <LogoutButton />
        </header>
    );
}
