import type { DeskId } from "./model";
export type Point = { x: number; y: number };
export const ROOM = {
  width: 12,
  depth: 9,
  originX: 510,
  originY: 140,
  tileX: 48,
  tileY: 24,
};
export const officeRoles: ReadonlyArray<{
  id: DeskId;
  name: string;
  color: string;
  position: Point;
}> = [
  {
    id: "prospects",
    name: "Scout",
    color: "#ce865e",
    position: { x: 2.8, y: 2.8 },
  },
  {
    id: "research",
    name: "Research",
    color: "#71a58d",
    position: { x: 5.7, y: 2.8 },
  },
  {
    id: "review",
    name: "Review",
    color: "#a393c7",
    position: { x: 8.6, y: 2.8 },
  },
  {
    id: "runner",
    name: "Runner",
    color: "#83a8c7",
    position: { x: 2.8, y: 5.8 },
  },
  {
    id: "replies",
    name: "Replies",
    color: "#c6a260",
    position: { x: 5.7, y: 5.8 },
  },
  {
    id: "sales",
    name: "Sales",
    color: "#b9809f",
    position: { x: 8.6, y: 5.8 },
  },
];
export function project(point: Point, z = 0): Point {
  return {
    x: ROOM.originX + (point.x - point.y) * ROOM.tileX,
    y: ROOM.originY + (point.x + point.y) * ROOM.tileY - z,
  };
}
export function unproject(point: Point): Point {
  const a = (point.x - ROOM.originX) / ROOM.tileX,
    b = (point.y - ROOM.originY) / ROOM.tileY;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
const obstacles = [
  ...officeRoles.map((r) => ({
    x: r.position.x - 1.1,
    y: r.position.y - 0.7,
    width: 2.3,
    depth: 2.1,
  })),
  { x: 9.2, y: 0.8, width: 2, depth: 1.8 },
  { x: 0.6, y: 6.9, width: 2.3, depth: 1.3 },
  { x: 0.3, y: 0.3, width: 1, depth: 1 },
];
export function canWalk(point: Point) {
  return (
    point.x >= 0.5 &&
    point.y >= 0.5 &&
    point.x <= ROOM.width - 0.5 &&
    point.y <= ROOM.depth - 0.5 &&
    !obstacles.some(
      (o) =>
        point.x >= o.x &&
        point.x <= o.x + o.width &&
        point.y >= o.y &&
        point.y <= o.y + o.depth,
    )
  );
}
// Half-tile, four-neighbour routing keeps the visitor off desks and outside walls.
// This controls only scene navigation; it never schedules agent or business work.
export function walkingPath(start: Point, destination: Point): Point[] {
  const snap = (p: Point) => ({
    x: Math.round(p.x * 2) / 2,
    y: Math.round(p.y * 2) / 2,
  });
  const first = snap(start),
    last = snap(destination);
  if (!canWalk(first) || !canWalk(last)) return [];
  const key = (p: Point) => `${p.x},${p.y}`;
  const queue = [first];
  const previous = new Map<string, Point | null>([[key(first), null]]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (key(p) === key(last)) {
      const route: Point[] = [];
      let current: Point | null = p;
      while (current) {
        route.unshift(current);
        current = previous.get(key(current)) ?? null;
      }
      return route;
    }
    for (const [dx, dy] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const next = { x: p.x + dx, y: p.y + dy };
      if (canWalk(next) && !previous.has(key(next))) {
        previous.set(key(next), p);
        queue.push(next);
      }
    }
  }
  return [];
}
