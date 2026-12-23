import {
    getMonitorsResponseSchema,
    type GetMonitorsParams,
    type Monitor,
} from "./schema";

export class UptimeRobotError extends Error {
    constructor(message: string, readonly cause?: unknown) {
        super(message);
        this.name = "UptimeRobotError";
    }
}

export interface UptimeRobotClientOptions {
    apiKey: string;
    baseUrl?: string;
    timeoutMs?: number;
    fetch?: typeof fetch;
    /**
     * Appelé avant chaque requête HTTP sortante. Permet au garde-fou de débit
     * de refuser l'appel (en levant une erreur) avant qu'il ne parte.
     */
    beforeRequest?: () => Promise<void>;
}

/** Taille de page maximale autorisée par l'API v2 */
const PAGE_LIMIT = 50;

/**
 * Client typé de l'API Uptime Robot v2. Toutes les réponses sont validées par
 * zod : une évolution de l'API se traduit par une erreur explicite plutôt que
 * par des `undefined` silencieux dans l'UI.
 */
export class UptimeRobotClient {
    private readonly apiKey: string;
    private readonly baseUrl: string;
    private readonly timeoutMs: number;
    private readonly fetchImpl: typeof fetch;
    private readonly beforeRequest?: () => Promise<void>;

    constructor(options: UptimeRobotClientOptions) {
        this.apiKey = options.apiKey;
        this.baseUrl = (options.baseUrl ?? "https://api.uptimerobot.com/v2").replace(/\/$/, "");
        this.timeoutMs = options.timeoutMs ?? 15_000;
        this.fetchImpl = options.fetch ?? fetch;
        this.beforeRequest = options.beforeRequest;
    }

    /** Récupère une page de moniteurs. */
    async getMonitorsPage(params: GetMonitorsParams = {}) {
        const body = new URLSearchParams({
            api_key: this.apiKey,
            format: "json",
            logs: "1",
            offset: String(params.offset ?? 0),
            limit: String(Math.min(params.limit ?? PAGE_LIMIT, PAGE_LIMIT)),
            all_time_uptime_ratio: "1",
            response_times: "1",
        });
        if (params.logsStartDate !== undefined) {
            body.set("logs_start_date", String(params.logsStartDate));
        }
        if (params.responseTimesStartDate !== undefined) {
            body.set("response_times_start_date", String(params.responseTimesStartDate));
            body.set("response_times_end_date", String(params.responseTimesEndDate ?? Math.floor(Date.now() / 1000)));
        }
        if (params.responseTimesAverage !== undefined) {
            body.set("response_times_average", String(params.responseTimesAverage));
        }
        if (params.customUptimeRatios?.length) {
            body.set("custom_uptime_ratios", params.customUptimeRatios.join("-"));
        }

        await this.beforeRequest?.();

        let res: Response;
        try {
            res = await this.fetchImpl(`${this.baseUrl}/getMonitors`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Cache-Control": "no-cache",
                },
                body,
                signal: AbortSignal.timeout(this.timeoutMs),
                cache: "no-store",
            });
        } catch (e) {
            throw new UptimeRobotError("Requête Uptime Robot impossible", e);
        }

        if (!res.ok) {
            throw new UptimeRobotError(`Uptime Robot a répondu HTTP ${res.status}`);
        }

        let json: unknown;
        try {
            json = await res.json();
        } catch (e) {
            throw new UptimeRobotError("Réponse Uptime Robot non JSON", e);
        }

        const parsed = getMonitorsResponseSchema.safeParse(json);
        if (!parsed.success) {
            throw new UptimeRobotError("Réponse Uptime Robot invalide", parsed.error);
        }
        if (parsed.data.stat === "fail") {
            throw new UptimeRobotError(
                `Erreur Uptime Robot : ${parsed.data.error.message ?? parsed.data.error.type ?? "inconnue"}`,
            );
        }
        return parsed.data;
    }

    /** Récupère tous les moniteurs, en suivant la pagination si nécessaire. */
    async getAllMonitors(params: Omit<GetMonitorsParams, "offset" | "limit"> = {}): Promise<Monitor[]> {
        const monitors: Monitor[] = [];
        let offset = 0;
        for (;;) {
            const page = await this.getMonitorsPage({ ...params, offset, limit: PAGE_LIMIT });
            monitors.push(...page.monitors);
            offset += page.monitors.length;
            if (page.monitors.length === 0 || offset >= page.pagination.total) {
                return monitors;
            }
        }
    }
}
