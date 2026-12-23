import "server-only";
import { createCachedLoader, type CachedValue } from "@/lib/cache/cached-loader";
import { createRateGuard } from "@/lib/cache/rate-guard";
import { HISTORY_DAYS, RATIO_DAYS } from "@/lib/status/aggregate";
import { UptimeRobotClient } from "@/lib/uptimerobot/client";
import type { Monitor } from "@/lib/uptimerobot/schema";
import { cacheStore } from "./cache";
import { env } from "./env";
import { logger } from "./logger";

/** Durée de fraîcheur du cache Uptime Robot */
export const MONITORS_TTL_MS = 5 * 60_000;

/**
 * Uptime Robot limite à 10 req/min. Le cache (1 req / 5 min) suffit à rester
 * très en dessous ; ce garde-fou est un filet de sécurité. Fenêtre fixe de
 * 60 s : 5 max par fenêtre garantit ≤ 10 sur toute fenêtre glissante.
 */
const MAX_REQUESTS_PER_WINDOW = 5;

/** Version à incrémenter quand la forme des données en cache change. */
const CACHE_KEY = "statuspage:uptimerobot:monitors:v2";

/** Historique de latence : 7 jours (maximum de l'API), moyenné par heure. */
export const LATENCY_DAYS = 7;
const LATENCY_AVERAGE_MINUTES = 60;

const globalForMonitors = globalThis as unknown as {
    loadMonitors?: () => Promise<CachedValue<Monitor[]>>;
};

function create() {
    const client = new UptimeRobotClient({
        apiKey: env.uptimeRobotApiKey,
        beforeRequest: createRateGuard(cacheStore, "statuspage:uptimerobot:rate", MAX_REQUESTS_PER_WINDOW),
    });

    return createCachedLoader<Monitor[]>({
        store: cacheStore,
        key: CACHE_KEY,
        ttlMs: MONITORS_TTL_MS,
        // Conserve la dernière valeur connue 24 h pour survivre à une panne d'Uptime Robot.
        staleTtlMs: 24 * 60 * 60_000,
        fetcher: async () => {
            // Un jour de marge pour couvrir le début du premier jour de l'historique (fuseau de Paris).
            const now = Math.floor(Date.now() / 1000);
            const monitors = await client.getAllMonitors({
                logsStartDate: now - (HISTORY_DAYS + 1) * 86_400,
                customUptimeRatios: RATIO_DAYS,
                responseTimesStartDate: now - LATENCY_DAYS * 86_400,
                responseTimesEndDate: now,
                responseTimesAverage: LATENCY_AVERAGE_MINUTES,
            });
            logger.info("Moniteurs Uptime Robot rafraîchis", { count: monitors.length });
            return monitors;
        },
        onError: error => logger.error("Rafraîchissement Uptime Robot en échec", { error: String(error) }),
    });
}

/** Moniteurs Uptime Robot, servis depuis le cache (rafraîchi à la demande). */
export function getMonitors(): Promise<CachedValue<Monitor[]>> {
    globalForMonitors.loadMonitors ??= create();
    return globalForMonitors.loadMonitors();
}
