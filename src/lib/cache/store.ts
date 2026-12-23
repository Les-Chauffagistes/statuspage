/**
 * Stockage clé/valeur partagé entre replicas (Redis en prod), avec les
 * primitives nécessaires pour garantir qu'une seule replica interroge
 * l'API amont à la fois.
 */
export interface CacheStore {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, ttlMs: number): Promise<void>;
    /** Acquiert un verrou exclusif (`SET NX PX`). Renvoie `true` si acquis. */
    tryLock(key: string, token: string, ttlMs: number): Promise<boolean>;
    /** Libère le verrou seulement s'il est toujours détenu par `token`. */
    unlock(key: string, token: string): Promise<void>;
    /** Incrémente le compteur de la fenêtre courante et renvoie sa valeur. */
    incrWindow(key: string, windowMs: number): Promise<number>;
}
