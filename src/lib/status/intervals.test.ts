import { describe, expect, it } from "vitest";
import { clip, intersect, intersectAll, normalize, subtract, totalDuration, union } from "./intervals";

describe("intervals", () => {
    it("normalise en fusionnant les chevauchements et contacts", () => {
        expect(normalize([[5, 8], [0, 2], [2, 4], [7, 10], [12, 12]])).toEqual([[0, 4], [5, 10]]);
    });

    it("calcule l'intersection", () => {
        expect(intersect([[0, 10], [20, 30]], [[5, 25]])).toEqual([[5, 10], [20, 25]]);
        expect(intersect([[0, 5]], [[5, 10]])).toEqual([]);
    });

    it("intersecte N listes", () => {
        expect(intersectAll([[[0, 10]], [[2, 8]], [[4, 20]]])).toEqual([[4, 8]]);
        expect(intersectAll([])).toEqual([]);
    });

    it("calcule l'union et la différence", () => {
        expect(union([[0, 2]], [[1, 5]], [[10, 11]])).toEqual([[0, 5], [10, 11]]);
        expect(subtract([[0, 10]], [[2, 3], [5, 7]])).toEqual([[0, 2], [3, 5], [7, 10]]);
        expect(subtract([[0, 10]], [[0, 10]])).toEqual([]);
    });

    it("découpe et mesure", () => {
        expect(clip([[0, 10], [15, 30]], 5, 20)).toEqual([[5, 10], [15, 20]]);
        expect(totalDuration([[0, 10], [5, 15]])).toBe(15);
    });
});
