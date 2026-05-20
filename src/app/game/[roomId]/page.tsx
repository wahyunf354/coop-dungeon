import GameCanvas from "@/components/GameCanvas";

interface Props {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ name?: string }>;
}

export default async function GamePage({ params, searchParams }: Props) {
  const { roomId } = await params;
  const { name } = await searchParams;
  const playerName = name ?? "Pemain";

  return <GameCanvas roomId={roomId.toUpperCase()} playerName={playerName} />;
}
