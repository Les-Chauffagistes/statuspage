/** Intervalle semi-ouvert [start, end[ en secondes unix */
export type Interval = readonly [start: number, end: number];

/** Trie et fusionne les intervalles qui se chevauchent ou se touchent. */
export function normalize(intervals: readonly Interval[]): Interval[] {
    const sorted = intervals.filter(([s, e]) => e > s).toSorted((a, b) => a[0] - b[0]);
    const out: [number, number][] = [];
    for (const [s, e] of sorted) {
        const last = out.at(-1);
        if (last && s <= last[1]) last[1] = Math.max(last[1], e);
        else out.push([s, e]);
    }
    return out;
}

export function union(...lists: readonly (readonly Interval[])[]): Interval[] {
    return normalize(lists.flat());
}

/** Intersection de deux listes d'intervalles. */
export function intersect(a: readonly Interval[], b: readonly Interval[]): Interval[] {
    const x = normalize(a);
    const y = normalize(b);
    const out: Interval[] = [];
    let i = 0;
    let j = 0;
    while (i < x.length && j < y.length) {
        const s = Math.max(x[i][0], y[j][0]);
        const e = Math.min(x[i][1], y[j][1]);
        if (e > s) out.push([s, e]);
        if (x[i][1] < y[j][1]) i++;
        else j++;
    }
    return out;
}

/** Intersection de N listes (vide si aucune liste). */
export function intersectAll(lists: readonly (readonly Interval[])[]): Interval[] {
    if (lists.length === 0) return [];
    return lists.slice(1).reduce<Interval[]>((acc, l) => intersect(acc, l), normalize(lists[0]));
}

/** a \ b */
export function subtract(a: readonly Interval[], b: readonly Interval[]): Interval[] {
    const y = normalize(b);
    const out: Interval[] = [];
    for (const [s0, e] of normalize(a)) {
        let s = s0;
        for (const [bs, be] of y) {
            if (be <= s || bs >= e) continue;
            if (bs > s) out.push([s, bs]);
            s = Math.max(s, be);
            if (s >= e) break;
        }
        if (s < e) out.push([s, e]);
    }
    return out;
}

/** Restreint les intervalles à [start, end[. */
export function clip(intervals: readonly Interval[], start: number, end: number): Interval[] {
    return intersect(intervals, [[start, end]]);
}

export function totalDuration(intervals: readonly Interval[]): number {
    return normalize(intervals).reduce((sum, [s, e]) => sum + (e - s), 0);
}
