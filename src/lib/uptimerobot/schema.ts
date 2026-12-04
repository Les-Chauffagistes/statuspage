import { z } from "zod";

/**
 * Schémas de l'API Uptime Robot v2 (`POST /v2/getMonitors`).
 *
 * La v3 n'expose ni les logs ni les ratios d'uptime personnalisés dans un seul
 * appel : la v2 permet d'obtenir tout ce dont la page a besoin en une requête.
 * Seuls les champs utilisés sont validés ; les autres sont ignorés.
 */

/** 0 = en pause, 1 = pas encore vérifié, 2 = up, 8 = semble down, 9 = down */
export const MonitorStatus = {
    PAUSED: 0,
    NOT_CHECKED: 1,
    UP: 2,
    SEEMS_DOWN: 8,
    DOWN: 9,
} as const;
export type MonitorStatus = (typeof MonitorStatus)[keyof typeof MonitorStatus];

/** 1 = down, 2 = up, 98 = démarré, 99 = en pause */
export const LogType = {
    DOWN: 1,
    UP: 2,
    STARTED: 98,
    PAUSED: 99,
} as const;
export type LogType = (typeof LogType)[keyof typeof LogType];

const monitorStatusSchema = z.union([
    z.literal(0), z.literal(1), z.literal(2), z.literal(8), z.literal(9),
]);

export const monitorLogSchema = z.object({
    type: z.number().int(),
    /** Timestamp unix (secondes) du début de l'état */
    datetime: z.number().int(),
    /** Durée de l'état en secondes (pour le dernier log : jusqu'à maintenant) */
    duration: z.number().int(),
    reason: z.object({
        code: z.union([z.string(), z.number()]),
        detail: z.string(),
    }).optional(),
});
export type MonitorLog = z.infer<typeof monitorLogSchema>;

export const responseTimeSchema = z.object({
    /** Timestamp unix (secondes) */
    datetime: z.number().int(),
    /** Temps de réponse en millisecondes */
    value: z.number(),
});
export type ResponseTime = z.infer<typeof responseTimeSchema>;

export const monitorSchema = z.object({
    id: z.number().int(),
    friendly_name: z.string(),
    url: z.string(),
    type: z.number().int(),
    interval: z.number().int(),
    status: monitorStatusSchema,
    create_datetime: z.number().int(),
    /** Ratios séparés par des tirets, dans l'ordre demandé (ex. "100.000-99.940-99.988-96.944") */
    custom_uptime_ratio: z.string().optional(),
    all_time_uptime_ratio: z.string().optional(),
    average_response_time: z.string().optional(),
    logs: z.array(monitorLogSchema).default([]),
    /** Du plus récent au plus ancien */
    response_times: z.array(responseTimeSchema).default([]),
});
export type Monitor = z.infer<typeof monitorSchema>;

export const getMonitorsResponseSchema = z.discriminatedUnion("stat", [
    z.object({
        stat: z.literal("ok"),
        pagination: z.object({
            offset: z.number().int(),
            limit: z.number().int(),
            total: z.number().int(),
        }),
        monitors: z.array(monitorSchema),
    }),
    z.object({
        stat: z.literal("fail"),
        error: z.object({
            type: z.string().optional(),
            message: z.string().optional(),
        }).loose(),
    }),
]);
export type GetMonitorsResponse = z.infer<typeof getMonitorsResponseSchema>;

export interface GetMonitorsParams {
    /** Début de la fenêtre des logs (timestamp unix, secondes) */
    logsStartDate?: number;
    /** Ratios d'uptime à calculer, en jours (ex. [1, 7, 30, 90]) */
    customUptimeRatios?: readonly number[];
    /** Début de l'historique de temps de réponse (timestamp unix, secondes ; 7 jours max) */
    responseTimesStartDate?: number;
    responseTimesEndDate?: number;
    /** Agrège les temps de réponse par tranches de N minutes */
    responseTimesAverage?: number;
    offset?: number;
    limit?: number;
}
