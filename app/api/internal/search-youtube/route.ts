import { NextResponse } from "next/server";
import { searchYouTube } from "@/app/actions/youtube";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const query = searchParams.get("query");

        if (!query) {
            return NextResponse.json({ error: "Missing query parameter" }, { status: 400 });
        }

        const res = await searchYouTube(query);
        return NextResponse.json(res);
    } catch (err: any) {
        console.error("[Internal Search YouTube Route] Error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
