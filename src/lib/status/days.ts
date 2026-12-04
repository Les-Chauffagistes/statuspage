export const TIME_ZONE = "Europe/Paris";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
});

function zonedParts(ms: number) {
    const p = Object.fromEntries(partsFormatter.formatToParts(ms).map(x => [x.type, x.value]));
    return {
        year: Number(p.year), month: Number(p.month), day: Number(p.day),
        hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second),
    };
}

/** Décalage (ms) du fuseau par rapport à UTC à l'instant donné. */
function offsetAt(ms: number): number {
    const p = zonedParts(ms);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return asUtc - Math.floor(ms / 1000) * 1000;
}

/** Instant (ms) de minuit, heure de Paris, pour la date civile donnée. */
function zonedMidnight(year: number, month: number, day: number): number {
    const guess = Date.UTC(year, month - 1, day);
    // Deux passes pour tomber juste lors des changements d'heure.
    const first = guess - offsetAt(guess);
    return guess - offsetAt(first);
}

export interface Day {
    /** Date civile à Paris, format AAAA-MM-JJ */
    key: string;
    /** Début et fin du jour, secondes unix */
    start: number;
    end: number;
}

/** Les `count` derniers jours civils (heure de Paris), du plus ancien au plus récent, aujourd'hui inclus. */
export function lastDays(count: number, nowSec: number): Day[] {
    const today = zonedParts(nowSec * 1000);
    const days: Day[] = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(today.year, today.month - 1, today.day - i));
        const [y, m, dd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
        const next = new Date(Date.UTC(y, m - 1, dd + 1));
        days.push({
            key: `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
            start: zonedMidnight(y, m, dd) / 1000,
            end: zonedMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()) / 1000,
        });
    }
    return days;
}
