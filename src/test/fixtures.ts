import type { Monitor, MonitorLog } from "@/lib/uptimerobot/schema";

export const DAY = 86_400;
/** 2026-12-04T12:00:00Z */
export const NOW = 1_796_392_800;

export function log(type: number, datetime: number): MonitorLog {
    return { type, datetime, duration: 0 };
}

export function monitor(id: number, overrides: Partial<Monitor> = {}): Monitor {
    return {
        id,
        friendly_name: `Moniteur ${id}`,
        url: "https://example.test",
        type: 1,
        interval: 300,
        status: 2,
        create_datetime: NOW - 365 * DAY,
        custom_uptime_ratio: "100.000-100.000-100.000-100.000",
        logs: [],
        response_times: [],
        ...overrides,
    };
}
