"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { safeNextPath } from "@/lib/auth/admin";
import { loginUrl, refreshToken } from "@/lib/auth/client";

/** Clé sessionStorage : un refresh vient d'être tenté, ne pas boucler. */
const ATTEMPT_KEY = "statuspage:refresh-attempt";
const ATTEMPT_WINDOW_MS = 30_000;

export function Connexion() {
    const next = safeNextPath(useSearchParams().get("next"));

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const lastAttempt = Number(sessionStorage.getItem(ATTEMPT_KEY) ?? 0);
            const recentlyTried = Date.now() - lastAttempt < ATTEMPT_WINDOW_MS;

            if (!recentlyTried) {
                sessionStorage.setItem(ATTEMPT_KEY, String(Date.now()));
                if (await refreshToken()) {
                    if (!cancelled) window.location.replace(next);
                    return;
                }
            }
            sessionStorage.removeItem(ATTEMPT_KEY);
            if (!cancelled) window.location.replace(loginUrl(next));
        })();
        return () => {
            cancelled = true;
        };
    }, [next]);

    return <p className="muted">Redirection vers la connexion…</p>;
}
