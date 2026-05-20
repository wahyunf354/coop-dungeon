import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server } from "socket.io";
import type { ServerToClientEvents, ClientToServerEvents, InputState, GameState } from "./src/types/game";
import { createRoom, addPlayer, removePlayer, tick } from "./src/lib/gameLogic";

const dev = process.env.NODE_ENV !== "production";
const dir = import.meta.dir ?? process.cwd();
const app = next({ dev, dir });
const handle = app.getRequestHandler();

const PORT = parseInt(process.env.PORT || "3000", 10);

// Game state
const rooms = new Map<string, GameState>();
const roomInputs = new Map<string, Record<string, InputState>>();
const socketRoom = new Map<string, string>();
const roomLoops = new Map<string, ReturnType<typeof setInterval>>();

function generateRoomId(): string {
  return Math.random().toString(36).slice(2, 7).toUpperCase();
}

function startGameLoop(io: Server<ClientToServerEvents, ServerToClientEvents>, roomId: string) {
  if (roomLoops.has(roomId)) return;

  const loop = setInterval(() => {
    const state = rooms.get(roomId);
    const inputs = roomInputs.get(roomId) ?? {};
    if (!state) { clearInterval(loop); roomLoops.delete(roomId); return; }

    const next = tick(state, inputs);
    rooms.set(roomId, next);
    io.to(roomId).emit("game:state", next);

    if (next.status === "won" || next.status === "lost") {
      clearInterval(loop);
      roomLoops.delete(roomId);
    }
  }, 1000 / 20); // 20 ticks/sec

  roomLoops.set(roomId, loop);
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: "*" },
  });

  io.on("connection", (socket) => {
    // Legacy: lobby can still request a new roomId
    socket.on("room:create", (name: string) => {
      const roomId = generateRoomId();
      socket.emit("game:joined", { roomId, playerId: socket.id });
    });

    socket.on("room:join", ({ roomId, name }) => {
      let state = rooms.get(roomId);

      // Create room if it doesn't exist yet (first player = host)
      if (!state) {
        state = createRoom(roomId);
        roomInputs.set(roomId, {});
      } else {
        if (Object.keys(state.players).length >= 2) {
          socket.emit("game:error", "Room sudah penuh (max 2 pemain).");
          return;
        }
        if (state.status !== "waiting") {
          socket.emit("game:error", "Game sudah berjalan.");
          return;
        }
      }

      const updated = addPlayer(state, socket.id, name);
      const playerCount = Object.keys(updated.players).length;
      const readyState = playerCount >= 2
        ? { ...updated, status: "countdown" as const, countdown: 3 }
        : updated;

      rooms.set(roomId, readyState);
      socketRoom.set(socket.id, roomId);
      socket.join(roomId);
      socket.emit("game:joined", { roomId, playerId: socket.id });
      io.to(roomId).emit("game:state", readyState);
      io.to(roomId).emit("room:players", playerCount);

      if (playerCount >= 2) {
        startGameLoop(io, roomId);
      }
    });

    socket.on("player:input", (input: InputState) => {
      const roomId = socketRoom.get(socket.id);
      if (!roomId) return;
      const inputs = roomInputs.get(roomId) ?? {};
      roomInputs.set(roomId, { ...inputs, [socket.id]: input });
    });

    socket.on("disconnect", () => {
      const roomId = socketRoom.get(socket.id);
      if (!roomId) return;
      socketRoom.delete(socket.id);

      const state = rooms.get(roomId);
      if (!state) return;

      const updated = removePlayer(state, socket.id);
      if (Object.keys(updated.players).length === 0) {
        rooms.delete(roomId);
        roomInputs.delete(roomId);
        const loop = roomLoops.get(roomId);
        if (loop) { clearInterval(loop); roomLoops.delete(roomId); }
      } else {
        rooms.set(roomId, updated);
        io.to(roomId).emit("game:state", updated);
        io.to(roomId).emit("room:players", Object.keys(updated.players).length);
      }
    });
  });

  httpServer.listen(PORT, () => {
    console.log(`> Ready on http://localhost:${PORT}`);
  });
});
