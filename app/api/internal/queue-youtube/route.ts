import { NextResponse } from "next/server";
import { queueYouTubeSong } from "@/app/actions/player";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { roomId, videoId, title, artist } = body;

        if (!roomId || !videoId || !title) {
            return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
        }

        const res = await queueYouTubeSong(roomId, videoId, title, artist);
        return NextResponse.json(res);
    } catch (err: any) {
        console.error("[Internal Queue YouTube Route] Error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
