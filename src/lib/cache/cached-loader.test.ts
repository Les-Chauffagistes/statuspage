import { describe, expect, it, vi } from "vitest";
import { createCachedLoader } from "./cached-loader";
import { MemoryStore } from "./memory-store";
import { createRateGuard, RateLimitedError } from "./rate-guard";

const TTL = 5 * 60_000;

function setup(fetcher: () => Promise<string>, store = new MemoryStore(() => clock.now)) {
    const load = createCachedLoader({
        store, key: "k", ttlMs: TTL, staleTtlMs: 60 * 60_000, fetcher,
        now: () => clock.now,
        sleep: async ms => { clock.now += ms; },
        waitTimeoutMs: 1_000,
    });
    return { load, store };
}

const clock = { now: 1_000_000 };

describe("createCachedLoader", () => {
    it("sert depuis le cache pendant le TTL", async () => {
        clock.now = 1_000_000;
        const fetcher = vi.fn(async () => "v1");
        const { load } = setup(fetcher);
        expect((await load()).data).toBe("v1");
        clock.now += TTL - 1;
        expect(await load()).toMatchObject({ data: "v1", stale: false });
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it("rafraîchit une fois le TTL dépassé", async () => {
        clock.now = 1_000_000;
        let n = 0;
        const fetcher = vi.fn(async () => `v${++n}`);
        const { load } = setup(fetcher);
        await load();
        clock.now += TTL;
        expect((await load()).data).toBe("v2");
        expect(fetcher).toHaveBeenCalledTimes(2);
    });

    it("single-flight : des appels simultanés ne déclenchent qu'une requête", async () => {
        clock.now = 1_000_000;
        let resolve!: (v: string) => void;
        const fetcher = vi.fn(() => new Promise<string>(r => { resolve = r; }));
        const { load } = setup(fetcher);
        const calls = Promise.all([load(), load(), load()]);
        await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
        resolve("v1");
        expect((await calls).map(c => c.data)).toEqual(["v1", "v1", "v1"]);
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it("plusieurs replicas partageant le store : une seule requête amont", async () => {
        clock.now = 1_000_000;
        const shared = new MemoryStore(() => clock.now);
        let resolve!: (v: string) => void;
        const fetcherA = vi.fn(() => new Promise<string>(r => { resolve = r; }));
        const fetcherB = vi.fn(async () => "B");
        const a = setup(fetcherA, shared);
        const b = setup(fetcherB, shared);

        const pa = a.load();
        await vi.waitFor(() => expect(fetcherA).toHaveBeenCalled());
        // La replica B attend la valeur produite par A au lieu d'appeler l'API.
        const pb = b.load();
        resolve("A");
        expect((await pa).data).toBe("A");
        expect((await pb).data).toBe("A");
        expect(fetcherB).not.toHaveBeenCalled();
    });

    it("une replica sans verrou sert la valeur périmée", async () => {
        clock.now = 1_000_000;
        const shared = new MemoryStore(() => clock.now);
        const a = setup(async () => "old", shared);
        await a.load();
        clock.now += TTL + 1;
        await shared.tryLock("k:lock", "autre-replica", 30_000);
        const fetcher = vi.fn(async () => "new");
        expect(await setup(fetcher, shared).load()).toMatchObject({ data: "old", stale: true });
        expect(fetcher).not.toHaveBeenCalled();
    });

    it("sert la valeur périmée si le rafraîchissement échoue", async () => {
        clock.now = 1_000_000;
        let fail = false;
        const { load } = setup(async () => {
            if (fail) throw new Error("API down");
            return "v1";
        });
        await load();
        clock.now += TTL + 1;
        fail = true;
        expect(await load()).toMatchObject({ data: "v1", stale: true });
    });

    it("propage l'erreur s'il n'existe aucune valeur", async () => {
        clock.now = 1_000_000;
        const { load } = setup(async () => { throw new Error("API down"); });
        await expect(load()).rejects.toThrow("API down");
    });
});

describe("createRateGuard", () => {
    it("refuse au-delà du maximum dans la fenêtre puis se réinitialise", async () => {
        const clockNow = { t: 0 };
        const store = new MemoryStore(() => clockNow.t);
        const guard = createRateGuard(store, "rate", 5, 60_000);
        for (let i = 0; i < 5; i++) await guard();
        await expect(guard()).rejects.toBeInstanceOf(RateLimitedError);
        clockNow.t += 60_000;
        await expect(guard()).resolves.toBeUndefined();
    });
});
