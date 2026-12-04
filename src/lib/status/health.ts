import { intersectAll, union, type Interval } from "./intervals";

/**
 * Expression de santé d'un composant : décrit comment ses moniteurs
 * Uptime Robot se combinent pour l'utilisateur final.
 *
 * - `monitor(id)`   : un moniteur.
 * - `allOf(a, b…)`  : en série, tout est nécessaire. En panne dès qu'un
 *                     élément est en panne (ex. front + API d'un service).
 * - `anyOf(a, b…)`  : redondance, un seul suffit. En panne seulement si tous
 *                     les éléments sont en panne en même temps (ex. deux
 *                     instances d'un même rôle).
 *
 * Les combinateurs s'imbriquent :
 *   allOf(anyOf(monitor(POOL_A), monitor(POOL_B)), anyOf(monitor(NODE_A), monitor(NODE_B)))
 */
export type HealthExpr =
    | { readonly op: "monitor"; readonly id: number }
    | { readonly op: "all"; readonly of: readonly HealthExpr[] }
    | { readonly op: "any"; readonly of: readonly HealthExpr[] };

export const monitor = (id: number): HealthExpr => ({ op: "monitor", id });
export const allOf = (...of: HealthExpr[]): HealthExpr => ({ op: "all", of });
export const anyOf = (...of: HealthExpr[]): HealthExpr => ({ op: "any", of });

/** Ids des moniteurs référencés par l'expression (sans doublon, dans l'ordre). */
export function monitorIds(expr: HealthExpr): number[] {
    if (expr.op === "monitor") return [expr.id];
    return [...new Set(expr.of.flatMap(monitorIds))];
}

/** Vrai si l'expression se réduit à un seul moniteur. */
export function isSingleMonitor(expr: HealthExpr): expr is Extract<HealthExpr, { op: "monitor" }> {
    return expr.op === "monitor";
}

/** L'expression est-elle en panne, sachant quels moniteurs le sont ? */
export function isDown(expr: HealthExpr, monitorDown: (id: number) => boolean): boolean {
    switch (expr.op) {
        case "monitor": return monitorDown(expr.id);
        case "all": return expr.of.some(e => isDown(e, monitorDown));
        case "any": return expr.of.length > 0 && expr.of.every(e => isDown(e, monitorDown));
    }
}

/** Périodes de panne de l'expression, à partir des périodes de panne de chaque moniteur. */
export function downIntervals(expr: HealthExpr, monitorDown: (id: number) => readonly Interval[]): Interval[] {
    switch (expr.op) {
        case "monitor": return union(monitorDown(expr.id));
        case "all": return union(...expr.of.map(e => downIntervals(e, monitorDown)));
        case "any": return intersectAll(expr.of.map(e => downIntervals(e, monitorDown)));
    }
}
