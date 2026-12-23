import "server-only";
import { IncidentStatus } from "@/generated/prisma/enums";
import { prisma } from "./prisma";

const withUpdates = { updates: { orderBy: { createdAt: "desc" } } } as const;

export function getOpenIncidents() {
    return prisma.incident.findMany({
        where: { status: { not: IncidentStatus.RESOLVED } },
        include: withUpdates,
        orderBy: { createdAt: "desc" },
    });
}

/** Incidents résolus depuis `days` jours (historique de la page d'accueil). */
export function getRecentResolvedIncidents(days: number, now = new Date()) {
    return prisma.incident.findMany({
        where: {
            status: IncidentStatus.RESOLVED,
            resolvedAt: { gte: new Date(now.getTime() - days * 86_400_000) },
        },
        include: withUpdates,
        orderBy: { createdAt: "desc" },
    });
}

export function listIncidents(take = 50, skip = 0) {
    return prisma.incident.findMany({
        include: withUpdates,
        orderBy: { createdAt: "desc" },
        take,
        skip,
    });
}

export function countIncidents() {
    return prisma.incident.count();
}

export function getIncident(id: number) {
    return prisma.incident.findUnique({ where: { id }, include: withUpdates });
}

export type IncidentWithUpdates = NonNullable<Awaited<ReturnType<typeof getIncident>>>;

/** Incidents touchant un composant, ouverts d'abord puis les plus récents. */
export function getIncidentsForComponent(componentId: string, take = 10) {
    return prisma.incident.findMany({
        where: { components: { has: componentId } },
        include: withUpdates,
        orderBy: [{ resolvedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
        take,
    });
}
