import type { GameState, Player, Enemy, InputState, Particle } from "@/types/game";
import { generateDungeon, isWall, floorTiles, TILE, MAP_W, MAP_H } from "./dungeon";

let enemyIdCounter = 0;

function spawnEnemies(map: number[][], wave: number): Enemy[] {
  const floors = floorTiles(map);
  // Avoid spawn near top-left (player spawn area)
  const safe = floors.filter((t) => t.x > 8 || t.y > 8);

  const count = 4 + wave * 2;
  const enemies: Enemy[] = [];

  for (let i = 0; i < count; i++) {
    const tile = safe[Math.floor(Math.random() * safe.length)];
    const isBoss = wave >= 3 && i === 0;
    const isSkel = i % 3 === 0;

    enemies.push({
      id: `e${++enemyIdCounter}`,
      type: isBoss ? "boss" : isSkel ? "skeleton" : "slime",
      x: tile.x * TILE + TILE / 2,
      y: tile.y * TILE + TILE / 2,
      hp: isBoss ? 300 : isSkel ? 60 : 40,
      maxHp: isBoss ? 300 : isSkel ? 60 : 40,
      speed: isBoss ? 0.8 : isSkel ? 1.4 : 1.0,
      damage: isBoss ? 20 : isSkel ? 12 : 8,
      attackRange: isBoss ? 50 : 35,
      attackTimer: 0,
      attackCooldown: isBoss ? 80 : 60,
      aggroRange: isBoss ? 400 : 220,
    });
  }

  return enemies;
}

export function createRoom(roomId: string): GameState {
  const map = generateDungeon();
  return {
    roomId,
    status: "waiting",
    players: {},
    enemies: [],
    map,
    tick: 0,
    countdown: 3,
    wave: 1,
    particles: [],
  };
}

export function addPlayer(state: GameState, socketId: string, name: string): GameState {
  const index = Object.keys(state.players).length;
  const spawnX = index === 0 ? 3 * TILE + TILE / 2 : 5 * TILE + TILE / 2;
  const spawnY = 3 * TILE + TILE / 2;

  const player: Player = {
    id: socketId,
    name: name.slice(0, 12) || `Player${index + 1}`,
    x: spawnX,
    y: spawnY,
    hp: 100,
    maxHp: 100,
    speed: 8.0,
    direction: "down",
    isAttacking: false,
    attackTimer: 0,
    attackCooldown: 25,
    damage: 30,
    attackRange: 55,
    colorIndex: index,
    isDead: false,
  };

  return { ...state, players: { ...state.players, [socketId]: player } };
}

export function removePlayer(state: GameState, socketId: string): GameState {
  const players = { ...state.players };
  delete players[socketId];
  return { ...state, players };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
}

function spawnParticles(state: GameState, x: number, y: number, color: string, count = 6): Particle[] {
  const particles = [...state.particles];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1.5 + Math.random() * 2;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 20 + Math.random() * 15,
      maxLife: 35,
      color,
      size: 3 + Math.random() * 3,
    });
  }
  return particles;
}

export function tick(
  state: GameState,
  inputs: Record<string, InputState>
): GameState {
  if (state.status === "won" || state.status === "lost") return state;

  let { players, enemies, map, particles } = state;
  let { countdown, wave, status } = state;

  // --- Countdown ---
  if (status === "countdown") {
    countdown -= 1 / 20; // 20 ticks/sec
    if (countdown <= 0) {
      status = "playing";
      enemies = spawnEnemies(map, wave);
    }
    return { ...state, status, countdown, enemies };
  }

  if (status === "waiting") return state;

  // --- Update particles ---
  particles = particles
    .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vx: p.vx * 0.88, vy: p.vy * 0.88, life: p.life - 1 }))
    .filter((p) => p.life > 0);

  // --- Update players ---
  const updatedPlayers: Record<string, Player> = {};
  for (const [id, player] of Object.entries(players)) {
    if (player.isDead) {
      updatedPlayers[id] = player;
      continue;
    }

    const input = inputs[id] || { up: false, down: false, left: false, right: false, attack: false };
    let { x, y, direction, attackTimer, isAttacking } = player;

    // Movement
    let dx = 0, dy = 0;
    if (input.up) { dy -= player.speed; direction = "up"; }
    if (input.down) { dy += player.speed; direction = "down"; }
    if (input.left) { dx -= player.speed; direction = "left"; }
    if (input.right) { dx += player.speed; direction = "right"; }

    // Diagonal normalization
    if (dx !== 0 && dy !== 0) {
      dx *= 0.707;
      dy *= 0.707;
    }

    const nx = x + dx;
    const ny = y + dy;
    if (!isWall(map, nx, y)) x = nx;
    if (!isWall(map, x, ny)) y = ny;

    // Attack
    attackTimer = Math.max(0, attackTimer - 1);
    if (input.attack && attackTimer === 0) {
      isAttacking = true;
      attackTimer = player.attackCooldown;

      // Check hit on enemies
      enemies = enemies.map((e) => {
        const attackX = x + (direction === "left" ? -player.attackRange : direction === "right" ? player.attackRange : 0);
        const attackY = y + (direction === "up" ? -player.attackRange : direction === "down" ? player.attackRange : 0);
        if (dist(e.x, e.y, attackX, attackY) < player.attackRange + 20) {
          const newHp = e.hp - player.damage;
          if (newHp <= 0) {
            particles = spawnParticles({ ...state, particles }, e.x, e.y, "#ff6b6b", 10);
          }
          return { ...e, hp: newHp };
        }
        return e;
      }).filter((e) => e.hp > 0);
    } else {
      isAttacking = attackTimer > player.attackCooldown - 8;
    }

    updatedPlayers[id] = { ...player, x, y, direction, attackTimer, isAttacking };
  }

  // --- Update enemies AI ---
  const livingPlayers = Object.values(updatedPlayers).filter((p) => !p.isDead);
  const updatedEnemies: Enemy[] = enemies.map((enemy) => {
    if (livingPlayers.length === 0) return enemy;

    // Find nearest player
    let nearest = livingPlayers[0];
    let nearestDist = dist(enemy.x, enemy.y, nearest.x, nearest.y);
    for (const p of livingPlayers) {
      const d = dist(enemy.x, enemy.y, p.x, p.y);
      if (d < nearestDist) { nearest = p; nearestDist = d; }
    }

    let { x, y, attackTimer } = enemy;
    attackTimer = Math.max(0, attackTimer - 1);

    if (nearestDist < enemy.aggroRange) {
      // Move toward nearest player
      const angle = Math.atan2(nearest.y - y, nearest.x - x);
      const nx = x + Math.cos(angle) * enemy.speed;
      const ny = y + Math.sin(angle) * enemy.speed;
      if (!isWall(map, nx, y)) x = nx;
      if (!isWall(map, x, ny)) y = ny;

      // Attack if in range
      if (nearestDist < enemy.attackRange && attackTimer === 0) {
        attackTimer = enemy.attackCooldown;
        // Deal damage to nearest player
        const target = updatedPlayers[nearest.id];
        if (target && !target.isDead) {
          const newHp = target.hp - enemy.damage;
          updatedPlayers[nearest.id] = {
            ...target,
            hp: newHp,
            isDead: newHp <= 0,
          };
          particles = spawnParticles({ ...state, particles }, target.x, target.y,
            target.colorIndex === 0 ? "#4fc3f7" : "#a5d6a7", 5);
        }
      }
    }

    return { ...enemy, x, y, attackTimer };
  });

  // --- Win / Lose check ---
  const allDead = Object.values(updatedPlayers).every((p) => p.isDead);
  if (allDead && Object.keys(updatedPlayers).length > 0) {
    return { ...state, players: updatedPlayers, enemies: updatedEnemies, status: "lost", particles };
  }

  if (updatedEnemies.length === 0 && status === "playing") {
    if (wave >= 3) {
      return { ...state, players: updatedPlayers, enemies: [], status: "won", particles };
    }
    // Next wave
    const nextWave = wave + 1;
    return {
      ...state,
      players: updatedPlayers,
      enemies: spawnEnemies(map, nextWave),
      wave: nextWave,
      particles,
      tick: state.tick + 1,
    };
  }

  return {
    ...state,
    status,
    players: updatedPlayers,
    enemies: updatedEnemies,
    wave,
    countdown,
    particles,
    tick: state.tick + 1,
  };
}
