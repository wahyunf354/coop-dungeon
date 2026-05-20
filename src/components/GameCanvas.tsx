"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import type { ServerToClientEvents, ClientToServerEvents, GameState, InputState } from "@/types/game";
import { render } from "@/lib/renderer";

interface Props {
  roomId: string;
  playerName: string;
}

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const EMPTY_INPUT: InputState = { up: false, down: false, left: false, right: false, attack: false };

export default function GameCanvas({ roomId, playerName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const socketRef = useRef<GameSocket | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const myIdRef = useRef<string>("");
  const inputRef = useRef<InputState>({ ...EMPTY_INPUT });
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [playerCount, setPlayerCount] = useState(1);

  // Render loop — always mounted, reads refs
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf: number;

    const loop = () => {
      const state = stateRef.current;
      const myId = myIdRef.current;
      if (state && myId) {
        const { width: cw, height: ch } = canvas;
        render(ctx, state, myId, cw, ch);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // canvas is always in DOM now, so this is safe

  // Canvas resize
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // Socket connection
  useEffect(() => {
    const socket: GameSocket = io({ path: "/socket.io" });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("room:join", { roomId, name: playerName });
    });

    socket.on("game:joined", ({ playerId }) => {
      myIdRef.current = playerId;
    });

    socket.on("game:state", (state) => {
      stateRef.current = state;
    });

    socket.on("room:players", (count) => {
      setPlayerCount(count);
    });

    socket.on("game:error", (msg) => {
      setError(msg);
    });

    return () => { socket.disconnect(); };
  }, [roomId, playerName]);

  // Input handling
  useEffect(() => {
    const keyMap: Record<string, keyof InputState> = {
      w: "up", arrowup: "up",
      s: "down", arrowdown: "down",
      a: "left", arrowleft: "left",
      d: "right", arrowright: "right",
      " ": "attack", z: "attack",
    };

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const key = e.key.toLowerCase();
      const action = keyMap[key];
      if (!action) return;
      e.preventDefault();
      inputRef.current = { ...inputRef.current, [action]: down };
      socketRef.current?.emit("player:input", inputRef.current);
    };

    const onDown = (e: KeyboardEvent) => onKey(e, true);
    const onUp = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1a1a2e]">
      {/* Canvas is always in DOM so render loop effect finds it */}
      <canvas ref={canvasRef} className="block" style={{ imageRendering: "pixelated" }} />

      {/* Connecting overlay */}
      {!connected && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a1a2e]">
          <p className="text-yellow-300 font-mono text-lg animate-pulse">Menghubungkan...</p>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a1a2e]">
          <div className="text-center">
            <p className="text-red-400 text-xl font-mono mb-4">{error}</p>
            <button
              onClick={() => window.history.back()}
              className="px-6 py-2 bg-blue-600 text-white rounded font-mono hover:bg-blue-500"
            >
              ← Kembali
            </button>
          </div>
        </div>
      )}

      {/* Room code badge */}
      {connected && (
        <div className="absolute top-2 right-2 bg-black/60 rounded px-3 py-1 font-mono text-xs text-gray-300">
          Room: <span className="text-yellow-300 font-bold text-sm">{roomId}</span>
          <span className="ml-2 text-gray-400">({playerCount}/2 pemain)</span>
        </div>
      )}
    </div>
  );
}
