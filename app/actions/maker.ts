"use server";

import { youtubeDownloadLimiter } from "@/lib/download-limiter";
import youtubedl from "youtube-dl-exec";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

const execAsync = promisify(exec);

// Binary paths resolution (adapted from youtube.ts)
const getFfmpegPath = () => {
    const localFfmpeg = path.join(process.cwd(), "node_modules", "ffmpeg-static", process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    if (fs.existsSync(localFfmpeg)) return localFfmpeg;
    return "ffmpeg"; // System PATH fallback
};

const ffmpegPath = getFfmpegPath();
const ytdlpPath = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", "yt-dlp.exe");

/**
 * Creates a karaoke version of a YouTube video.
 * Process: Download -> Extract Audio -> Demucs Split -> Merge with Video -> Save
 */
export async function createKaraoke(
    url: string,
    targetPath: string,
    title: string,
    artist: string,
    category: string
) {
    return youtubeDownloadLimiter.execute(async () => {
        const tempDir = path.join(process.cwd(), "tmp", `maker-${Date.now()}`);
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        try {
            console.log(`[Maker] Starting process for: ${title}`);
            
            // 1. Download Video
            const videoFile = path.join(tempDir, "original.mp4");
            // @ts-ignore
            await youtubedl(url, {
                output: videoFile,
                format: 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
                ffmpegLocation: ffmpegPath,
                noWarnings: true
            });

            // 2. Run Demucs (AI Vocal Split)
            // Demucs will create a folder 'separated/mdx_extra_q/original/...'
            console.log(`[Maker] Splitting vocals with Demucs...`);
            
            // Ensure ffmpeg is in PATH for demucs
            const env = { ...process.env };
            const ffmpegDir = path.dirname(ffmpegPath);
            env.PATH = `${ffmpegDir}${path.delimiter}${env.PATH}`;

            // We use 'htdemucs' model which is faster
            const { stdout, stderr } = await execAsync(`python -m demucs.separate -n htdemucs --out ${tempDir} ${videoFile}`, { env });
            
            // Find separated files
            // Output path is usually: {tempDir}/htdemucs/original/vocals.wav and {tempDir}/htdemucs/original/no_vocals.wav (or accompaniment.wav)
            const separatedDir = path.join(tempDir, "htdemucs", "original");
            const vocalFile = path.join(separatedDir, "vocals.wav");
            const musicFile = path.join(separatedDir, "no_vocals.wav"); // or accompaniment.wav depending on model

            if (!fs.existsSync(musicFile)) {
                // Fallback check for different model output names
                const altMusicFile = path.join(separatedDir, "accompaniment.wav");
                if (fs.existsSync(altMusicFile)) {
                   // rename or use alt
                } else {
                    throw new Error("Vocal separation failed: Music file not found");
                }
            }

            // 3. Merge back with FFmpeg
            // We create a dual-channel audio file: Left = Music, Right = Vocal
            // OR Dual Track. Let's do L/R for classic karaoke compatibility
            const finalFilename = `${artist} - ${title}.mp4`.replace(/[<>:"/\\|?*]+/g, '');
            const finalOutputPath = path.join(targetPath, finalFilename);

            console.log(`[Maker] Merging to final file: ${finalOutputPath}`);
            
            // FFmpeg command to:
            // - Take video from original.mp4
            // - Combine music.wav and vocals.wav into L/R channels
            // - Map them back to the video
            const mergeCmd = `"${ffmpegPath}" -i "${videoFile}" -i "${musicFile}" -i "${vocalFile}" ` +
                `-filter_complex "[1:a][2:a]amerge=inputs=2[a]" ` +
                `-map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest "${finalOutputPath}"`;

            await execAsync(mergeCmd);

            // 4. Add to Database
            // We need to determine the fileUrl and locationId if targetPath matches a storage location
            const locations = await prisma.storageLocation.findMany();
            const matchedLocation = locations.find(loc => targetPath.startsWith(loc.path));
            
            let fileUrl = finalOutputPath;
            let relativePath = path.relative(matchedLocation?.path || process.cwd(), finalOutputPath);
            let locationId = matchedLocation?.id || null;

            await prisma.song.create({
                data: {
                    title: title,
                    artist: artist,
                    fileUrl: fileUrl,
                    filePath: relativePath,
                    locationId: locationId,
                    language: category,
                    active: true
                }
            });

            revalidatePath("/admin/songs");
            console.log(`[Maker] Success! Saved to ${finalOutputPath}`);
            
            return { success: true, path: finalOutputPath };

        } catch (err: any) {
            console.error(`[Maker] Error:`, err);
            return { success: false, error: err.message };
        } finally {
            // Cleanup temp files
            try {
                // fs.rmSync(tempDir, { recursive: true, force: true });
            } catch (e) {}
        }
    });
}
