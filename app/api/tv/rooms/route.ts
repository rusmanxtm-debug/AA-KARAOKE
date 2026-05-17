import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * Lightweight API for TV client — returns minimal room list
 * GET /api/tv/rooms
 */
export async function GET() {
    try {
        const rooms = await prisma.room.findMany({
            select: {
                id: true,
                name: true,
                type: true,
            },
            orderBy: { name: 'asc' }
        });

        return NextResponse.json(rooms);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
