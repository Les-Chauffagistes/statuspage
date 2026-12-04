import { errors, jwtVerify } from "jose";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

export type TokenVerification =
    | { kind: "valid"; userId: number; pseudo: string | null }
    | { kind: "expired" }
    | { kind: "invalid" };

/**
 * Vérifie localement un access token émis par auth-service-back
 * (HS256, `sub` = id utilisateur, `type` = "access").
 */
export async function verifyAccessToken(
    token: string | undefined,
    secret: string,
    currentDate?: Date,
): Promise<TokenVerification> {
    if (!token) return { kind: "invalid" };
    try {
        const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
            algorithms: ["HS256"],
            currentDate,
        });
        const userId = Number(payload.sub);
        if (payload.type !== "access" || !Number.isSafeInteger(userId)) return { kind: "invalid" };
        const pseudo = typeof payload.pseudo === "string" ? payload.pseudo : null;
        return { kind: "valid", userId, pseudo };
    } catch (error) {
        if (error instanceof errors.JWTExpired) return { kind: "expired" };
        return { kind: "invalid" };
    }
}
