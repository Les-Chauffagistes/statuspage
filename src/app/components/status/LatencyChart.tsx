"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LatencySeries } from "@/lib/status/detail";
import { TIME_ZONE } from "@/lib/status/days";
import styles from "./latency.module.css";

const HEIGHT = 170;
const PAD = { top: 12, right: 12, bottom: 24, left: 52 };
/** Au-delà de cet écart entre deux points, la courbe est interrompue (absence de données). */
const GAP_SECONDS = 6 * 3600;

const dayTick = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, weekday: "short", day: "numeric" });
const pointLabel = new Intl.DateTimeFormat("fr-FR", {
    timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
const msFmt = new Intl.NumberFormat("fr-FR");

/** Pas « rond » pour l'axe des ordonnées (1, 2, 5 × 10ⁿ). */
function niceStep(max: number, ticks = 4): number {
    const raw = max / ticks;
    const pow = 10 ** Math.floor(Math.log10(raw));
    return ([1, 2, 5, 10].find(m => m * pow >= raw) ?? 10) * pow;
}

/** Minuits (heure de Paris) compris dans [from, to], pour les graduations de l'axe X. */
function dayTicks(from: number, to: number): number[] {
    const ticks: number[] = [];
    const hourFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" });
    for (let t = Math.ceil(from / 3600) * 3600; t <= to; t += 3600) {
        if (hourFmt.format(t * 1000) === "00") ticks.push(t);
    }
    return ticks;
}

function useWidth<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

export function LatencyChart({ series, title }: { series: LatencySeries; title?: string }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [hover, setHover] = useState<number | null>(null);
    const { points } = series;

    const geometry = useMemo(() => {
        if (points.length < 2 || width === 0) return null;
        const from = points[0].t;
        const to = points.at(-1)!.t;
        const step = niceStep(Math.max(...points.map(p => p.ms)) * 1.1 || 1);
        const yMax = Math.ceil((Math.max(...points.map(p => p.ms)) * 1.1) / step) * step || step;
        const innerW = width - PAD.left - PAD.right;
        const innerH = HEIGHT - PAD.top - PAD.bottom;
        const x = (t: number) => PAD.left + ((t - from) / (to - from || 1)) * innerW;
        const y = (ms: number) => PAD.top + innerH - (ms / yMax) * innerH;

        let d = "";
        points.forEach((p, i) => {
            const gap = i > 0 && p.t - points[i - 1].t > GAP_SECONDS;
            d += `${i === 0 || gap ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.ms).toFixed(1)}`;
        });

        const yTicks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
        // Graduations quotidiennes espacées d'au moins 56 px pour que les dates ne se touchent pas.
        const allDays = dayTicks(from, to);
        const dayWidth = allDays.length > 1 ? x(allDays[1]) - x(allDays[0]) : innerW;
        const every = Math.max(1, Math.ceil(56 / dayWidth));
        const xTicks = allDays.filter((_, i) => i % every === 0);
        return { x, y, d, yTicks, xTicks, innerH };
    }, [points, width]);

    function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
        if (!geometry) return;
        const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
        let best = 0;
        points.forEach((p, i) => {
            if (Math.abs(geometry.x(p.t) - px) < Math.abs(geometry.x(points[best].t) - px)) best = i;
        });
        setHover(best);
    }

    const hovered = hover === null ? null : points[hover];
    const label = title ?? series.name;

    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                <span className={styles.title}>{label}</span>
                {series.average !== null && (
                    <span className={styles.summary}>
                        moy. <strong>{msFmt.format(series.average)} ms</strong> · min {msFmt.format(series.min!)} · max {msFmt.format(series.max!)}
                    </span>
                )}
            </figcaption>

            <div ref={ref} className={styles.plot} style={{ height: HEIGHT }}>
                {points.length < 2 ? (
                    <p className={styles.empty}>Pas assez de mesures sur la période.</p>
                ) : geometry && (
                    <>
                        <svg
                            width={width}
                            height={HEIGHT}
                            role="img"
                            aria-label={`Temps de réponse sur 7 jours : ${label}, moyenne ${series.average} ms, minimum ${series.min} ms, maximum ${series.max} ms`}
                            onPointerMove={onPointerMove}
                            onPointerLeave={() => setHover(null)}
                        >
                            {geometry.yTicks.map(v => (
                                <g key={v}>
                                    <line className={styles.grid} x1={PAD.left} x2={width - PAD.right} y1={geometry.y(v)} y2={geometry.y(v)} />
                                    <text className={styles.axis} x={PAD.left - 8} y={geometry.y(v)} textAnchor="end" dominantBaseline="middle">
                                        {msFmt.format(v)} ms
                                    </text>
                                </g>
                            ))}
                            {geometry.xTicks.map(t => (
                                <text key={t} className={styles.axis} x={geometry.x(t)} y={HEIGHT - 6} textAnchor="middle">
                                    {dayTick.format(t * 1000)}
                                </text>
                            ))}
                            <path className={styles.line} d={geometry.d} />
                            {hovered && (
                                <g>
                                    <line
                                        className={styles.crosshair}
                                        x1={geometry.x(hovered.t)} x2={geometry.x(hovered.t)}
                                        y1={PAD.top} y2={PAD.top + geometry.innerH}
                                    />
                                    <circle className={styles.dot} cx={geometry.x(hovered.t)} cy={geometry.y(hovered.ms)} r={4} />
                                </g>
                            )}
                        </svg>
                        {hovered && (
                            <div
                                className={styles.tooltip}
                                style={geometry.x(hovered.t) > width / 2
                                    ? { right: width - geometry.x(hovered.t) + 10, top: PAD.top }
                                    : { left: geometry.x(hovered.t) + 10, top: PAD.top }}
                            >
                                <strong>{msFmt.format(hovered.ms)} ms</strong>
                                <span>{pointLabel.format(hovered.t * 1000)}</span>
                            </div>
                        )}
                    </>
                )}
            </div>

        </figure>
    );
}
