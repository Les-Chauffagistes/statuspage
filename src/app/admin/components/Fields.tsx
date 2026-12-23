import {
    INCIDENT_IMPACT_LABEL, INCIDENT_STATUS_LABEL,
    type IncidentImpactValue, type IncidentStatusValue,
} from "@/lib/status/labels";

export function StatusSelect({ defaultValue = "INVESTIGATING" }: { defaultValue?: IncidentStatusValue }) {
    return (
        <label>
            Statut
            <select name="status" defaultValue={defaultValue}>
                {Object.entries(INCIDENT_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
        </label>
    );
}

export function ImpactSelect({ defaultValue = "MINOR" }: { defaultValue?: IncidentImpactValue }) {
    return (
        <label>
            Impact
            <select name="impact" defaultValue={defaultValue}>
                {Object.entries(INCIDENT_IMPACT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
        </label>
    );
}
