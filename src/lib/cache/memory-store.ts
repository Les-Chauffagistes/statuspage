import type { CacheStore } from "./store";

interface Entry {
    value: string;
    expiresAt: number;
}

/**
 * Store en mémoire du process. Utilisé en repli quand Redis est injoignable :
 * chaque replica a alors son propre cache, ce qui reste très en dessous de la
 * limite Uptime Robot (1 requête / 5 min / replica).
 */
export class MemoryStore implements CacheStore {
    private readonly entries = new Map<string, Entry>();

    constructor(private readonly now: () => number = Date.now) {}

    private read(key: string): string | null {
        const entry = this.entries.get(key);
        if (!entry) return null;
        if (entry.expiresAt <= this.now()) {
            this.entries.delete(key);
            return null;
        }
        return entry.value;
    }

    async get(key: string) {
        return this.read(key);
    }

    async set(key: string, value: string, ttlMs: number) {
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    }

    async tryLock(key: string, token: string, ttlMs: number) {
        if (this.read(key) !== null) return false;
        this.entries.set(key, { value: token, expiresAt: this.now() + ttlMs });
        return true;
    }

    async unlock(key: string, token: string) {
        if (this.read(key) === token) this.entries.delete(key);
    }

    async incrWindow(key: string, windowMs: number) {
        const windowKey = `${key}:${Math.floor(this.now() / windowMs)}`;
        const next = Number(this.read(windowKey) ?? 0) + 1;
        this.entries.set(windowKey, { value: String(next), expiresAt: this.now() + windowMs });
        return next;
    }
}
