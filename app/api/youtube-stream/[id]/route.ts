import { NextRequest, NextResponse } from "next/server";
import youtubedl from "youtube-dl-exec";
import path from "path";
import fs from "fs";

const ytdlpPath = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", "yt-dlp.exe");
// @ts-ignore
const ytdl = youtubedl.create ? youtubedl.create(ytdlpPath) : youtubedl;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    const videoId = params.id;

    if (!videoId || videoId.length !== 11) {
        return new NextResponse("Invalid video ID", { status: 400 });
    }

    try {
        const url = `https://www.youtube.com/watch?v=${videoId}`;

        // Use the explicit binary instance
        const ytdlProcess = ytdl.exec(url, {
            format: 'best',
            output: '-',
            noWarnings: true,
            noCheckCertificates: true
        });

        // Convert Node stream to Web stream
        const webStream = new ReadableStream({
            start(controller) {
                if (!ytdlProcess.stdout) {
                    controller.error(new Error("No stdout"));
                    return;
                }

                ytdlProcess.stdout.on('data', (chunk) => {
                    controller.enqueue(chunk);
                });
                ytdlProcess.stdout.on('end', () => {
                    controller.close();
                });
                ytdlProcess.stdout.on('error', (err) => {
                    console.error("YouTube stream error:", err);
                    controller.error(err);
                });
            },
            cancel() {
                try {
                    ytdlProcess.kill();
                } catch(e) {}
            }
        });

        return new NextResponse(webStream, {
            headers: {
                "Content-Type": "video/mp4",
                "Transfer-Encoding": "chunked",
                "Cache-Control": "no-cache",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, OPTIONS",
            }
        });

    } catch (e: any) {
        console.error("YouTube Stream Error:", e);
        return new NextResponse(`Stream Error: ${e.message}`, {
            status: 500,
            headers: {
                "Access-Control-Allow-Origin": "*",
            }
        });
    }
}
