import { isTileWalkable, type Point, type SceneDefinition } from '../scenes/definitions';

const key = (x: number, y: number) => `${x},${y}`;

export function findPath(scene: SceneDefinition, start: Point, goal: Point): Point[] {
  if (!isTileWalkable(scene, goal.x, goal.y)) return [];
  const queue: Point[] = [{ x: Math.round(start.x), y: Math.round(start.y) }];
  const cameFrom = new Map<string, Point | null>([[key(queue[0].x, queue[0].y), null]]);
  const directions = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === goal.x && current.y === goal.y) {
      const path: Point[] = [];
      let cursor: Point | null = current;
      while (cursor) {
        path.unshift(cursor);
        cursor = cameFrom.get(key(cursor.x, cursor.y)) ?? null;
      }
      return path.slice(1);
    }
    for (const direction of directions) {
      const next = { x: current.x + direction.x, y: current.y + direction.y };
      const nextKey = key(next.x, next.y);
      if (!cameFrom.has(nextKey) && isTileWalkable(scene, next.x, next.y)) {
        cameFrom.set(nextKey, current);
        queue.push(next);
      }
    }
  }
  return [];
}

export function nearestWalkable(scene: SceneDefinition, point: Point): Point {
  const origin = { x: Math.max(1, Math.min(scene.width - 2, Math.round(point.x))), y: Math.max(1, Math.min(scene.height - 2, Math.round(point.y))) };
  if (isTileWalkable(scene, origin.x, origin.y)) return origin;
  for (let radius = 1; radius < 6; radius += 1) {
    for (let y = origin.y - radius; y <= origin.y + radius; y += 1) {
      for (let x = origin.x - radius; x <= origin.x + radius; x += 1) {
        if (isTileWalkable(scene, x, y)) return { x, y };
      }
    }
  }
  return { ...scene.spawn };
}
