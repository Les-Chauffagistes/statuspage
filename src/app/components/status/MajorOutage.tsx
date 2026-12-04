"use client";

import { ArrowDown, MessagesSquare, Siren } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import styles from "./major-outage.module.css";

interface Props {
    componentNames: string[];
    /** Début de la panne (secondes unix), si connu */
    since?: number;
    /** Dernier message publié par l'équipe sur un incident ouvert */
    latestUpdate?: string;
}

/** Durée écoulée, mise à jour chaque seconde côté navigateur. */
function useElapsed(since?: number) {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        if (since === undefined) return;
        const tick = () => setNow(Date.now() / 1000);
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [since]);
    return since !== undefined && now !== null ? Math.max(0, now - since) : null;
}

/** Couche de grain animée (bruit), régénérée à basse fréquence. */
function Grain() {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const draw = () => {
            const w = (canvas.width = Math.ceil(canvas.offsetWidth / 2));
            const h = (canvas.height = Math.ceil(canvas.offsetHeight / 2));
            const img = ctx.createImageData(w, h);
            for (let i = 0; i < img.data.length; i += 4) {
                const v = Math.random() * 255;
                img.data[i] = v;
                img.data[i + 1] = v * 0.4;
                img.data[i + 2] = v * 0.3;
                img.data[i + 3] = 26;
            }
            ctx.putImageData(img, 0, 0);
        };
        draw();
        if (reduced) return;
        const id = setInterval(draw, 120);
        return () => clearInterval(id);
    }, []);
    return <canvas ref={ref} className={styles.grain} aria-hidden />;
}

export function MajorOutage({ componentNames, since, latestUpdate }: Props) {
    const elapsed = useElapsed(since);
    const names = componentNames.join(", ");
    const ticker = `PANNE MAJEURE — ${names.toUpperCase()} HORS LIGNE`;

    return (
        <section className={styles.outage} role="alert" aria-labelledby="major-outage-title">
            <div className={styles.blobs} aria-hidden>
                <span /><span /><span />
            </div>
            <div className={styles.beacon} aria-hidden />
            <Grain />
            <div className={styles.scanlines} aria-hidden />

            <div className={styles.ticker} aria-hidden>
                <div className={styles.tickerTrack}>
                    {Array.from({ length: 8 }, (_, i) => <span key={i}>⚠ {ticker}</span>)}
                </div>
            </div>

            <div className={styles.content}>
                <div className={styles.siren}>
                    <Siren size={56} strokeWidth={1.6} />
                </div>
                <p className={styles.kicker}>Alerte générale</p>
                <h1 id="major-outage-title" className={styles.title} data-text="Panne majeure">
                    Panne majeure
                </h1>
                <p className={styles.lead}>
                    <strong>{names}</strong> ne répond plus. Les mineurs ne peuvent plus se connecter à la pool
                    tant que le service n&apos;est pas rétabli.
                </p>

                {elapsed !== null && (
                    <div className={styles.counter}>
                        <span>Hors ligne depuis</span>
                        <strong>{formatDuration(elapsed)}</strong>
                    </div>
                )}

                {latestUpdate && (
                    <blockquote className={styles.update}>
                        <span>Dernière information de l&apos;équipe</span>
                        <p>{latestUpdate}</p>
                    </blockquote>
                )}

                <div className={styles.actions}>
                    <a className={styles.discord} href="https://discord.gg/7fvxDPjRgj" target="_blank" rel="noopener noreferrer">
                        <MessagesSquare size={18} /> Suivre sur Discord
                    </a>
                    <a className={styles.scroll} href="#services">
                        Détail des services <ArrowDown size={16} />
                    </a>
                </div>
            </div>
        </section>
    );
}
