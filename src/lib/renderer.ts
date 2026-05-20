import type { GameState, Player, Enemy } from "@/types/game";
import { TILE, MAP_W, MAP_H } from "./dungeon";

const PLAYER_COLORS = [
  { body: "#4fc3f7", dark: "#0288d1", outline: "#01579b" },
  { body: "#a5d6a7", dark: "#388e3c", outline: "#1b5e20" },
];

const ENEMY_COLORS = {
  slime: { body: "#ce93d8", dark: "#7b1fa2" },
  skeleton: { body: "#eeeeee", dark: "#757575" },
  boss: { body: "#ef9a9a", dark: "#c62828" },
};

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  myId: string,
  cw: number,
  ch: number
) {
  const myPlayer = state.players[myId];
  const camX = myPlayer ? myPlayer.x - cw / 2 : (MAP_W * TILE) / 2 - cw / 2;
  const camY = myPlayer ? myPlayer.y - ch / 2 : (MAP_H * TILE) / 2 - ch / 2;

  ctx.clearRect(0, 0, cw, ch);

  // --- Background ---
  ctx.fillStyle = "#1a1a2e";
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(-camX, -camY);

  // --- Map ---
  drawMap(ctx, state.map);

  // --- Particles (below everything) ---
  for (const p of state.particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- Enemies ---
  for (const enemy of state.enemies) {
    drawEnemy(ctx, enemy);
  }

  // --- Players ---
  for (const player of Object.values(state.players)) {
    drawPlayer(ctx, player, player.id === myId);
  }

  ctx.restore();

  // --- HUD ---
  drawHUD(ctx, state, myId, cw, ch);

  // --- Overlay ---
  if (state.status === "countdown") {
    drawCountdown(ctx, state.countdown, cw, ch);
  }
  if (state.status === "won") drawEndScreen(ctx, "MENANG! 🎉", "#a5d6a7", cw, ch);
  if (state.status === "lost") drawEndScreen(ctx, "KALAH...", "#ef9a9a", cw, ch);
  if (state.status === "waiting") drawWaiting(ctx, cw, ch);
}

function drawMap(ctx: CanvasRenderingContext2D, map: number[][]) {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const tile = map[y][x];
      const px = x * TILE;
      const py = y * TILE;

      if (tile === 1) {
        // Wall
        ctx.fillStyle = "#2d2d5e";
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = "#3d3d7e";
        ctx.fillRect(px, py, TILE, 4);
        ctx.fillStyle = "#1a1a3e";
        ctx.fillRect(px + TILE - 4, py + 4, 4, TILE - 4);
        ctx.fillRect(px, py + TILE - 4, TILE - 4, 4);
      } else {
        // Floor
        ctx.fillStyle = "#16213e";
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = "#1a2744";
        ctx.lineWidth = 0.5;
        ctx.strokeRect(px, py, TILE, TILE);
      }
    }
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: Player, isMe: boolean) {
  const { x, y, hp, maxHp, isAttacking, direction, isDead, colorIndex } = player;
  const colors = PLAYER_COLORS[colorIndex] ?? PLAYER_COLORS[0];
  const r = 16;

  ctx.globalAlpha = isDead ? 0.3 : 1;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + r, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = isDead ? "#555" : colors.body;
  ctx.strokeStyle = isMe ? "#fff" : colors.outline;
  ctx.lineWidth = isMe ? 2 : 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Direction indicator
  const angle = direction === "up" ? -Math.PI / 2
    : direction === "down" ? Math.PI / 2
    : direction === "left" ? Math.PI
    : 0;

  if (!isDead) {
    ctx.fillStyle = colors.dark;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Attack slash effect
  if (isAttacking && !isDead) {
    ctx.strokeStyle = "#ffeb3b";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    const slashAngle = angle;
    ctx.arc(x + Math.cos(slashAngle) * 30, y + Math.sin(slashAngle) * 30, 20, slashAngle - 0.8, slashAngle + 0.8);
    ctx.stroke();
    ctx.globalAlpha = isDead ? 0.3 : 1;
  }

  // Name tag
  ctx.fillStyle = isMe ? "#fff" : "#ccc";
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  ctx.fillText(player.name, x, y - r - 8);

  // HP bar
  const bw = 36, bh = 4;
  ctx.fillStyle = "#333";
  ctx.fillRect(x - bw / 2, y - r - 6, bw, bh);
  ctx.fillStyle = hp / maxHp > 0.5 ? "#66bb6a" : hp / maxHp > 0.25 ? "#ffa726" : "#ef5350";
  ctx.fillRect(x - bw / 2, y - r - 6, bw * (hp / maxHp), bh);

  ctx.globalAlpha = 1;
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy) {
  const { x, y, hp, maxHp, type } = enemy;
  const colors = ENEMY_COLORS[type];
  const r = type === "boss" ? 22 : type === "skeleton" ? 14 : 12;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + r, r * 0.7, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === "slime") {
    // Slime blob shape
    ctx.fillStyle = colors.body;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.dark;
    ctx.beginPath();
    ctx.arc(x - 4, y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "skeleton") {
    ctx.fillStyle = colors.body;
    ctx.strokeStyle = colors.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Skull eyes
    ctx.fillStyle = "#333";
    ctx.beginPath();
    ctx.arc(x - 4, y - 2, 3, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Boss — spiky
    ctx.fillStyle = colors.body;
    ctx.strokeStyle = colors.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + (Date.now() / 2000);
      const sr = i % 2 === 0 ? r : r * 0.65;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * sr, y + Math.sin(a) * sr);
      else ctx.lineTo(x + Math.cos(a) * sr, y + Math.sin(a) * sr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Boss eyes
    ctx.fillStyle = "#ffeb3b";
    ctx.beginPath();
    ctx.arc(x - 6, y - 3, 4, 0, Math.PI * 2);
    ctx.arc(x + 6, y - 3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath();
    ctx.arc(x - 6, y - 3, 2, 0, Math.PI * 2);
    ctx.arc(x + 6, y - 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // HP bar
  const bw = r * 2 + 10;
  ctx.fillStyle = "#333";
  ctx.fillRect(x - bw / 2, y - r - 8, bw, 4);
  ctx.fillStyle = "#ef5350";
  ctx.fillRect(x - bw / 2, y - r - 8, bw * (hp / maxHp), 4);
}

function drawHUD(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  myId: string,
  cw: number,
  ch: number
) {
  const players = Object.values(state.players);

  // Wave indicator
  if (state.status === "playing" || state.status === "countdown") {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(cw / 2 - 70, 8, 140, 28);
    ctx.fillStyle = "#ffd54f";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`WAVE ${state.wave} / 3  |  Musuh: ${state.enemies.length}`, cw / 2, 27);
  }

  // Player panels
  players.forEach((p, i) => {
    const panelX = i === 0 ? 10 : cw - 160;
    const panelY = ch - 60;
    const isMe = p.id === myId;

    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, 150, 50, 8);
    ctx.fill();

    const c = PLAYER_COLORS[p.colorIndex] ?? PLAYER_COLORS[0];
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(panelX + 20, panelY + 25, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isMe ? "#fff" : "#ccc";
    ctx.font = `bold 11px monospace`;
    ctx.textAlign = "left";
    ctx.fillText(p.name + (isMe ? " (kamu)" : ""), panelX + 36, panelY + 18);

    // HP bar
    ctx.fillStyle = "#333";
    ctx.fillRect(panelX + 36, panelY + 25, 104, 10);
    const hpRatio = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = hpRatio > 0.5 ? "#66bb6a" : hpRatio > 0.25 ? "#ffa726" : "#ef5350";
    ctx.fillRect(panelX + 36, panelY + 25, 104 * hpRatio, 10);
    ctx.fillStyle = "#fff";
    ctx.font = "9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.max(0, p.hp)} / ${p.maxHp}`, panelX + 88, panelY + 34);

    if (p.isDead) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.roundRect(panelX, panelY, 150, 50, 8);
      ctx.fill();
      ctx.fillStyle = "#ef5350";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("MATI", panelX + 75, panelY + 30);
    }
  });

  // Controls hint
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.font = "10px monospace";
  ctx.textAlign = "center";
  ctx.fillText("WASD/Arrow: gerak  |  Space/Z: serang", cw / 2, ch - 8);
}

function drawCountdown(ctx: CanvasRenderingContext2D, countdown: number, cw: number, ch: number) {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = "#ffd54f";
  ctx.font = "bold 80px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(Math.ceil(countdown).toString(), cw / 2, ch / 2);
  ctx.font = "18px monospace";
  ctx.fillStyle = "#fff";
  ctx.fillText("Game dimulai dalam...", cw / 2, ch / 2 - 60);
  ctx.textBaseline = "alphabetic";
}

function drawEndScreen(ctx: CanvasRenderingContext2D, msg: string, color: string, cw: number, ch: number) {
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = color;
  ctx.font = "bold 52px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(msg, cw / 2, ch / 2 - 20);
  ctx.font = "16px monospace";
  ctx.fillStyle = "#ccc";
  ctx.fillText("Refresh untuk main lagi", cw / 2, ch / 2 + 40);
  ctx.textBaseline = "alphabetic";
}

function drawWaiting(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = "#ffd54f";
  ctx.font = "bold 24px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Menunggu pemain kedua...", cw / 2, ch / 2 - 20);
  ctx.font = "14px monospace";
  ctx.fillStyle = "#aaa";
  ctx.fillText("Bagikan kode room ke temanmu", cw / 2, ch / 2 + 20);
  ctx.textBaseline = "alphabetic";
}
