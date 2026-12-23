import type { CacheStore } from "./store";

/**
 * Délègue au store principal (Redis) et bascule sur le store de repli (mémoire)
 * opération par opération si le principal lève une erreur.
 */
export class FallbackStore implements CacheStore {
    constructor(
        private readonly primary: CacheStore,
        private readonly fallback: CacheStore,
        private readonly onFallback: (op: string, error: unknown) => void = () => {},
    ) {}

    private async run<T>(op: string, fn: (store: CacheStore) => Promise<T>): Promise<T> {
        try {
            return await fn(this.primary);
        } catch (error) {
            this.onFallback(op, error);
            return fn(this.fallback);
        }
    }

    get(key: string) {
        return this.run("get", s => s.get(key));
    }

    set(key: string, value: string, ttlMs: number) {
        return this.run("set", s => s.set(key, value, ttlMs));
    }

    tryLock(key: string, token: string, ttlMs: number) {
        return this.run("tryLock", s => s.tryLock(key, token, ttlMs));
    }

    async unlock(key: string, token: string) {
        // Libère des deux côtés : le verrou a pu être pris sur l'un ou l'autre.
        await Promise.allSettled([this.primary.unlock(key, token), this.fallback.unlock(key, token)]);
    }

    incrWindow(key: string, windowMs: number) {
        return this.run("incrWindow", s => s.incrWindow(key, windowMs));
    }
}
