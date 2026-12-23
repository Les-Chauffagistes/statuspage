import { describe, expect, it } from "vitest";
import { parseAdminIds, safeNextPath } from "./admin";

describe("parseAdminIds", () => {
    it("parse la liste et ignore les valeurs invalides", () => {
        expect([...parseAdminIds(" 1, 42 ,abc,,7x, 3")]).toEqual([1, 42, 3]);
        expect(parseAdminIds(undefined).size).toBe(0);
    });
});

describe("safeNextPath", () => {
    it("n'autorise que des chemins internes", () => {
        expect(safeNextPath("/admin/incidents/1?x=1")).toBe("/admin/incidents/1?x=1");
        expect(safeNextPath("https://evil.test")).toBe("/admin");
        expect(safeNextPath("//evil.test")).toBe("/admin");
        expect(safeNextPath("/\\evil.test")).toBe("/admin");
        expect(safeNextPath(null)).toBe("/admin");
    });
});
