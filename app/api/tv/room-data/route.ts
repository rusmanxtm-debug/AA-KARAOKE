import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * Lightweight API for TV client — returns minimal room + session data
 * GET /api/tv/room-data?id=ROOM_ID
 */
export async function GET(req: NextRequest) {
    try {
        const roomId = req.nextUrl.searchParams.get('id');
        if (!roomId) {
            return NextResponse.json({ error: 'Missing room id' }, { status: 400 });
        }

        const room = await prisma.room.findUnique({
            where: { id: roomId },
            select: {
                id: true,
                name: true,
                type: true,
                capacity: true,
                status: true,
                token: true,
                callingStaff: true,
                sessions: {
                    where: { status: 'ACTIVE' },
                    take: 1,
                    select: {
                        id: true,
                        guestName: true,
                        startTime: true,
                        duration: true,
                        status: true,
                    }
                }
            }
        });

        if (!room) {
            return NextResponse.json({ error: 'Room not found' }, { status: 404 });
        }

        // Get server settings
        const settings = await prisma.systemSetting.findMany({
            where: {
                key: { in: ['serverIp', 'PROMO_VIDEO_URL'] }
            }
        });

        const settingsMap: Record<string, string> = {};
        settings.forEach(s => { settingsMap[s.key] = s.value; });

        const session = room.sessions[0] || null;

        return NextResponse.json({
            room: {
                id: room.id,
                name: room.name,
                type: room.type,
                capacity: room.capacity,
                status: room.status,
                token: room.token,
                callingStaff: room.callingStaff,
            },
            session: session ? {
                id: session.id,
                guestName: session.guestName,
                startTime: session.startTime,
                duration: session.duration,
                status: session.status,
            } : null,
            config: {
                promoVideoUrl: settingsMap['PROMO_VIDEO_URL'] || '/promo.mp4',
                serverIp: settingsMap['serverIp'] || '192.168.1.99',
                scoringEnabled: true,
                lyricsEnabled: true,
            }
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
