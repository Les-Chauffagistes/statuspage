import { CircleAlert, CircleCheck, CircleHelp, CircleX, TriangleAlert, Wrench, type LucideProps } from "lucide-react";
import type { ComponentStatus, OverallStatus } from "@/lib/status/aggregate";

export function StatusIcon({ status, ...props }: { status: ComponentStatus | OverallStatus } & LucideProps) {
    switch (status) {
        case "operational": return <CircleCheck {...props} />;
        case "degraded": return <TriangleAlert {...props} />;
        case "maintenance": return <Wrench {...props} />;
        case "partial_outage": return <CircleAlert {...props} />;
        case "down":
        case "major_outage": return <CircleX {...props} />;
        default: return <CircleHelp {...props} />;
    }
}
