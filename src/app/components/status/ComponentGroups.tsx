import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ComponentView, GroupView } from "@/lib/status/aggregate";
import { COMPONENT_STATUS_LABEL } from "@/lib/status/labels";
import { formatRatio } from "@/lib/format";
import { CompactHistoryBars } from "./HistoryBars";
import { StatusIcon } from "./StatusIcon";
import styles from "./status.module.css";

function Component({ c }: { c: ComponentView }) {
    return (
        <Link href={`/composants/${c.id}`} className={`${styles.component} ${styles.componentLink}`}>
            <div className={styles.componentHead}>
                <div className={styles.componentName}>
                    <span>{c.name}</span>
                </div>
                <span className={styles.componentRight}>
                    <span className={`${styles.pill} ${styles[c.status]}`}>
                        <StatusIcon status={c.status} size={16} aria-hidden />
                        {COMPONENT_STATUS_LABEL[c.status]}
                    </span>
                    <ChevronRight size={18} className={styles.chevron} aria-hidden />
                </span>
            </div>
            <CompactHistoryBars days={c.history} label={c.name} />
            <div className={styles.barsLegend}>
                <span className={styles.legendLong}>90 jours</span>
                <span className={styles.legendShort}>30 jours</span>
                <span className={styles.line} />
                <span><strong className={styles.ratio}>{formatRatio(c.uptime[90])}</strong> sur 90 jours</span>
            </div>
        </Link>
    );
}

export function ComponentGroups({ groups }: { groups: GroupView[] }) {
    return groups.map(group => (
        <section key={group.id} className={`card ${styles.group}`} aria-labelledby={`group-${group.id}`}>
            <h2 id={`group-${group.id}`} className={styles.groupHeader}>{group.name}</h2>
            {group.components.map(c => <Component key={c.id} c={c} />)}
        </section>
    ));
}
