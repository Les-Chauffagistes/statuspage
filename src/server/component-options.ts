import "server-only";
import { allComponentDefs, componentName } from "@/lib/status/components";
import { getMonitors } from "./monitors";

export interface ComponentOption {
    id: string;
    name: string;
}

/** Composants sélectionnables dans les formulaires admin (noms Uptime Robot si disponibles). */
export async function getComponentOptions(): Promise<ComponentOption[]> {
    const monitors = await getMonitors().catch(() => null);
    const byId = new Map(monitors?.data.map(m => [m.id, m.friendly_name]) ?? []);
    return allComponentDefs().map(def => ({
        id: def.id,
        name: componentName(def, id => byId.get(id)),
    }));
}
