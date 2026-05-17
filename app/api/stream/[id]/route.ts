
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import { PassThrough, Readable } from "stream";

import os from "os";

// Configure FFmpeg to use the static binary with explicit path for Next.js
const isWindows = os.platform() === 'win32';
const binaryName = isWindows ? 'ffmpeg.exe' : 'ffmpeg';

let ffmpegBinary = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', binaryName);
if (!fs.existsSync(ffmpegBinary)) {
    const altPath = path.join(process.cwd(), '..', '..', 'node_modules', 'ffmpeg-static', binaryName);
    if (fs.existsSync(altPath)) {
        ffmpegBinary = altPath;
    } else if (ffmpegPath) {
        ffmpegBinary = ffmpegPath;
    }
}

if (fs.existsSync(ffmpegBinary)) {
    ffmpeg.setFfmpegPath(ffmpegBinary);
    console.log(`[Stream] Set FFmpeg path to: ${ffmpegBinary}`);
} else {
    console.error(`[Stream] FFmpeg binary not found at ${ffmpegBinary} or fallback`);
}

// ─────────────────────────────────────────────────────────────────────────────
// PRIORITY 1: FFmpeg Concurrency Limiter
// Prevents CPU overload when many rooms play MPG/MKV simultaneously.
// Max 4 concurrent transcoding processes (adjust based on server CPU cores).
// ─────────────────────────────────────────────────────────────────────────────
let activeTranscodes = 0;
const MAX_CONCURRENT_TRANSCODES = 15;

// Helper to convert Node stream to Web stream (for Next.js App Router compatibility)
function nodeStreamToWebStream(nodeStream: Readable) {
    return new ReadableStream({
        start(controller) {
            nodeStream.on('data', (chunk) => controller.enqueue(chunk));
            nodeStream.on('end', () => controller.close());
            nodeStream.on('error', (err) => controller.error(err));
        },
        cancel() {
            nodeStream.destroy();
        }
    });
}

// Helper for logging
function logDebug(msg: string) {
    const logPath = path.join(process.cwd(), 'stream-debug.log');
    const timestamp = new Date().toISOString();
    try {
        fs.appendFileSync(logPath, `[${timestamp}] ${msg}\n`);
    } catch (_) { /* ignore log errors */ }
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    const songId = parseInt(params.id);
    if (isNaN(songId)) return new NextResponse("Invalid ID", { status: 400 });

    const song = await prisma.song.findUnique({
        where: { id: songId },
        include: { location: true }
    });
    if (!song || !song.fileUrl) return new NextResponse("Song not found", { status: 404 });

    let filePath = song.fileUrl;
    logDebug(`Request for song ${songId}, path: ${filePath}`);

    // Try multiple paths to find the file
    if (!fs.existsSync(filePath)) {
        let found = false;

        // Option 1: If song has a location and filePath, construct full path
        if (song.location && song.filePath) {
            const locationPath = path.join(song.location.path, song.filePath);
            if (fs.existsSync(locationPath)) {
                filePath = locationPath;
                found = true;
                logDebug(`Resolved from storage location: ${filePath}`);
            }
        }

        // Option 2: Try public folder for relative paths (e.g. /songs/...)
        if (!found) {
            const publicPath = path.join(process.cwd(), "public", filePath.startsWith("/") ? filePath.slice(1) : filePath);
            if (fs.existsSync(publicPath)) {
                filePath = publicPath;
                found = true;
                logDebug(`Resolved relative path to: ${filePath}`);
            }
        }

        // Option 3: Check if it's just a filename and search in common locations
        if (!found && song.filePath) {
            const publicSongsPath = path.join(process.cwd(), "public", "songs", song.filePath);
            if (fs.existsSync(publicSongsPath)) {
                filePath = publicSongsPath;
                found = true;
                logDebug(`Found in public/songs: ${filePath}`);
            }
        }

        if (!found) {
            // Option 4: Decode URL if it contains %20 etc
            const decodedPath = decodeURIComponent(filePath);
            if (decodedPath !== filePath) {
                const publicPath = path.join(process.cwd(), "public", decodedPath.startsWith("/") ? decodedPath.slice(1) : decodedPath);
                if (fs.existsSync(publicPath)) {
                    filePath = publicPath;
                    found = true;
                    logDebug(`Resolved decoded path to: ${filePath}`);
                }
            }
        }

        if (!found) {
            logDebug(`File not found: ${filePath}`);
            return new NextResponse("File not found on server", { status: 404 });
        }
    }

    const fileSize = fs.statSync(filePath).size;
    const ext = path.extname(filePath).toLowerCase();
    logDebug(`File exists, size: ${fileSize}, ext: ${ext}`);

    // Force transcoding for legacy formats to ensure maximum compatibility (H.264)
    // We skip transcoding for .mp4 and .mp3 files as they are generally supported directly.
    const isLegacy = ['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts', '.webm'].includes(ext);
    const needsTranscoding = isLegacy;

    if (needsTranscoding) {
        // ─────────────────────────────────────────────────────────────────────
        // CONCURRENCY CHECK: Reject if server is already at max capacity.
        // This prevents CPU overload when many rooms play legacy formats.
        // ─────────────────────────────────────────────────────────────────────
        if (activeTranscodes >= MAX_CONCURRENT_TRANSCODES) {
            logDebug(`[LIMIT] Rejected transcode for song ${songId} — at max capacity (${activeTranscodes}/${MAX_CONCURRENT_TRANSCODES})`);
            return new NextResponse(
                JSON.stringify({ error: "Server busy", message: "Too many rooms are transcoding simultaneously. Please retry in a moment." }),
                {
                    status: 503,
                    headers: {
                        "Content-Type": "application/json",
                        "Retry-After": "5",
                        "Access-Control-Allow-Origin": "*",
                    }
                }
            );
        }

        activeTranscodes++;
        logDebug(`Transcoding ${ext} to MP4/H.264 [${activeTranscodes}/${MAX_CONCURRENT_TRANSCODES} active]`);

        const nodeStream = new PassThrough();

        // ── Single unified cleanup — prevents double-release ─────────
        let released = false;
        const release = () => {
            if (released) return;
            released = true;
            activeTranscodes = Math.max(0, activeTranscodes - 1);
            logDebug(`Transcode slot released [${activeTranscodes}/${MAX_CONCURRENT_TRANSCODES} active]`);
        };

        const webStream = new ReadableStream({
            start(controller) {
                nodeStream.on('data', (chunk) => {
                    try { controller.enqueue(chunk); } catch (_) {}
                });
                nodeStream.on('end', () => {
                    try { controller.close(); } catch (_) {}
                    release();
                });
                nodeStream.on('error', (err) => {
                    try { controller.error(err); } catch (_) {}
                    release();
                });
            },
            cancel() {
                // Client disconnected (skipped song, closed tab, etc.)
                nodeStream.destroy();
                try { (ffmpegCommand as any).kill('SIGKILL'); } catch (_) {}
                release();
            }
        });

        const ffmpegCommand = ffmpeg(filePath)
            .format('mp4')
            .videoCodec('libx264')
            .audioCodec('aac')
            .outputOptions([
                '-movflags frag_keyframe+empty_moov+default_base_moof',
                '-preset ultrafast',
                '-crf 28',
                '-pix_fmt yuv420p',
                '-r 30',
                '-ar 44100',
                '-profile:v baseline',
                '-level 3.0',
                '-tune zerolatency'
            ])
            .on('start', (cmd: string) => logDebug('FFmpeg: ' + cmd))
            .on('error', (err: any) => {
                logDebug('FFmpeg error: ' + err.message);
                nodeStream.end();
                release();
            })
            .on('end', () => {
                logDebug('Transcoding finished');
            })
            .pipe(nodeStream, { end: true });

        return new NextResponse(webStream as any, {
            status: 200,
            headers: {
                "Content-Type": "video/mp4",
                "Accept-Ranges": "bytes",
                "X-Content-Type-Options": "nosniff",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, OPTIONS",
            },
        });

    } else {
        // Direct stream for supported files (MP4, WEBM)
        console.log(`[Stream] Direct streaming ${ext}`);
        
        if (fileSize === 0) {
            console.log(`[Stream] File size is 0, returning 416 to wait for data (downloading in background)`);
            return new NextResponse(null, {
                status: 416,
                headers: {
                    "Content-Range": `bytes */0`,
                    "Access-Control-Allow-Origin": "*",
                }
            });
        }

        const range = req.headers.get("range");

        if (range) {
            const parts = range.replace(/bytes=/, "").split("-");
            const start = parseInt(parts[0], 10) || 0;
            const end = parts[1] ? parseInt(parts[1], 10) : Math.max(0, fileSize - 1);
            
            if (start > end || start >= fileSize) {
                 return new NextResponse(null, {
                     status: 416,
                     headers: {
                         "Content-Range": `bytes */${fileSize}`,
                         "Access-Control-Allow-Origin": "*",
                     }
                 });
            }

            const chunksize = (end - start) + 1;
            const file = fs.createReadStream(filePath, { start, end });
            const webStream = nodeStreamToWebStream(file);

            const contentType = ext === '.mp3' ? 'audio/mpeg' : 
                              ext === '.webm' ? 'video/webm' : 'video/mp4';
            const headers = {
                "Content-Range": `bytes ${start}-${end}/${fileSize}`,
                "Accept-Ranges": "bytes",
                "Content-Length": chunksize.toString(),
                "Content-Type": contentType,
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, OPTIONS",
            };

            return new NextResponse(webStream as any, { status: 206, headers });
        } else {
            const contentType = ext === '.mp3' ? 'audio/mpeg' : 
                              ext === '.webm' ? 'video/webm' : 'video/mp4';
            const headers = {
                "Content-Length": fileSize.toString(),
                "Content-Type": contentType,
                "Accept-Ranges": "bytes",
                "X-Content-Type-Options": "nosniff",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, OPTIONS",
            };
            const file = fs.createReadStream(filePath);
            const webStream = nodeStreamToWebStream(file);
            return new NextResponse(webStream as any, { status: 200, headers });
        }
    }
}

export async function OPTIONS() {
    return new NextResponse(null, {
        status: 204,
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Range",
            "Access-Control-Max-Age": "86400",
        },
    });
}
