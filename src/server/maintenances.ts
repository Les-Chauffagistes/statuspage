import "server-only";
import { prisma } from "./prisma";

/** Maintenances en cours ou à venir (non annulées). */
export function getCurrentAndUpcomingMaintenances(now = new Date()) {
    return prisma.maintenance.findMany({
        where: { cancelledAt: null, scheduledEnd: { gt: now } },
        orderBy: { scheduledStart: "asc" },
    });
}

export function listMaintenances(take = 50) {
    return prisma.maintenance.findMany({ orderBy: { scheduledStart: "desc" }, take });
}

export function getMaintenance(id: number) {
    return prisma.maintenance.findUnique({ where: { id } });
}

export type MaintenanceRow = NonNullable<Awaited<ReturnType<typeof getMaintenance>>>;
