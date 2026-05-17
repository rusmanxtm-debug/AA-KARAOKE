import { redirect } from "next/navigation";

export default async function RoomPage({ params }: { params: { id: string } }) {
    const roomId = decodeURIComponent(params.id);
    redirect(`/tv/player.html?room=${roomId}`);
}

