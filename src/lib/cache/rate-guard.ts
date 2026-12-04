import type { CacheStore } from "./store";

export class RateLimitedError extends Error {
    constructor(readonly count: number, readonly max: number) {
        super(`Garde-fou de débit atteint (${count}/${max} sur la fenêtre)`);
        this.name = "RateLimitedError";
    }
}

/**
 * Garde-fou de débit sur fenêtre fixe, partagé entre replicas via le store.
 *
 * Avec une fenêtre fixe, deux fenêtres adjacentes peuvent cumuler jusqu'à
 * `2 × max` requêtes sur 60 s glissantes : choisir `max` ≤ limite / 2
 * (ex. 5 pour une limite de 10 req/min).
 */
export function createRateGuard(store: CacheStore, key: string, max: number, windowMs = 60_000) {
    return async function guard() {
        const count = await store.incrWindow(key, windowMs);
        if (count > max) throw new RateLimitedError(count, max);
    };
}
