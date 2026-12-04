import { config } from "@/lib/config";

/**
 * Appels navigateur vers auth-service-back (même modèle que heatboard) :
 * les cookies sont posés par l'API d'auth sur son domaine (domaine parent en
 * prod, `localhost` en local), d'où `credentials: "include"`.
 */

/** Tente de rafraîchir l'access token à partir du refresh token. */
export async function refreshToken(): Promise<boolean> {
    try {
        const res = await fetch(`${config.AUTH_API_URL}/refresh`, { method: "POST", credentials: "include" });
        return res.ok;
    } catch {
        return false;
    }
}

export async function logOut(): Promise<void> {
    await fetch(`${config.AUTH_API_URL}/logout`, { method: "DELETE", credentials: "include", mode: "cors" })
        .catch(() => {});
}

export function loginUrl(nextPath: string): string {
    const redirect = `${config.BASE_URL || window.location.origin}${nextPath}`;
    return `${config.AUTH_URL}/login?redirect=${encodeURIComponent(redirect)}`;
}
