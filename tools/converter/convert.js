
const { PrismaClient } = require('@prisma/client');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');

const prisma = new PrismaClient();

// Config
const LEGACY_FORMATS = ['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts'];
const isWindows = os.platform() === 'win32';
const binaryName = isWindows ? 'ffmpeg.exe' : 'ffmpeg';

let ffmpegBinary = path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static', binaryName);
if (!fs.existsSync(ffmpegBinary)) {
    ffmpegBinary = 'ffmpeg';
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Helper to get metadata using FFmpeg
async function getMetadata(inputPath) {
    return new Promise((resolve) => {
        // We use -f ffmetadata to get a clean text output of metadata
        execFile(ffmpegBinary, ['-i', inputPath, '-f', 'ffmetadata', '-'], (error, stdout, stderr) => {
            const metadata = {};
            if (stdout) {
                const lines = stdout.split('\n');
                lines.forEach(line => {
                    const [key, ...value] = line.split('=');
                    if (key && value.length > 0) {
                        metadata[key.toLowerCase().trim()] = value.join('=').trim();
                    }
                });
            }
            // FFmpeg often puts info in stderr too
            if (stderr) {
                const titleMatch = stderr.match(/title\s*:\s*(.*)/i);
                const artistMatch = stderr.match(/artist\s*:\s*(.*)/i);
                if (titleMatch && !metadata.title) metadata.title = titleMatch[1].trim();
                if (artistMatch && !metadata.artist) metadata.artist = artistMatch[1].trim();
            }
            resolve(metadata);
        });
    });
}

async function convertToMp4(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        const args = [
            '-i', inputPath,
            '-vcodec', 'libx264',
            '-acodec', 'libmp3lame', // Gunakan MP3 karena lebih universal untuk TV lama
            '-ab', '128k',
            '-ac', '2',              // Paksa Stereo
            '-preset', 'ultrafast',
            '-crf', '24',            // Sedikit turunkan kualitas agar bitrate tidak terlalu loncat
            '-vf', 'yadif,format=yuv420p', // Deinterlace + fix pixel format
            '-profile:v', 'baseline',
            '-level', '3.0',
            '-movflags', '+faststart',
            '-threads', '1',          // Gunakan 1 thread per proses agar tidak membebani CPU berlebihan
            '-y',
            outputPath
        ];

        const proc = execFile(ffmpegBinary, args);
        proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`Exit code ${code}`)));
        proc.on('error', reject);
    });
}

function resolvePath(song) {
    if (song.location && song.filePath) {
        const p = path.join(song.location.path, song.filePath);
        if (fs.existsSync(p)) return p;
    }
    if (fs.existsSync(song.fileUrl)) return song.fileUrl;
    const pub = path.join(__dirname, '..', '..', 'public', song.fileUrl.startsWith('/') ? song.fileUrl.slice(1) : song.fileUrl);
    if (fs.existsSync(pub)) return pub;
    return null;
}

async function main() {
    console.log('\n--- AA Karaoke Song Converter (Metadata Test Mode) ---');
    
    const allSongs = await prisma.song.findMany({ include: { location: true } });
    const toConvert = allSongs.filter(s => LEGACY_FORMATS.includes(path.extname(s.fileUrl).toLowerCase()));

    if (toConvert.length === 0) {
        console.log('Semua lagu sudah MP4.');
        process.exit(0);
    }

    // Skip the first 10 we already did, and take the next 10
    const START_INDEX = 10;
    const LIMIT = 10;
    const processList = toConvert.slice(START_INDEX, START_INDEX + LIMIT);

    console.log(`Mengambil 10 lagu berikutnya (urutan ${START_INDEX + 1} - ${START_INDEX + LIMIT})...`);
    
    for (const song of processList) {
        const input = resolvePath(song);
        if (!input) {
            console.log(`[!] File tidak ditemukan: ${song.title}`);
            continue;
        }

        console.log(`\n--------------------------------------------------`);
        console.log(`[DB Title ] : ${song.title}`);
        console.log(`[DB Artist] : ${song.artist}`);
        console.log(`[Filename ] : ${path.basename(input)}`);
        
        // Cek Metadata
        const meta = await getMetadata(input);
        console.log(`[Meta Title] : ${meta.title || '(Tidak ada metadata)'}`);
        console.log(`[Meta Artist]: ${meta.artist || '(Tidak ada metadata)'}`);

        const output = input.replace(/\.[^.]+$/, '.mp4');
        
        // Untuk tes ini, kita tanya satu per satu atau otomatis?
        // User ingin "tes", jadi kita tampilkan saja infonya lalu konversi.
        
        try {
            console.log(`... Sedang mengkonversi ke MP4 & Menghapus file asli ...`);
            await convertToMp4(input, output);
            
            if (fs.existsSync(output) && fs.statSync(output).size > 0) {
                fs.unlinkSync(input);
                await prisma.song.update({
                    where: { id: song.id },
                    data: {
                        fileUrl: song.fileUrl.replace(/\.[^.]+$/, '.mp4'),
                        filePath: song.filePath ? song.filePath.replace(/\.[^.]+$/, '.mp4') : null
                    }
                });
                console.log(`   [Sukses] Berhasil.`);
            }
        } catch (err) {
            console.error(`   [Gagal] ${err.message}`);
        }
    }

    console.log('\nTes Metadata 10 lagu selesai.');
    prisma.$disconnect();
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
