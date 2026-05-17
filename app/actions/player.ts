"use server";

import prisma from "@/lib/prisma";
import { triggerSocketEvent } from "@/lib/notifications";

// This queue is currently in-memory/ephemeral via Socket emissions.
// In a full implementation, we would store this in a 'Queue' table.
// For now, we will just use the Socket server to broadcast the 'play' command directly.

export async function queueSong(roomId: string, songId: number) {
    const song = await prisma.song.findUnique({ 
        where: { id: songId }
    });
    if (!song) throw new Error("Song not found");

    // song.fileUrl already contains the actual absolute path on disk
    // e.g. "D:\LAGU_OPTIMIZED\song.mp4" or "D:\LAGU2\song.mp4"
    const fileUrl = song.fileUrl || '';

    // Send to Socket Server — include fileUrl so TV can use Port 3001 direct streaming
    try {
        await triggerSocketEvent('queue-song', {
            roomId,
            song: {
                id: song.id,
                title: song.title,
                artist: song.artist,
                src: `/api/stream/${song.id}`,
                fileUrl: fileUrl
            }
        });
        return { success: true };
    } catch (e) {
        console.error("Socket emit failed", e);
        return { success: false, error: "Failed to connect to room" };
    }
}

// Queue a YouTube video - non-blocking for better mobile UX
export async function queueYouTubeSong(roomId: string, videoId: string, title: string, artist?: string) {
    try {
        const prisma = (await import("@/lib/prisma")).default;
        const path = (await import("path")).default;
        const fs = (await import("fs")).default;

        // 1. FAST CHECK: Is this song already downloaded and healthy?
        const existingSong = await prisma.song.findFirst({
            where: {
                OR: [
                    { fileUrl: { contains: videoId } },
                    {
                        AND: [
                            { title: { equals: title, mode: 'insensitive' } },
                            { artist: { equals: artist || "YouTube", mode: 'insensitive' } }
                        ]
                    }
                ]
            },
            include: { location: true }
        });

        if (existingSong) {
            let actualFilePath = "";
            if (existingSong.location && existingSong.filePath) {
                actualFilePath = path.join(existingSong.location.path, existingSong.filePath);
                if (process.platform === 'win32' && actualFilePath.startsWith('/') && !actualFilePath.startsWith('\\\\')) {
                    actualFilePath = path.resolve(actualFilePath);
                }
            } else if (existingSong.fileUrl && existingSong.fileUrl.startsWith('/songs/')) {
                actualFilePath = path.join(process.cwd(), "public", "songs", path.basename(existingSong.fileUrl));
            }

            if (actualFilePath && fs.existsSync(actualFilePath) && fs.statSync(actualFilePath).size > 0) {
                await triggerSocketEvent('queue-song', {
                    roomId,
                    song: {
                        id: existingSong.id,
                        title: existingSong.title,
                        artist: existingSong.artist,
                        src: `/api/stream/${existingSong.id}`,
                        fileUrl: actualFilePath,
                        isYouTube: false,
                        thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
                    }
                });

                return {
                    success: true,
                    isExisting: true,
                    message: "Song already in library - queued instantly!"
                };
            }
        }

        // 2. NOT FOUND -> Download in background
        await triggerSocketEvent('youtube-downloading', {
            roomId,
            videoId,
            title,
            artist: artist || "YouTube",
            thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
        });

        const { downloadAndQueueYouTube } = await import("./youtube");

        const downloadPromise = downloadAndQueueYouTube(
            roomId,
            videoId,
            title,
            artist || "YouTube"
        ).then(async (downloadResult) => {
            if (downloadResult.success && downloadResult.songId) {
                const updatedSong = await prisma.song.findUnique({ 
                    where: { id: downloadResult.songId },
                    include: { location: true }
                });
                
                let dlFileUrl = updatedSong?.fileUrl || '';
                if (updatedSong?.location && updatedSong?.filePath) {
                    const p = (await import("path")).default;
                    dlFileUrl = p.join(updatedSong.location.path, updatedSong.filePath);
                }

                await triggerSocketEvent('queue-song', {
                    roomId,
                    song: {
                        id: downloadResult.songId,
                        title: title,
                        artist: artist || "YouTube",
                        src: `/api/stream/${downloadResult.songId}`,
                        fileUrl: dlFileUrl,
                        isYouTube: false,
                        thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
                    }
                });

                await triggerSocketEvent('youtube-download-complete', {
                    roomId, videoId, title, success: true
                });
            } else {
                await triggerSocketEvent('youtube-download-complete', {
                    roomId, videoId, title, success: false, error: downloadResult.error
                });
            }
        }).catch(async (err) => {
            await triggerSocketEvent('youtube-download-complete', {
                roomId, videoId, title, success: false, error: err.message
            });
        });

        return {
            success: true,
            isExisting: false,
            message: "Downloading... song will auto-play when ready"
        };
    } catch (e: any) {
        console.error("Queue YouTube failed", e);
        return { success: false, error: e.message || "Failed to queue YouTube song" };
    }
}

export async function controlVolume(roomId: string, action: 'up' | 'down' | 'mute' | 'unmute', level?: number) {
    try {
        await triggerSocketEvent('control-volume', { roomId, action, level });
        return { success: true };
    } catch (e) {
        return { success: false };
    }
}

export async function controlAudio(roomId: string, mode: 'stereo' | 'left' | 'right') {
    try {
        await triggerSocketEvent('control-audio', { roomId, mode });
        return { success: true };
    } catch (e) {
        return { success: false };
    }
}

export async function controlPlayback(roomId: string, action: 'next' | 'replay' | 'play' | 'pause') {
    try {
        await triggerSocketEvent('control-playback', { roomId, action });
        return { success: true };
    } catch (e) {
        return { success: false };
    }
}

export async function syncQueue(roomId: string, queue: any[]) {
    try {
        await triggerSocketEvent('queue-update', { roomId, queue });
        return { success: true };
    } catch (e) {
        return { success: false };
    }
}

export async function manageQueue(roomId: string, action: 'remove' | 'move', data: { index: number, direction?: 'up' | 'down' }) {
    try {
        await triggerSocketEvent('manage-queue', { roomId, action, ...data });
        return { success: true };
    } catch (e) {
        return { success: false };
    }
}
