const { PrismaClient } = require('@prisma/client');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const prisma = new PrismaClient();

// Paths
const FFMPEG_PATH = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const OUTPUT_DIR = 'D:\\LAGU_OPTIMIZED';

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function optimizeAll() {
    console.log('--- AA Karaoke Song Optimizer ---');
    console.log('Target: Convert all songs to lightweight H.264 MP4 for 1GB RAM TVs.');
    
    const songs = await prisma.song.findMany();
    console.log(`Found ${songs.length} songs in database.`);

    for (let i = 0; i < songs.length; i++) {
        const song = songs[i];
        const inputPath = song.fileUrl;
        
        if (!inputPath || !fs.existsSync(inputPath)) {
            console.log(`[SKIP] File not found for: ${song.title} (${inputPath})`);
            continue;
        }

        const fileName = path.basename(inputPath, path.extname(inputPath)) + '.mp4';
        const outputPath = path.join(OUTPUT_DIR, fileName);

        console.log(`[${i+1}/${songs.length}] Optimizing: ${song.title}...`);
        
        try {
            await convertToMp4(inputPath, outputPath);
            
            // Update database
            const updated = await prisma.song.update({
                where: { id: song.id },
                data: { 
                    fileUrl: outputPath,
                    filePath: fileName 
                }
            });

            // Sync to Meilisearch
            try {
                await syncToMeili(updated);
                console.log(`   -> SUCCESS: Saved and Synced.`);
            } catch (meiliErr) {
                console.warn(`   -> WARNING: Saved but Meili Sync failed: ${meiliErr.message}`);
            }
        } catch (err) {
            console.error(`   -> FAILED: ${err.message}`);
        }
    }
}

async function syncToMeili(song) {
    const MEILI_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
    const MEILI_KEY = process.env.MEILISEARCH_KEY || '';
    
    const headers = { 'Content-Type': 'application/json' };
    if (MEILI_KEY) headers['Authorization'] = `Bearer ${MEILI_KEY}`;

    const res = await fetch(`${MEILI_HOST}/indexes/songs/documents`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify([song])
    });

    if (!res.ok) throw new Error(`Meilisearch status ${res.status}`);
}

function convertToMp4(input, output) {
    return new Promise((resolve, reject) => {
        // Optimized for Low-End TV (H.264 Baseline, 720p, Low Bitrate)
        const args = [
            '-y',
            '-i', input,
            '-c:v', 'libx264',
            '-profile:v', 'baseline',
            '-level', '3.0',
            '-preset', 'veryfast',
            '-crf', '28',
            '-vf', 'scale=-2:720', // Scale to 720p height, keep aspect
            '-c:a', 'aac',
            '-b:a', '128k',
            '-ar', '44100',
            '-movflags', '+faststart', // Important for web streaming
            output
        ];

        const proc = spawn(FFMPEG_PATH, args);
        
        proc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg exited with code ${code}`));
        });

        proc.on('error', (err) => reject(err));
    });
}

optimizeAll().catch(e => {
    console.error(e);
    process.exit(1);
});
