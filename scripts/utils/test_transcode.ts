
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import prisma from "./lib/prisma";
import fs from "fs";

if (ffmpegPath) {
    ffmpeg.setFfmpegPath(ffmpegPath);
    console.log("Set FFmpeg path:", ffmpegPath);
}

async function test() {
    const song = await prisma.song.findUnique({ where: { id: 2 } });
    if (!song || !song.fileUrl) {
        console.error("Song 2 not found");
        return;
    }

    console.log("Source:", song.fileUrl);
    const outputPath = "./test_output.mp4";

    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

    ffmpeg(song.fileUrl)
        .format('mp4')
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions([
            '-movflags frag_keyframe+empty_moov',
            '-preset ultrafast',
            '-crf 28'
        ])
        .on('start', (cmd) => console.log("Started:", cmd))
        .on('stderr', (err) => console.log("Stderr:", err))
        .on('error', (err) => console.error("Error:", err))
        .on('end', () => console.log("Success! File creates at", outputPath))
        .save(outputPath);
}

test();
