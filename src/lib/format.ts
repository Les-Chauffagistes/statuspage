import { TIME_ZONE } from "@/lib/status/days";

const dateTime = new Intl.DateTimeFormat("fr-FR", {
    timeZone: TIME_ZONE, day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const shortDateTime = new Intl.DateTimeFormat("fr-FR", {
    timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

export function formatDateTime(date: Date | number): string {
    return dateTime.format(date);
}

/** « 1 déc., 00:39 » : pour les listes compactes portant sur les derniers mois. */
export function formatShortDateTime(date: Date | number): string {
    return shortDateTime.format(date);
}

export function formatTime(date: Date | number): string {
    return timeFmt.format(date);
}

/** Formate une clé de jour `AAAA-MM-JJ` (déjà en heure de Paris). */
export function formatDayKey(key: string): string {
    return dayFmt.format(new Date(`${key}T00:00:00Z`));
}

/** Durée lisible : « 2 h 05 min », « 45 s ». */
export function formatDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds));
    const d = Math.floor(s / 86_400);
    const h = Math.floor((s % 86_400) / 3_600);
    const m = Math.floor((s % 3_600) / 60);
    if (d > 0) return h > 0 ? `${d} j ${h} h` : `${d} j`;
    if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
    if (m > 0) return `${m} min`;
    return `${s} s`;
}

export function formatRatio(ratio: number | null): string {
    if (ratio === null) return "—";
    if (ratio >= 100) return "100 %";
    // Arrondi inférieur : ne jamais afficher « 100,00 % » s'il y a eu une coupure.
    return `${(Math.floor(ratio * 100) / 100).toFixed(2).replace(".", ",")} %`;
}

/** « il y a 3 min » */
export function formatRelative(date: Date | number, now = Date.now()): string {
    const diff = Math.round((now - Number(date)) / 1000);
    if (diff < 60) return "à l'instant";
    return `il y a ${formatDuration(diff)}`;
}
