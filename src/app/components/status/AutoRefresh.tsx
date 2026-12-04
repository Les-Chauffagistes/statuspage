"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Rafraîchit la page périodiquement tant qu'elle est visible. Sans risque pour
 * Uptime Robot : les données passent par le cache serveur (TTL 5 min).
 */
export function AutoRefresh({ intervalMs = 60_000 }: { intervalMs?: number }) {
    const router = useRouter();
    useEffect(() => {
        const id = setInterval(() => {
            if (document.visibilityState === "visible") router.refresh();
        }, intervalMs);
        return () => clearInterval(id);
    }, [router, intervalMs]);
    return null;
}
