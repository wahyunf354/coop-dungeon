"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LobbyPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");

  function createRoom() {
    if (!name.trim()) { setError("Masukkan nama dulu!"); return; }
    // Generate room code client-side; game page will create it on the server
    const roomId = Math.random().toString(36).slice(2, 7).toUpperCase();
    router.push(`/game/${roomId}?name=${encodeURIComponent(name.trim())}`);
  }

  function joinRoom() {
    if (!name.trim()) { setError("Masukkan nama dulu!"); return; }
    if (!roomCode.trim()) { setError("Masukkan kode room!"); return; }
    router.push(`/game/${roomCode.toUpperCase()}?name=${encodeURIComponent(name.trim())}`);
  }

  return (
    <div className="min-h-screen bg-[#1a1a2e] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Title */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-bold font-mono text-yellow-300 drop-shadow-lg">
            ⚔️ Dungeon Coop
          </h1>
          <p className="text-gray-400 font-mono mt-2 text-sm">
            2 pemain · Real-time · Serang musuh bersama!
          </p>
        </div>

        {/* Card */}
        <div className="bg-[#16213e] rounded-xl border border-blue-900/60 shadow-2xl p-6 space-y-5">
          {/* Name */}
          <div>
            <label className="block text-xs font-mono text-gray-400 mb-1 uppercase tracking-widest">
              Nama Pemain
            </label>
            <input
              className="w-full bg-[#0f0f23] border border-blue-800/50 rounded-lg px-4 py-2.5
                         text-white font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50"
              placeholder="Namamu..."
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createRoom()}
            />
          </div>

          {/* Create */}
          <button
            onClick={createRoom}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400
                       text-white font-mono font-bold rounded-lg transition-all
                       shadow-lg shadow-blue-900/40 text-sm tracking-wide"
          >
            🏰 Buat Room Baru
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-blue-900/40" />
            <span className="text-gray-500 font-mono text-xs">atau bergabung</span>
            <div className="flex-1 h-px bg-blue-900/40" />
          </div>

          {/* Join */}
          <div className="flex gap-2">
            <input
              className="flex-1 bg-[#0f0f23] border border-blue-800/50 rounded-lg px-4 py-2.5
                         text-white font-mono uppercase tracking-widest focus:outline-none
                         focus:border-green-500 focus:ring-1 focus:ring-green-500/30 text-center"
              placeholder="KODE ROOM"
              maxLength={5}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
            />
            <button
              onClick={joinRoom}
              className="px-5 py-2.5 bg-green-700 hover:bg-green-600 text-white font-mono font-bold
                         rounded-lg transition-all shadow-lg shadow-green-900/30 text-sm"
            >
              Masuk →
            </button>
          </div>

          {error && (
            <p className="text-red-400 font-mono text-sm text-center bg-red-900/20 rounded px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="mt-6 text-center text-xs font-mono text-gray-600">
          <p>WASD / Arrow Keys: gerak &nbsp;·&nbsp; Space / Z: serang</p>
        </div>
      </div>
    </div>
  );
}
