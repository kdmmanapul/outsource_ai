import { describe, it, expect } from "vitest";
import {
  project,
  unproject,
  canWalk,
  walkingPath,
  officeRoles,
} from "./office-map";
describe("virtual office navigation", () => {
  it("inverts the isometric projection for floor navigation", () => {
    for (const p of [
      { x: 0.5, y: 0.5 },
      { x: 10.5, y: 8 },
      { x: 5.5, y: 4.5 },
    ]) {
      const actual = unproject(project(p));
      expect(actual.x).toBeCloseTo(p.x);
      expect(actual.y).toBeCloseTo(p.y);
    }
  });
  it("routes the visitor through open tiles without crossing furniture", () => {
    const route = walkingPath({ x: 10.5, y: 8 }, { x: 7, y: 4.5 });
    expect(route.length).toBeGreaterThan(1);
    expect(route.every(canWalk)).toBe(true);
    expect(route.at(-1)).toEqual({ x: 7, y: 4.5 });
    for (let i = 1; i < route.length; i++)
      expect(
        Math.abs(route[i].x - route[i - 1].x) +
          Math.abs(route[i].y - route[i - 1].y),
      ).toBe(0.5);
  });
  it("rejects destinations outside the room and on desks", () => {
    expect(walkingPath({ x: 10.5, y: 8 }, { x: 15, y: 3 })).toEqual([]);
    expect(walkingPath({ x: 10.5, y: 8 }, officeRoles[0].position)).toEqual([]);
  });
});
