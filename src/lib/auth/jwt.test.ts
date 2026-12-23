import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { verifyAccessToken } from "./jwt";

const SECRET = "secret-de-test";

async function sign(payload: Record<string, unknown>, { secret = SECRET, exp = "15m" } = {}) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime(exp)
        .sign(new TextEncoder().encode(secret));
}

describe("verifyAccessToken", () => {
    it("accepte un access token valide (format auth-service-back)", async () => {
        const token = await sign({ sub: "42", pseudo: "satoshi", type: "access" });
        expect(await verifyAccessToken(token, SECRET)).toEqual({ kind: "valid", userId: 42, pseudo: "satoshi" });
    });

    it("signale un token expiré", async () => {
        const token = await sign({ sub: "42", type: "access" }, { exp: "1s" });
        const later = new Date(Date.now() + 60_000);
        expect(await verifyAccessToken(token, SECRET, later)).toEqual({ kind: "expired" });
    });

    it("refuse une mauvaise signature, un autre type ou un sub invalide", async () => {
        expect(await verifyAccessToken(await sign({ sub: "1", type: "access" }, { secret: "autre" }), SECRET)).toEqual({ kind: "invalid" });
        expect(await verifyAccessToken(await sign({ sub: "1", type: "onboarding" }), SECRET)).toEqual({ kind: "invalid" });
        expect(await verifyAccessToken(await sign({ sub: "abc", type: "access" }), SECRET)).toEqual({ kind: "invalid" });
        expect(await verifyAccessToken(undefined, SECRET)).toEqual({ kind: "invalid" });
        expect(await verifyAccessToken("pas.un.jwt", SECRET)).toEqual({ kind: "invalid" });
    });

    it("refuse l'algorithme none", async () => {
        const header = Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url");
        const body = Buffer.from(JSON.stringify({ sub: "1", type: "access" })).toString("base64url");
        expect(await verifyAccessToken(`${header}.${body}.`, SECRET)).toEqual({ kind: "invalid" });
    });
});
