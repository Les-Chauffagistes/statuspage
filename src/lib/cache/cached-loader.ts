import { randomUUID } from "node:crypto";
import type { CacheStore } from "./store";

export interface CachedValue<T> {
    data: T;
    /** Timestamp (ms) de la récupération amont */
    fetchedAt: number;
    /** `true` si la valeur a dépassé son TTL (rafraîchissement en cours ou en échec) */
    stale: boolean;
}

export interface CachedLoaderOptions<T> {
    store: CacheStore;
    key: string;
    /** Durée pendant laquelle la valeur est considérée fraîche */
    ttlMs: number;
    /** Durée de conservation d'une valeur périmée, servie en secours */
    staleTtlMs: number;
    fetcher: () => Promise<T>;
    /** Durée max du verrou de rafraîchissement (doit couvrir le fetch) */
    lockTtlMs?: number;
    /** Attente max d'une valeur quand une autre replica rafraîchit et qu'aucun secours n'existe */
    waitTimeoutMs?: number;
    pollIntervalMs?: number;
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
    onError?: (error: unknown) => void;
}

interface StoredEntry<T> {
    data: T;
    fetchedAt: number;
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Cache « à la demande » (pas de worker) devant une source lente ou limitée.
 *
 * - Une valeur fraîche est servie directement depuis le store.
 * - Sinon, une seule requête par process (single-flight) tente de prendre le
 *   verrou distribué ; une seule replica rafraîchit donc à la fois.
 * - Les replicas qui n'ont pas le verrou servent la valeur périmée si elle
 *   existe, ou attendent que la valeur apparaisse.
 * - Si le rafraîchissement échoue, la valeur périmée est servie.
 */
export function createCachedLoader<T>(options: CachedLoaderOptions<T>) {
    const {
        store, key, ttlMs, staleTtlMs, fetcher,
        lockTtlMs = 30_000,
        waitTimeoutMs = 10_000,
        pollIntervalMs = 250,
        now = Date.now,
        sleep = defaultSleep,
        onError = () => {},
    } = options;
    const lockKey = `${key}:lock`;

    let inFlight: Promise<CachedValue<T>> | null = null;

    const isFresh = (entry: StoredEntry<T>) => now() - entry.fetchedAt < ttlMs;

    async function read(): Promise<StoredEntry<T> | null> {
        const raw = await store.get(key);
        if (!raw) return null;
        try {
            return JSON.parse(raw) as StoredEntry<T>;
        } catch {
            return null;
        }
    }

    function toValue(entry: StoredEntry<T>): CachedValue<T> {
        return { data: entry.data, fetchedAt: entry.fetchedAt, stale: !isFresh(entry) };
    }

    async function waitForValue(): Promise<CachedValue<T>> {
        const deadline = now() + waitTimeoutMs;
        while (now() < deadline) {
            await sleep(pollIntervalMs);
            const entry = await read();
            if (entry) return toValue(entry);
        }
        throw new Error(`Aucune valeur disponible pour ${key} après ${waitTimeoutMs} ms`);
    }

    async function refresh(previous: StoredEntry<T> | null): Promise<CachedValue<T>> {
        const token = randomUUID();
        if (!(await store.tryLock(lockKey, token, lockTtlMs))) {
            return previous ? toValue(previous) : waitForValue();
        }

        try {
            // Une autre replica a pu rafraîchir entre notre lecture et le verrou.
            const current = await read();
            if (current && isFresh(current)) return toValue(current);

            const data = await fetcher();
            const entry: StoredEntry<T> = { data, fetchedAt: now() };
            await store.set(key, JSON.stringify(entry), ttlMs + staleTtlMs);
            return toValue(entry);
        } catch (error) {
            onError(error);
            if (previous) return toValue(previous);
            throw error;
        } finally {
            await store.unlock(lockKey, token).catch(onError);
        }
    }

    return async function load(): Promise<CachedValue<T>> {
        const entry = await read();
        if (entry && isFresh(entry)) return toValue(entry);

        inFlight ??= refresh(entry).finally(() => {
            inFlight = null;
        });
        return inFlight;
    };
}
