import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, verifyAccessToken } from "@/lib/auth/jwt";

export const config = {
    matcher: ["/admin/:path*"],
};

/**
 * Vérification optimiste de l'accès à /admin. Sans access token valide, renvoie
 * vers /connexion, qui gère côté navigateur le refresh puis la redirection vers
 * la page de login (URLs lues dans /config.js). L'autorisation réelle
 * (whitelist) est vérifiée côté serveur par `requireAdmin()`.
 */
export async function proxy(request: NextRequest) {
    const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    const result = await verifyAccessToken(token, process.env.JWT_SECRET ?? "");
    if (result.kind === "valid") return NextResponse.next();

    const url = new URL("/connexion", request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
}
