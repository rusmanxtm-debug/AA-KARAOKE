"use server";

import youtubedl from "youtube-dl-exec";
import fs from "fs";
import path from "path";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { youtubeDownloadLimiter } from "@/lib/download-limiter";

// Binary paths resolution
const getFfmpegPath = () => {
    // Try to find in node_modules first
    const localFfmpeg = path.join(process.cwd(), "node_modules", "ffmpeg-static", process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    if (fs.existsSync(localFfmpeg)) return localFfmpeg;
    
    // Fallback to simpler import if existing logic works better in some environments
    try { 
        return require('ffmpeg-static'); 
    } catch (e) {
        return "ffmpeg"; // System PATH fallback
    }
};

const ffmpeg = getFfmpegPath();
const ytdlpPath = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", "yt-dlp.exe");

const VIDEO_REGEX = /"videoId":"([^"]+)","thumbnail":\{"thumbnails":\[\{"url":"([^"]+)".*?"title":\{"runs":\[\{"text":"([^"]+)"/g;
const ALT_VIDEO_REGEX = /\{"videoId":"([a-zA-Z0-9_-]{11})"/g;

// Create a scoped youtubedl instance with explicit binary path
// This ensures we always use the bundled yt-dlp.exe
// @ts-ignore
const ytdl = youtubedl.create ? youtubedl.create(ytdlpPath) : youtubedl;

// Helper to extract JSON from YouTube HTML (more robust than regex alone)
function extractJsonFromHtml(html: string): any[] {
    try {
        const jsonStart = html.indexOf('var ytInitialData = ');
        if (jsonStart === -1) return [];
        
        let dataStr = html.substring(jsonStart + 20);
        const jsonEnd = dataStr.indexOf(';</script>');
        if (jsonEnd === -1) return [];
        
        dataStr = dataStr.substring(0, jsonEnd);
        const data = JSON.parse(dataStr);
        
        // Navigate to contents
        const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
        const itemSection = contents.find((c: any) => c.itemSectionRenderer)?.itemSectionRenderer?.contents || [];
        
        const results: any[] = [];
        for (const item of itemSection) {
            const video = item.videoRenderer;
            if (video && video.videoId) {
                results.push({
                    videoId: video.videoId,
                    title: video.title?.runs?.[0]?.text || "Karaoke Video",
                    thumbnail: video.thumbnail?.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`,
                    url: `https://www.youtube.com/watch?v=${video.videoId}`
                });
            }
        }
        return results;
    } catch (e) {
        console.error("[YouTube] JSON Parse Error:", e);
        return [];
    }
}

interface SearchResult {
    videoId: string;
    title: string;
    thumbnail: string;
    url: string;
}

interface SearchResponse {
    success: boolean;
    results: SearchResult[];
    error?: string;
}

// Search YouTube for karaoke videos
export async function searchYouTube(query: string): Promise<SearchResponse> {
    try {
        const searchQuery = encodeURIComponent(`${query} karaoke`);
        const url = `https://www.youtube.com/results?search_query=${searchQuery}`;

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });

        const html = await response.text();
        const results: SearchResult[] = [];
        const seen = new Set<string>();

        // 1. Try modern JSON extraction first
        const jsonResults = extractJsonFromHtml(html);
        if (jsonResults.length > 0) {
            for (const res of jsonResults) {
                if (!seen.has(res.videoId)) {
                    seen.add(res.videoId);
                    results.push(res);
                }
            }
        }

        // 2. Fallback to Primary Regex Method if JSON failed or returned few results
        if (results.length < 5) {
            let match;
            VIDEO_REGEX.lastIndex = 0; // Reset regex
            while ((match = VIDEO_REGEX.exec(html)) !== null && results.length < 10) {
                const videoId = match[1];
                if (seen.has(videoId)) continue;
                seen.add(videoId);

                if (videoId.length !== 11) continue;

                results.push({
                    videoId,
                    thumbnail: match[2].replace(/\\u0026/g, '&'),
                    title: match[3].replace(/\\u0026/g, '&').replace(/&#39;/g, "'"),
                    url: `https://www.youtube.com/watch?v=${videoId}`
                });
            }
        }

        // 3. Last Resort Fallback
        if (results.length === 0) {
            let match;
            ALT_VIDEO_REGEX.lastIndex = 0;
            const videoIds: string[] = [];
            while ((match = ALT_VIDEO_REGEX.exec(html)) !== null && videoIds.length < 10) {
                if (!videoIds.includes(match[1])) {
                    videoIds.push(match[1]);
                }
            }

            for (const videoId of videoIds.slice(0, 10)) {
                results.push({
                    videoId,
                    thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
                    title: `Karaoke Video`,
                    url: `https://www.youtube.com/watch?v=${videoId}`
                });
            }
        }

        return { success: true, results };
    } catch (e: any) {
        console.error("YouTube Search Error:", e);
        return { success: false, error: e.message, results: [] };
    }
}

// Get video info from URL
export async function getVideoInfo(url: string) {
    try {
        if (!url.includes('youtube.com') && !url.includes('youtu.be')) throw new Error("Invalid YouTube URL");

        const info = await ytdl(url, { dumpSingleJson: true, noWarnings: true, noCheckCertificates: true }) as any;

        return {
            videoId: info.id,
            title: info.title,
            artist: (info.uploader || "").replace(" - Topic", ""), // Simple cleanup
            thumbnail: info.thumbnail,
            duration: info.duration,
            url: info.webpage_url
        };
    } catch (e: any) {
        console.error("YouTube Info Error:", e);
        return { error: e.message };
    }
}

// Quick info for queueing (faster than full getVideoInfo)
export async function getQuickVideoInfo(videoId: string) {
    try {
        const url = `https://www.youtube.com/watch?v=${videoId}`;
        const info = await ytdl(url, { dumpSingleJson: true, noWarnings: true, noCheckCertificates: true }) as any;

        return {
            success: true,
            videoId: info.id,
            title: info.title,
            artist: (info.uploader || "").replace(" - Topic", ""),
            thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
            duration: parseInt(info.duration) || 0,
            url: info.webpage_url
        };
    } catch (e: any) {
        console.error("YouTube Quick Info Error:", e);
        return { success: false, error: e.message };
    }
}

export async function downloadYoutubeVideo(url: string, category: string, targetLocationId?: number, customTitle?: string, customArtist?: string) {
    // Wrap entire download in concurrency limiter (max 3 parallel downloads)
    return youtubeDownloadLimiter.execute(async () => {
        try {
            const info = await youtubedl(url, { dumpSingleJson: true, noWarnings: true }) as any;

            // Use custom title if provided, otherwise fallback to YouTube title
            const finalTitle = customTitle || info.title;
            const finalArtist = customArtist || info.uploader;

            // Sanitize filename based on Final Title
            const sanitizedTitle = finalTitle.replace(/[<>:"/\\|?*]+/g, '');
            const filename = `${sanitizedTitle}.mp4`;

            // Resolve target directory properly
            let targetDir = path.join(process.cwd(), "public", "songs"); // Default
            let isRelative = true;

            if (targetLocationId) {
                const loc = await prisma.storageLocation.findUnique({ where: { id: targetLocationId } });
                if (loc) {
                    let locPath = loc.path;
                    if (process.platform === 'win32' && locPath.startsWith('/') && !locPath.startsWith('\\')) {
                        targetDir = path.resolve(locPath);
                    } else {
                        targetDir = locPath;
                    }
                    isRelative = false;
                }
            }

            // Ensure directory exists
            if (!fs.existsSync(targetDir)) {
                console.log(`[YouTube] Creating directory: ${targetDir}`);
                fs.mkdirSync(targetDir, { recursive: true });
            }

            const filePath = path.join(targetDir, filename);
            
            // Anti 0-byte fix: If file exists but is 0 bytes, delete it before retry
            if (fs.existsSync(filePath) && fs.statSync(filePath).size === 0) {
                console.log(`[YouTube] Cleaning up 0-byte file: ${filePath}`);
                fs.unlinkSync(filePath);
            }

            // Log diagnostics for path and binary
            console.log(`[YouTube] Binary: ${ytdlpPath} (${fs.existsSync(ytdlpPath) ? 'Found' : 'MISSING'})`);
            console.log(`[YouTube] FFMPEG: ${ffmpeg} (${fs.existsSync(ffmpeg) ? 'Found' : 'MISSING'})`);
            console.log(`[YouTube] Target: ${filePath}`);

            // Download with concurrency-limited execution
            await ytdl(url, {
                output: filePath,
                format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                // @ts-ignore
                formatSort: ['vcodec:h264', 'res', 'acodec:m4a'],
                ffmpegLocation: ffmpeg || undefined,
                noWarnings: true,
                // @ts-ignore
                noCheckCertificates: true,
                preferFreeFormats: true,
                addHeader: [
                    'referer:https://www.google.com/',
                    'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                ]
            });

            // Add to Database
            let fileUrl = filePath;
            let relativePath = filename;

            if (isRelative) {
                fileUrl = `/songs/${filename}`;
            } else {
                fileUrl = filePath;
                relativePath = filename;
            }

            await prisma.song.create({
                data: {
                    title: finalTitle,
                    artist: finalArtist,
                    fileUrl: fileUrl,
                    filePath: isRelative ? null : relativePath,
                    locationId: targetLocationId || null,
                    language: category || "EN",
                    active: true
                }
            });

            revalidatePath("/admin/songs");
            return { success: true };

        } catch (e: any) {
            console.error("YouTube Download Error:", e);
            return { success: false, error: e.message };
        }
    });
}

// Get configured YouTube storage location
async function getYouTubeStorageLocation(): Promise<{ path: string; locationId: number | null }> {
    const setting = await prisma.systemSetting.findUnique({
        where: { key: "YOUTUBE_STORAGE_LOCATION_ID" }
    });

    if (setting?.value) {
        const locationId = parseInt(setting.value);
        const location = await prisma.storageLocation.findUnique({
            where: { id: locationId }
        });
        if (location && location.isOnline) {
            return { path: location.path, locationId: location.id };
        }
    }

    // Default to public/songs
    return {
        path: path.join(process.cwd(), "public", "songs"),
        locationId: null
    };
}

// Download YouTube video and queue to room (blocking approach)
export async function downloadAndQueueYouTube(
    roomId: string,
    videoId: string,
    title: string,
    artist: string
): Promise<{ success: boolean; songId?: number; error?: string; isExisting?: boolean }> {
    try {
        // 1. Check if this video was already downloaded (by searching for yt-videoId pattern or title match)
        const existingSong = await prisma.song.findFirst({
            where: {
                OR: [
                    { fileUrl: { contains: videoId } },
                    {
                        AND: [
                            { title: { equals: title, mode: 'insensitive' } },
                            { artist: { equals: artist, mode: 'insensitive' } }
                        ]
                    }
                ]
            }
        });

        if (existingSong) {
            console.log(`[YouTube] Song entry exists in DB: ${existingSong.title}`);
            
            // CRITICAL: Verify if file actually exists and is healthy (>0 bytes)
            let fileHealthy = false;
            let actualFilePath = "";
            
            // Resolve actual disk path
            if (existingSong.locationId && existingSong.filePath) {
                const loc = await prisma.storageLocation.findUnique({ where: { id: existingSong.locationId } });
                if (loc) {
                    actualFilePath = path.join(loc.path, existingSong.filePath);
                    if (process.platform === 'win32' && actualFilePath.startsWith('/') && !actualFilePath.startsWith('\\')) {
                        actualFilePath = path.resolve(actualFilePath);
                    }
                }
            } else if (existingSong.fileUrl.startsWith('/songs/')) {
                actualFilePath = path.join(process.cwd(), "public", "songs", path.basename(existingSong.fileUrl));
            }
            
            if (actualFilePath && fs.existsSync(actualFilePath) && fs.statSync(actualFilePath).size > 0) {
                fileHealthy = true;
            }
            
            if (fileHealthy) {
                return {
                    success: true,
                    songId: existingSong.id,
                    isExisting: true
                };
            } else {
                console.warn(`[YouTube] Existing song file missing or 0-byte. Re-downloading: ${actualFilePath}`);
                // Will re-download and UPDATE existing record (not create duplicate)
            }
        }

        // 2. Download with concurrency limiter (max 3 parallel downloads)
        const downloadResult = await youtubeDownloadLimiter.execute(async () => {
            // Resolve storage location properly
            let { path: targetDir, locationId } = await getYouTubeStorageLocation();
            
            if (process.platform === 'win32' && targetDir.startsWith('/') && !targetDir.startsWith('\\')) {
                targetDir = path.resolve(targetDir);
            }

            // Ensure directory exists
            if (!fs.existsSync(targetDir)) {
                console.log(`[YouTube] Creating directory: ${targetDir}`);
                fs.mkdirSync(targetDir, { recursive: true });
            }

            const url = `https://www.youtube.com/watch?v=${videoId}`;
            console.log(`[YouTube] Starting download: ${title} (${videoId})`);

            const sanitizedTitle = `${artist} - ${title}`.replace(/[<>:"/\\|?*]+/g, '').substring(0, 150);
            const filename = `${sanitizedTitle}.mp4`;
            const filePath = path.join(targetDir, filename);

            // Anti 0-byte fix
            if (fs.existsSync(filePath) && fs.statSync(filePath).size === 0) {
                console.log(`[YouTube] Cleaning up 0-byte file: ${filePath}`);
                fs.unlinkSync(filePath);
            }

            // Check if file already exists on disk (healthy)
            if (!fs.existsSync(filePath)) {
                // Download
                console.log(`[YouTube] Binary: ${ytdlpPath} (${fs.existsSync(ytdlpPath) ? 'Found' : 'MISSING'})`);
                console.log(`[YouTube] FFMPEG: ${ffmpeg} (${fs.existsSync(ffmpeg) ? 'Found' : 'MISSING'})`);
                
                await ytdl(url, {
                    output: filePath,
                    format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                    // @ts-ignore
                    formatSort: ['vcodec:h264', 'res', 'acodec:m4a'],
                    ffmpegLocation: ffmpeg || undefined,
                    noPart: true,
                    noWarnings: true,
                    noCheckCertificates: true,
                    addHeader: [
                        'referer:https://www.google.com/',
                        'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    ]
                });
                console.log(`[YouTube] Download complete: ${filename}`);
            } else {
                console.log(`[YouTube] File exists on disk: ${filePath}`);
            }

            // Build file URLs
            let fileUrl = filePath;
            let relativePath = filename;
            if (!locationId) {
                fileUrl = `/songs/${filename}`;
            }

            return { fileUrl, relativePath, locationId, filePath };
        });

        // 3. Save or UPDATE database (fix duplicate entry bug)
        let songId: number;
        let songRecord: any;

        if (existingSong) {
            // UPDATE existing record instead of creating duplicate
            songRecord = await prisma.song.update({
                where: { id: existingSong.id },
                data: {
                    title: title,
                    artist: artist,
                    fileUrl: downloadResult.fileUrl,
                    filePath: downloadResult.relativePath,
                    locationId: downloadResult.locationId,
                    active: true
                }
            });
            songId = existingSong.id;
            console.log(`[YouTube] Updated existing DB entry: ID ${songId}`);
        } else {
            // Create new record
            songRecord = await prisma.song.create({
                data: {
                    title: title,
                    artist: artist,
                    fileUrl: downloadResult.fileUrl,
                    filePath: downloadResult.relativePath,
                    locationId: downloadResult.locationId,
                    language: "YT",
                    active: true
                }
            });
            songId = songRecord.id;
            console.log(`[YouTube] Saved new DB entry: ID ${songId}`);
        }

        // 4. Sync to Meilisearch instantly
        try {
            const { indexSongs } = await import("@/lib/meilisearch");
            await indexSongs([{
                id: songRecord.id,
                title: songRecord.title,
                artist: songRecord.artist,
                language: songRecord.language || "YT",
                fileUrl: songRecord.fileUrl,
                filePath: songRecord.filePath,
                locationId: songRecord.locationId,
                active: songRecord.active
            }]);
            console.log(`[YouTube] Synced to Meilisearch: ID ${songId}`);
        } catch (meiliError) {
            console.warn(`[YouTube] Failed to sync to Meilisearch:`, meiliError);
        }

        revalidatePath("/admin/songs");
        return { success: true, songId, isExisting: !!existingSong };

    } catch (e: any) {
        console.error("[YouTube] Download and Queue Error:", e);
        return { success: false, error: e.message };
    }
}
