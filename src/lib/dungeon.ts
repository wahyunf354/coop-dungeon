// 0 = floor, 1 = wall
export const TILE = 48;
export const MAP_W = 25;
export const MAP_H = 19;

export function generateDungeon(): number[][] {
  const map: number[][] = Array.from({ length: MAP_H }, () =>
    Array(MAP_W).fill(1)
  );

  // Carve rooms
  const rooms = [
    { x: 2, y: 2, w: 8, h: 6 },
    { x: 12, y: 2, w: 11, h: 6 },
    { x: 2, y: 10, w: 10, h: 7 },
    { x: 14, y: 10, w: 9, h: 7 },
    { x: 10, y: 7, w: 5, h: 5 },
  ];

  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        map[y][x] = 0;
      }
    }
  }

  // Carve corridors
  const corridors = [
    { x: 9, y: 4, w: 3, h: 2 },   // room 1 → room 2
    { x: 6, y: 8, w: 2, h: 2 },   // room 1 → corridor
    { x: 6, y: 8, w: 5, h: 2 },   // → center
    { x: 16, y: 8, w: 2, h: 2 },  // room 2 → center
    { x: 10, y: 12, w: 4, h: 2 }, // center → room 4
    { x: 6, y: 16, w: 8, h: 2 },  // room 3 → room 4 bottom
  ];

  for (const c of corridors) {
    for (let y = c.y; y < c.y + c.h; y++) {
      for (let x = c.x; x < c.x + c.w; x++) {
        if (y >= 0 && y < MAP_H && x >= 0 && x < MAP_W) {
          map[y][x] = 0;
        }
      }
    }
  }

  return map;
}

export function isWall(map: number[][], px: number, py: number, radius = 14): boolean {
  const checks = [
    { dx: -radius, dy: -radius },
    { dx: radius, dy: -radius },
    { dx: -radius, dy: radius },
    { dx: radius, dy: radius },
  ];
  for (const { dx, dy } of checks) {
    const tx = Math.floor((px + dx) / TILE);
    const ty = Math.floor((py + dy) / TILE);
    if (ty < 0 || ty >= MAP_H || tx < 0 || tx >= MAP_W) return true;
    if (map[ty][tx] === 1) return true;
  }
  return false;
}

export function floorTiles(map: number[][]): { x: number; y: number }[] {
  const tiles: { x: number; y: number }[] = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (map[y][x] === 0) tiles.push({ x, y });
    }
  }
  return tiles;
}
