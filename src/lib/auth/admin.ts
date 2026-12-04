/** Parse la whitelist d'admins (`ADMIN_USER_IDS=1,42`). Les valeurs invalides sont ignorées. */
export function parseAdminIds(raw: string | undefined): ReadonlySet<number> {
    return new Set(
        (raw ?? "")
            .split(",")
            .map(s => s.trim())
            .filter(s => /^\d+$/.test(s))
            .map(Number),
    );
}

/**
 * Valide une cible de redirection interne : uniquement un chemin absolu du
 * site (pas d'URL externe ni de `//hote`), pour éviter les open redirects.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/admin"): string {
    if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
    return next;
}
