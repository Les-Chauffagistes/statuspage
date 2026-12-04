import { describe, expect, it, vi } from "vitest";
import { monitor } from "@/test/fixtures";
import { UptimeRobotClient, UptimeRobotError } from "./client";

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("UptimeRobotClient", () => {
    it("envoie les bons paramètres et valide la réponse", async () => {
        const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
            stat: "ok", pagination: { offset: 0, limit: 50, total: 1 }, monitors: [monitor(1)],
        }));
        const client = new UptimeRobotClient({ apiKey: "k", fetch: fetchMock });
        const monitors = await client.getAllMonitors({
            logsStartDate: 123,
            customUptimeRatios: [1, 7, 30, 90],
            responseTimesStartDate: 1000,
            responseTimesEndDate: 2000,
            responseTimesAverage: 60,
        });

        expect(monitors.map(m => m.id)).toEqual([1]);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://api.uptimerobot.com/v2/getMonitors");
        const body = init?.body as URLSearchParams;
        expect(body.get("api_key")).toBe("k");
        expect(body.get("logs")).toBe("1");
        expect(body.get("logs_start_date")).toBe("123");
        expect(body.get("custom_uptime_ratios")).toBe("1-7-30-90");
        expect(body.get("response_times_start_date")).toBe("1000");
        expect(body.get("response_times_end_date")).toBe("2000");
        expect(body.get("response_times_average")).toBe("60");
    });

    it("suit la pagination", async () => {
        const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
            const offset = Number((init?.body as URLSearchParams).get("offset"));
            const ids = offset === 0 ? Array.from({ length: 50 }, (_, i) => i + 1) : [51, 52];
            return jsonResponse({ stat: "ok", pagination: { offset, limit: 50, total: 52 }, monitors: ids.map(id => monitor(id)) });
        });
        const before = vi.fn(async () => {});
        const client = new UptimeRobotClient({ apiKey: "k", fetch: fetchMock, beforeRequest: before });
        expect(await client.getAllMonitors()).toHaveLength(52);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(before).toHaveBeenCalledTimes(2);
    });

    it("lève une UptimeRobotError sur stat=fail, HTTP en erreur ou format inattendu", async () => {
        const make = (res: Response) => new UptimeRobotClient({ apiKey: "k", fetch: async () => res });
        await expect(make(jsonResponse({ stat: "fail", error: { message: "api_key invalide" } })).getAllMonitors())
            .rejects.toThrow("api_key invalide");
        await expect(make(jsonResponse({}, 429)).getAllMonitors()).rejects.toBeInstanceOf(UptimeRobotError);
        await expect(make(jsonResponse({ stat: "ok", monitors: "x" })).getAllMonitors()).rejects.toBeInstanceOf(UptimeRobotError);
    });

    it("ne part pas si le garde-fou refuse", async () => {
        const fetchMock = vi.fn<typeof fetch>();
        const client = new UptimeRobotClient({
            apiKey: "k", fetch: fetchMock,
            beforeRequest: async () => { throw new Error("limite"); },
        });
        await expect(client.getAllMonitors()).rejects.toThrow("limite");
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
