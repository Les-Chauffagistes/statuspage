"use client";

import { useState } from "react";
import type { DayBar } from "@/lib/status/aggregate";
import { DAY_STATUS_LABEL } from "@/lib/status/labels";
import { formatDayKey, formatDuration } from "@/lib/format";
import styles from "./status.module.css";

function describe(day: DayBar): string {
    const parts: string[] = [];
    if (day.downSeconds > 0) parts.push(`panne ${formatDuration(day.downSeconds)}`);
    if (day.degradedSeconds > 0) parts.push(`dégradé ${formatDuration(day.degradedSeconds)}`);
    return parts.length ? parts.join(" · ") : DAY_STATUS_LABEL[day.status];
}

/** Version statique et compacte (liste de l'accueil, à l'intérieur d'un lien). */
export function CompactHistoryBars({ days, label }: { days: DayBar[]; label: string }) {
    const incidents = days.filter(d => d.status === "down" || d.status === "degraded").length;
    return (
        <div
            className={`${styles.bars} ${styles.compact}`}
            role="img"
            aria-label={`${label} : ${incidents === 0 ? "aucune panne" : `${incidents} jour(s) avec panne`} sur ${days.length} jours`}
        >
            {days.map(day => <span key={day.key} className={`${styles.bar} ${styles[day.status]}`} />)}
        </div>
    );
}

/** Version interactive : survol, focus ou clic sur une barre pour le détail du jour. */
export function HistoryBars({ days, label }: { days: DayBar[]; label: string }) {
    const [active, setActive] = useState<number | null>(null);
    const selected = active === null ? null : days[active];

    return (
        <div>
            <div
                className={styles.bars}
                role="list"
                aria-label={`Historique sur ${days.length} jours : ${label}`}
                onMouseLeave={() => setActive(null)}
            >
                {days.map((day, i) => (
                    <button
                        type="button"
                        role="listitem"
                        key={day.key}
                        className={`${styles.bar} ${styles[day.status]} ${active === i ? styles.active : ""}`}
                        aria-label={`${formatDayKey(day.key)} : ${describe(day)}`}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        onClick={() => setActive(i)}
                    />
                ))}
            </div>
            {selected ? (
                <div className={styles.tooltip} style={{ marginTop: 8 }}>
                    <strong>{formatDayKey(selected.key)}</strong>
                    <span>{describe(selected)}</span>
                </div>
            ) : (
                <div className={styles.barsLegend} style={{ marginTop: 8 }}>
                    <span className={styles.legendLong}>Il y a {days.length} jours</span>
                    <span className={styles.legendShort}>Il y a 30 jours</span>
                    <span className={styles.line} />
                    <span>Aujourd&apos;hui</span>
                </div>
            )}
        </div>
    );
}
