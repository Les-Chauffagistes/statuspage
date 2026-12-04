import type { OverallStatus } from "@/lib/status/aggregate";
import { OVERALL_STATUS_LABEL } from "@/lib/status/labels";
import { StatusIcon } from "./StatusIcon";
import styles from "./status.module.css";

export function OverallBanner({ status, subtitle }: { status: OverallStatus; subtitle: string }) {
    return (
        <section className={`${styles.banner} ${styles[status]}`} aria-live="polite">
            <StatusIcon status={status} size={36} className={styles.bannerIcon} aria-hidden />
            <div>
                <h1>{OVERALL_STATUS_LABEL[status]}</h1>
                <p className="muted small">{subtitle}</p>
            </div>
        </section>
    );
}
