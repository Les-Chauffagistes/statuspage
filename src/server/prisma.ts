import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
    return new PrismaClient({ adapter: new PrismaPg({ connectionString: env.databaseUrl }) });
}

/** Instance unique (réutilisée entre rechargements à chaud en dev). */
export const prisma = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
