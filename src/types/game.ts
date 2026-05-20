export type Direction = "up" | "down" | "left" | "right";

export interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  direction: Direction;
  isAttacking: boolean;
  attackTimer: number;
  attackCooldown: number;
  damage: number;
  attackRange: number;
  colorIndex: number; // 0 = blue, 1 = green
  isDead: boolean;
}

export interface Enemy {
  id: string;
  type: "slime" | "skeleton" | "boss";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackTimer: number;
  attackCooldown: number;
  aggroRange: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export type GameStatus = "waiting" | "countdown" | "playing" | "won" | "lost";

export interface GameState {
  roomId: string;
  status: GameStatus;
  players: Record<string, Player>;
  enemies: Enemy[];
  map: number[][];
  tick: number;
  countdown: number;
  wave: number;
  particles: Particle[];
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attack: boolean;
}

export interface ServerToClientEvents {
  "game:state": (state: GameState) => void;
  "game:joined": (data: { roomId: string; playerId: string }) => void;
  "game:error": (msg: string) => void;
  "room:players": (count: number) => void;
}

export interface ClientToServerEvents {
  "room:create": (name: string) => void;
  "room:join": (data: { roomId: string; name: string }) => void;
  "player:input": (input: InputState) => void;
}
