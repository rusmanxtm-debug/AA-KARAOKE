"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import fs from "fs";
import fsPromises from "fs/promises";
import path from "path";

export async function getPopularSongs() {
    // Note: playCount field needs to be added to schema if popularity tracking is needed
    return await prisma.song.findMany({
        where: { active: true },
        orderBy: { title: 'asc' },
        take: 20
    });
}

export async function getSongs(query?: string, limit = 50, offset = 0) {
        const { searchSongs } = await import("@/lib/meilisearch");
        const results = await searchSongs(query || "", limit, offset);
        if (results && results.hits) {
            return results.hits;
        }
        
        console.warn("[getSongs] Meilisearch failed or returned empty, falling back to direct Prisma query");

    // Fallback: Use direct Prisma if API is down
    try {
        const where = query ? {
            active: true,
            OR: [
                { title: { contains: query, mode: 'insensitive' as const } },
                { artist: { contains: query, mode: 'insensitive' as const } },
            ]
        } : { active: true };

        const songs = await prisma.song.findMany({
            where,
            take: limit,
            skip: offset,
            orderBy: { title: 'asc' }
        });

        return songs;
    } catch (e: any) {
        console.error("Error fetching songs:", e);
        return [];
    }
}

// --- PAGINATED SONGS (for admin library with 50k+ songs) ---

export type SongFilters = {
    query?: string;
    language?: string;  // "ALL" or specific language code
    status?: string;    // "ALL" | "ACTIVE" | "MISSING"
    page?: number;
    pageSize?: number;
};

export type PaginatedSongsResult = {
    songs: any[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
};

export async function getSongsPaginated(filters: SongFilters = {}): Promise<PaginatedSongsResult> {
    const { query = "", language = "ALL", status = "ALL", page = 1, pageSize = 50 } = filters;
    const skip = (page - 1) * pageSize;

    // Build Prisma where clause
    const where: any = {};

    if (language !== "ALL") where.language = language;
    if (status === "ACTIVE") where.active = true;
    if (status === "MISSING") where.active = false;

    if (query.trim()) {
        where.OR = [
            { title: { contains: query, mode: 'insensitive' as const } },
            { artist: { contains: query, mode: 'insensitive' as const } },
        ];
    }

    // Run count and data fetch in parallel
    const [total, songs] = await Promise.all([
        prisma.song.count({ where }),
        prisma.song.findMany({
            where,
            take: pageSize,
            skip,
            orderBy: [{ title: 'asc' }],
            include: { location: { select: { id: true, name: true } } }
        })
    ]);

    return {
        songs,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize)
    };
}


export async function addSong(data: { title: string, artist: string, genre: string, language: string, fileUrl: string }) {
    const song = await prisma.song.create({ data });
    try {
        const { indexSongs } = await import('@/lib/meilisearch');
        await indexSongs([{
            id: song.id,
            title: song.title,
            artist: song.artist,
            language: song.language || 'EN',
            fileUrl: song.fileUrl,
            filePath: song.filePath,
            locationId: song.locationId,
            active: song.active
        }]);
    } catch (e) {
        console.warn('Failed to index new song to Meilisearch:', e);
    }
    revalidatePath("/admin/songs");
}


export async function deleteSong(id: number) {
    await prisma.song.delete({ where: { id } });
    try {
        const { deleteFromIndex } = await import('@/lib/meilisearch');
        await deleteFromIndex([id]);
    } catch (e) {}
    revalidatePath("/admin/songs");
}

export async function bulkDeleteSongs(ids: number[]) {
    await prisma.song.deleteMany({
        where: { id: { in: ids } }
    });
    try {
        const { deleteFromIndex } = await import('@/lib/meilisearch');
        await deleteFromIndex(ids);
    } catch (e) {}
    revalidatePath("/admin/songs");
    return { success: true };
}

export async function updateSong(id: number, data: { title?: string, artist?: string, genre?: string, language?: string, fileUrl?: string, active?: boolean }) {
    const updated = await prisma.song.update({
        where: { id },
        data
    });
    try {
        const { indexSongs } = await import('@/lib/meilisearch');
        await indexSongs([{
            id: updated.id,
            title: updated.title,
            artist: updated.artist,
            language: updated.language || 'EN',
            fileUrl: updated.fileUrl,
            filePath: updated.filePath,
            locationId: updated.locationId,
            active: updated.active
        }]);
    } catch (e) {}
    revalidatePath("/admin/songs");
    return { success: true };
}

export async function verifySongFiles() {
    const songs = await prisma.song.findMany();
    let updated = 0;

    for (const song of songs) {
        let exists = false;
        if (song.fileUrl.startsWith('/')) {
            // Local public file
            const fullPath = path.join(process.cwd(), 'public', song.fileUrl);
            exists = fs.existsSync(fullPath);
        } else {
            // Absolute path from storage
            exists = fs.existsSync(song.fileUrl);
        }

        if (song.active !== exists) {
            await prisma.song.update({
                where: { id: song.id },
                data: { active: exists }
            });
            updated++;
        }
    }
    revalidatePath("/admin/songs");
    return { success: true, updated };
}

// Category Actions
export async function getCategories() {
    return await prisma.songCategory.findMany({
        orderBy: { name: 'asc' }
    });
}

export async function addCategory(data: { name: string, code: string }) {
    await prisma.songCategory.create({ data });
    revalidatePath("/admin/songs");
}

export async function deleteCategory(id: number) {
    try {
        await prisma.songCategory.delete({ where: { id } });
        revalidatePath("/admin/songs");
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to delete category" };
    }
}

// Bulk Import Actions

export async function scanDirectory() {
    try {
        const publicSongsDir = path.join(process.cwd(), "public", "songs");

        // Ensure dir exists
        try {
            await fsPromises.access(publicSongsDir);
        } catch {
            await fsPromises.mkdir(publicSongsDir, { recursive: true });
            return { files: [], error: null };
        }

        const files = await fsPromises.readdir(publicSongsDir);

        // Filter media files
        const mediaFiles = files.filter(f =>
            f.toLowerCase().endsWith('.mp4') ||
            f.toLowerCase().endsWith('.mp3') ||
            f.toLowerCase().endsWith('.mkv') ||
            f.toLowerCase().endsWith('.mpg')
        );

        // Get existing songs to exclude
        const existingSongs = await prisma.song.findMany({
            select: { fileUrl: true }
        });

        // Normalize checking
        const setExisting = new Set(existingSongs.map(s => s.fileUrl.toLowerCase()));

        const candidates = mediaFiles.filter(f => {
            const relativePath = `/songs/${f}`;
            return !setExisting.has(relativePath.toLowerCase());
        }).map(f => {
            // Guess metadata
            const name = f.replace(/\.[^/.]+$/, ""); // remove extension
            const parts = name.split('-').map(s => s.trim());

            let artist = "Unknown Artist";
            let title = name;

            if (parts.length >= 2) {
                // Default assumption: Artist - Title
                artist = parts[0];
                title = parts.slice(1).join(" - ");
            }

            return {
                filename: f,
                relativePath: `/songs/${f}`,
                title,
                artist
            };
        });

        return { files: candidates, error: null };

    } catch (error: any) {
        console.error("Scan Error:", error);
        return { files: [], error: "Failed to scan directory: " + error.message };
    }
}

export async function bulkAddSongs(songs: { title: string, artist: string, genre: string, language: string, fileUrl: string }[], targetId?: number) {
    try {
        let targetLocation = null;
        let targetPath = "";

        // If targetId is provided, get the storage location and prepare the target path
        if (targetId) {
            targetLocation = await prisma.storageLocation.findUnique({
                where: { id: targetId }
            });

            if (!targetLocation) {
                return { success: false, error: "Target storage location not found" };
            }

            targetPath = targetLocation.path;

            // Ensure target directory exists
            try {
                await fsPromises.access(targetPath);
            } catch {
                await fsPromises.mkdir(targetPath, { recursive: true });
            }
        }

        const publicSongsDir = path.join(process.cwd(), "public", "songs");
        const results = [];
        const errors = [];

        for (const song of songs) {
            try {
                let finalFileUrl = song.fileUrl;
                let finalFilePath = null;
                let locationId = null;

                // If target location is specified, move the file
                if (targetLocation && targetPath) {
                    // Extract filename from relative path (e.g., "/songs/Artist - Title.mp4" -> "Artist - Title.mp4")
                    const filename = path.basename(song.fileUrl);
                    const sourceFile = path.join(publicSongsDir, filename);
                    const destFile = path.join(targetPath, filename);

                    // Check if source file exists
                    try {
                        await fsPromises.access(sourceFile);

                        // Move the file (copy then delete)
                        await fsPromises.copyFile(sourceFile, destFile);
                        await fsPromises.unlink(sourceFile);

                        // Update paths for database
                        finalFileUrl = destFile; // Full path for legacy compatibility
                        finalFilePath = filename; // Relative path within location
                        locationId = targetId;

                        console.log(`[BulkImport] Moved: ${sourceFile} -> ${destFile}`);
                    } catch (fileError: any) {
                        console.warn(`[BulkImport] Could not move file ${filename}: ${fileError.message}, keeping original path`);
                        // Keep original path if file can't be moved
                    }
                }

                // Add song to database
                const newSong = await prisma.song.create({
                    data: {
                        title: song.title,
                        artist: song.artist,
                        genre: song.genre,
                        language: song.language,
                        fileUrl: finalFileUrl,
                        filePath: finalFilePath,
                        locationId: locationId,
                        active: true
                    }
                });

                results.push({
                    id: newSong.id,
                    title: newSong.title,
                    artist: newSong.artist,
                    language: newSong.language || 'EN',
                    fileUrl: newSong.fileUrl,
                    filePath: newSong.filePath,
                    locationId: newSong.locationId,
                    active: newSong.active
                });
            } catch (songError: any) {
                console.error(`[BulkImport] Error adding song ${song.title}: ${songError.message}`);
                errors.push({ title: song.title, error: songError.message });
            }
        }

        if (results.length > 0) {
            try {
                const { indexSongs } = await import('@/lib/meilisearch');
                await indexSongs(results);
                console.log(`[BulkImport] Synced ${results.length} songs to Meilisearch`);
            } catch (e) {
                console.warn('[BulkImport] Failed to sync to Meilisearch:', e);
            }
        }

        revalidatePath("/admin/songs");
        return {
            success: true,
            count: results.length,
            errors: errors.length,
            errorDetails: errors
        };
    } catch (e: any) {
        console.error("Bulk Import Error:", e);
        return { success: false, error: e.message };
    }
}

export async function syncAllToMeilisearch() {
    try {
        const { setupIndex, indexSongs } = await import('@/lib/meilisearch');
        await setupIndex();

        const allSongs = await prisma.song.findMany({
            where: { active: true },
            select: {
                id: true, title: true, artist: true, language: true,
                fileUrl: true, filePath: true, locationId: true, active: true
            }
        });

        // Map language fallback
        const formattedSongs = allSongs.map(s => ({
            ...s,
            language: s.language || 'EN'
        }));

        // Batch upload (10,000 limit per request typically, chunk to 5000 for safety)
        const chunkSize = 5000;
        let syncedCount = 0;
        
        for (let i = 0; i < formattedSongs.length; i += chunkSize) {
            const chunk = formattedSongs.slice(i, i + chunkSize);
            await indexSongs(chunk);
            syncedCount += chunk.length;
            console.log(`[Sync] Pushed ${syncedCount}/${formattedSongs.length} to Meilisearch...`);
        }

        return { success: true, count: syncedCount };
    } catch (e: any) {
        console.error("Meilisearch Sync Error:", e);
        return { success: false, error: e.message };
    }
}
