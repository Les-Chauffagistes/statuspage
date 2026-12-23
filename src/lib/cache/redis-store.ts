import type Redis from "ioredis";
import type { CacheStore } from "./store";

const UNLOCK_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

export class RedisStore implements CacheStore {
    constructor(
        private readonly redis: Redis,
        private readonly now: () => number = Date.now,
        private readonly readyTimeoutMs = 2_000,
    ) {}

    /**
     * Attend brièvement la connexion initiale : sans cela, les premières
     * requêtes après un démarrage basculeraient en mémoire et contourneraient
     * le verrou distribué.
     */
    private async ready(): Promise<Redis> {
        const { redis } = this;
        if (redis.status === "ready") return redis;
        if (redis.status !== "connecting" && redis.status !== "connect" && redis.status !== "wait") {
            throw new Error(`Redis indisponible (${redis.status})`);
        }
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => {
                redis.off("ready", onReady);
                reject(new Error("Connexion Redis trop lente"));
            }, this.readyTimeoutMs);
            const onReady = () => {
                clearTimeout(timer);
                resolve();
            };
            redis.once("ready", onReady);
        });
        return redis;
    }

    async get(key: string) {
        return (await this.ready()).get(key);
    }

    async set(key: string, value: string, ttlMs: number) {
        await (await this.ready()).set(key, value, "PX", ttlMs);
    }

    async tryLock(key: string, token: string, ttlMs: number) {
        return (await (await this.ready()).set(key, token, "PX", ttlMs, "NX")) === "OK";
    }

    async unlock(key: string, token: string) {
        await (await this.ready()).eval(UNLOCK_SCRIPT, 1, key, token);
    }

    async incrWindow(key: string, windowMs: number) {
        await this.ready();
        const windowKey = `${key}:${Math.floor(this.now() / windowMs)}`;
        const results = await this.redis.multi().incr(windowKey).pexpire(windowKey, windowMs).exec();
        const [err, count] = results?.[0] ?? [new Error("Réponse MULTI vide"), null];
        if (err) throw err;
        return Number(count);
    }
}
