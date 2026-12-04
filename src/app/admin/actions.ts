"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
    createIncidentSchema, editIncidentSchema, firstError, formToObject,
    incidentUpdateSchema, maintenanceSchema, type FormState,
} from "@/lib/admin/forms";
import { logger } from "@/server/logger";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/session";

function parseId(raw: unknown): number {
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Identifiant invalide");
    return id;
}

export async function createIncident(_: FormState, form: FormData): Promise<FormState> {
    const admin = await requireAdmin();
    const parsed = createIncidentSchema.safeParse(formToObject(form));
    if (!parsed.success) return { error: firstError(parsed.error) };
    const { title, impact, status, components, message } = parsed.data;

    const incident = await prisma.incident.create({
        data: {
            title, impact, status, components,
            createdBy: admin.userId,
            resolvedAt: status === "RESOLVED" ? new Date() : null,
            updates: { create: { status, message, authorId: admin.userId, authorName: admin.pseudo } },
        },
    });
    logger.info("Incident créé", { incidentId: incident.id, adminId: admin.userId });
    redirect(`/admin/incidents/${incident.id}`);
}

export async function editIncident(incidentId: number, _: FormState, form: FormData): Promise<FormState> {
    const admin = await requireAdmin();
    const parsed = editIncidentSchema.safeParse(formToObject(form));
    if (!parsed.success) return { error: firstError(parsed.error) };

    await prisma.incident.update({ where: { id: parseId(incidentId) }, data: parsed.data });
    logger.info("Incident modifié", { incidentId, adminId: admin.userId });
    refresh();
    return { ok: true, savedAt: Date.now() };
}

export async function postIncidentUpdate(incidentId: number, _: FormState, form: FormData): Promise<FormState> {
    const admin = await requireAdmin();
    const parsed = incidentUpdateSchema.safeParse(formToObject(form));
    if (!parsed.success) return { error: firstError(parsed.error) };
    const { status, message } = parsed.data;
    const id = parseId(incidentId);

    await prisma.$transaction([
        prisma.incidentUpdate.create({
            data: { incidentId: id, status, message, authorId: admin.userId, authorName: admin.pseudo },
        }),
        prisma.incident.update({
            where: { id },
            data: { status, resolvedAt: status === "RESOLVED" ? new Date() : null },
        }),
    ]);
    logger.info("Mise à jour d'incident publiée", { incidentId: id, status, adminId: admin.userId });
    refresh();
    return { ok: true, savedAt: Date.now() };
}

export async function deleteIncident(incidentId: number): Promise<void> {
    const admin = await requireAdmin();
    await prisma.incident.delete({ where: { id: parseId(incidentId) } });
    logger.info("Incident supprimé", { incidentId, adminId: admin.userId });
    redirect("/admin");
}

export async function deleteIncidentUpdate(incidentId: number, updateId: number): Promise<void> {
    const admin = await requireAdmin();
    await prisma.incidentUpdate.delete({ where: { id: parseId(updateId), incidentId: parseId(incidentId) } });
    logger.info("Mise à jour d'incident supprimée", { incidentId, updateId, adminId: admin.userId });
    redirect(`/admin/incidents/${incidentId}`);
}

export async function createMaintenance(_: FormState, form: FormData): Promise<FormState> {
    const admin = await requireAdmin();
    const parsed = maintenanceSchema.safeParse(formToObject(form));
    if (!parsed.success) return { error: firstError(parsed.error) };

    const maintenance = await prisma.maintenance.create({ data: { ...parsed.data, createdBy: admin.userId } });
    logger.info("Maintenance planifiée", { maintenanceId: maintenance.id, adminId: admin.userId });
    redirect("/admin");
}

export async function editMaintenance(maintenanceId: number, _: FormState, form: FormData): Promise<FormState> {
    const admin = await requireAdmin();
    const parsed = maintenanceSchema.safeParse(formToObject(form));
    if (!parsed.success) return { error: firstError(parsed.error) };

    await prisma.maintenance.update({ where: { id: parseId(maintenanceId) }, data: parsed.data });
    logger.info("Maintenance modifiée", { maintenanceId, adminId: admin.userId });
    refresh();
    return { ok: true, savedAt: Date.now() };
}

export async function setMaintenanceCancelled(maintenanceId: number, cancelled: boolean): Promise<void> {
    const admin = await requireAdmin();
    await prisma.maintenance.update({
        where: { id: parseId(maintenanceId) },
        data: { cancelledAt: cancelled ? new Date() : null },
    });
    logger.info(cancelled ? "Maintenance annulée" : "Maintenance rétablie", { maintenanceId, adminId: admin.userId });
    redirect(`/admin/maintenances/${maintenanceId}`);
}

export async function deleteMaintenance(maintenanceId: number): Promise<void> {
    const admin = await requireAdmin();
    await prisma.maintenance.delete({ where: { id: parseId(maintenanceId) } });
    logger.info("Maintenance supprimée", { maintenanceId, adminId: admin.userId });
    redirect("/admin");
}
