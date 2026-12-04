import "server-only";
import Redis from "ioredis";
import { FallbackStore } from "@/lib/cache/fallback-store";
import { MemoryStore } from "@/lib/cache/memory-store";
import { RedisStore } from "@/lib/cache/redis-store";
import type { CacheStore } from "@/lib/cache/store";
import { env } from "./env";
import { logger } from "./logger";

const globalForCache = globalThis as unknown as { cacheStore?: CacheStore };

function create(): CacheStore {
    const memory = new MemoryStore();
    const url = env.redisUrl;
    if (!url) {
        logger.warn("REDIS_URL absente : cache en mémoire du process");
        return memory;
    }

    const redis = new Redis(url, {
        // Échouer vite plutôt que de faire attendre la page : on bascule en mémoire.
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 2_000,
        commandTimeout: 1_000,
        retryStrategy: times => Math.min(times * 500, 5_000),
    });
    let lastWarn = 0;
    redis.on("error", (error: unknown) => {
        // ioredis émet une erreur à chaque tentative de reconnexion : on limite le bruit.
        if (Date.now() - lastWarn > 60_000) {
            lastWarn = Date.now();
            logger.warn("Redis indisponible", { error: String(error) });
        }
    });

    return new FallbackStore(new RedisStore(redis), memory, (op, error) => {
        logger.warn("Opération Redis en échec, repli mémoire", { op, error: String(error) });
    });
}

export const cacheStore = globalForCache.cacheStore ?? create();
globalForCache.cacheStore = cacheStore;
