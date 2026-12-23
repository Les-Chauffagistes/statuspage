import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { parseAdminIds } from "@/lib/auth/admin";
import { ACCESS_TOKEN_COOKIE, verifyAccessToken } from "@/lib/auth/jwt";
import { env } from "./env";

export interface Admin {
    userId: number;
    pseudo: string | null;
}

/** Admin connecté, ou `null` (non connecté, token invalide/expiré, ou id non whitelisté). */
export async function getAdmin(): Promise<Admin | null> {
    const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
    const result = await verifyAccessToken(token, env.jwtSecret);
    if (result.kind !== "valid") return null;
    if (!parseAdminIds(env.adminUserIds).has(result.userId)) return null;
    return { userId: result.userId, pseudo: result.pseudo };
}

/**
 * À appeler en tête de chaque page et Server Action d'administration : le
 * proxy ne fait qu'une vérification optimiste. Répond 404 pour ne pas révéler
 * l'existence de l'administration.
 */
export async function requireAdmin(): Promise<Admin> {
    const admin = await getAdmin();
    if (!admin) notFound();
    return admin;
}
