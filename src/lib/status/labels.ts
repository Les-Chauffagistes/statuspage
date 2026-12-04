import type { ComponentStatus, DayStatus, OverallStatus } from "./aggregate";

export type IncidentStatusValue = "INVESTIGATING" | "IDENTIFIED" | "MONITORING" | "RESOLVED";
export type IncidentImpactValue = "MINOR" | "MAJOR" | "CRITICAL";

export const INCIDENT_STATUS_LABEL: Record<IncidentStatusValue, string> = {
    INVESTIGATING: "Investigation en cours",
    IDENTIFIED: "Cause identifiée",
    MONITORING: "Sous surveillance",
    RESOLVED: "Résolu",
};

export const INCIDENT_IMPACT_LABEL: Record<IncidentImpactValue, string> = {
    MINOR: "Mineur",
    MAJOR: "Majeur",
    CRITICAL: "Critique",
};

export const COMPONENT_STATUS_LABEL: Record<ComponentStatus, string> = {
    operational: "Opérationnel",
    degraded: "Dégradé",
    down: "En panne",
    maintenance: "En maintenance",
    unknown: "Inconnu",
};

export const DAY_STATUS_LABEL: Record<DayStatus, string> = {
    operational: "Aucune panne",
    minor: "Coupure brève",
    degraded: "Panne partielle",
    down: "Panne",
    nodata: "Pas de données",
};

export const OVERALL_STATUS_LABEL: Record<OverallStatus, string> = {
    operational: "Tous les services sont opérationnels",
    maintenance: "Maintenance en cours",
    degraded: "Certains services sont dégradés",
    partial_outage: "Panne partielle",
    major_outage: "Panne majeure",
};

export type MaintenancePhase = "upcoming" | "in_progress" | "completed" | "cancelled";

export const MAINTENANCE_PHASE_LABEL: Record<MaintenancePhase, string> = {
    upcoming: "Planifiée",
    in_progress: "En cours",
    completed: "Terminée",
    cancelled: "Annulée",
};

export function maintenancePhase(
    m: { scheduledStart: Date; scheduledEnd: Date; cancelledAt: Date | null },
    now = new Date(),
): MaintenancePhase {
    if (m.cancelledAt) return "cancelled";
    if (now < m.scheduledStart) return "upcoming";
    if (now < m.scheduledEnd) return "in_progress";
    return "completed";
}
