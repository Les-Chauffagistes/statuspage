import { describe, expect, it } from "vitest";
import { allOf, anyOf, downIntervals, isDown, monitor, monitorIds } from "./health";
import type { Interval } from "./intervals";

describe("expressions de santé", () => {
    const pool = allOf(anyOf(monitor(1), monitor(2)), anyOf(monitor(3), monitor(4)));
    const down = (...ids: number[]) => (id: number) => ids.includes(id);

    it("liste les moniteurs sans doublon", () => {
        expect(monitorIds(allOf(monitor(1), anyOf(monitor(2), monitor(1))))).toEqual([1, 2]);
    });

    it("allOf : en panne dès qu'un élément l'est", () => {
        const auth = allOf(monitor(1), monitor(2));
        expect(isDown(auth, down())).toBe(false);
        expect(isDown(auth, down(2))).toBe(true);
    });

    it("anyOf : en panne seulement si tous les éléments le sont", () => {
        const redundant = anyOf(monitor(1), monitor(2));
        expect(isDown(redundant, down(1))).toBe(false);
        expect(isDown(redundant, down(1, 2))).toBe(true);
        expect(isDown(anyOf(), down())).toBe(false);
    });

    it("imbrication : pool redondé sur deux rôles", () => {
        expect(isDown(pool, down(1, 3))).toBe(false); // ckpool-A + node-A : l'instance B tient
        expect(isDown(pool, down(1, 4))).toBe(false); // ckpool-A + node-B : chaque rôle a un survivant
        expect(isDown(pool, down(1, 2))).toBe(true); // les deux ckpool
        expect(isDown(pool, down(3, 4))).toBe(true); // les deux nœuds
    });

    it("downIntervals : union pour allOf, intersection pour anyOf", () => {
        const intervals: Record<number, Interval[]> = {
            1: [[0, 10]],
            2: [[5, 20]],
            3: [[30, 40]],
            4: [[35, 50]],
        };
        const of = (id: number) => intervals[id] ?? [];
        expect(downIntervals(allOf(monitor(1), monitor(2)), of)).toEqual([[0, 20]]);
        expect(downIntervals(anyOf(monitor(1), monitor(2)), of)).toEqual([[5, 10]]);
        expect(downIntervals(pool, of)).toEqual([[5, 10], [35, 40]]);
    });
});
