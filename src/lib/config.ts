/**
 * Configuration publique côté navigateur. Pas de variables NEXT_PUBLIC_* :
 * les valeurs sont injectées au démarrage du conteneur dans /config.js
 * (voir docker-entrypoint.sh) et lues via `window.__CONFIG__`.
 */
type ConfigKey = keyof NonNullable<Window["__CONFIG__"]>;

function read(name: ConfigKey): string {
    const value = typeof window !== "undefined"
        ? (window.__CONFIG__?.[name] ?? "")
        : (process.env[name] ?? "");
    return value.replace(/\/$/, "");
}

export const config = {
    /** URL publique de la statuspage (cible du retour après login) */
    get BASE_URL() { return read("BASE_URL"); },
    /** Front d'auth-service (page de login) */
    get AUTH_URL() { return read("AUTH_URL"); },
    /** API d'auth-service (refresh, logout) */
    get AUTH_API_URL() { return read("AUTH_API_URL"); },
};
