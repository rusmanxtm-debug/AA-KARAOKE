import { NextRequest, NextResponse } from "next/server";
import { searchSongs, getPopularSongs } from "@/lib/meilisearch";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const query = req.nextUrl.searchParams.get("q") || "";
        const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20");
        const offset = parseInt(req.nextUrl.searchParams.get("offset") || "0");

        let results;
        
        try {
            // Try Meilisearch first (instant)
            if (query) {
                results = await searchSongs(query, limit, offset, "active = true");
            } else {
                results = await getPopularSongs(limit);
            }
            
            // Format to match old Prisma output
            const songs = results.hits.map((s: any) => ({
                id: s.id,
                title: s.title,
                artist: s.artist,
                language: s.language,
                fileUrl: s.fileUrl,
                coverUrl: null, // Add if you index this
            }));

            return NextResponse.json({
                success: true,
                source: 'meilisearch',
                songs,
                total: results.estimatedTotalHits,
                timeMs: results.processingTimeMs
            });

        } catch (meiliError) {
            console.warn('[Search] Meilisearch failed, falling back to PostgreSQL:', meiliError);
            
            // Fallback to PostgreSQL (slow for 27K)
            const dbSongs = await prisma.song.findMany({
                where: query ? {
                    active: true,
                    OR: [
                        { title: { contains: query, mode: 'insensitive' } },
                        { artist: { contains: query, mode: 'insensitive' } },
                    ]
                } : { active: true },
                take: limit,
                skip: offset,
                orderBy: { title: 'asc' }
            });

            return NextResponse.json({
                success: true,
                source: 'postgresql_fallback',
                songs: dbSongs,
            });
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
