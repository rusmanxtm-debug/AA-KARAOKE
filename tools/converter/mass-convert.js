const { PrismaClient } = require('@prisma/client');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const prisma = new PrismaClient();

// Konfigurasi
const LEGACY_FORMATS = ['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts'];
const CONCURRENCY_LIMIT = 12; // Jumlah core yang digunakan bersamaan

// Path FFmpeg
const isWindows = os.platform() === 'win32';
const binaryName = isWindows ? 'ffmpeg.exe' : 'ffmpeg';
let ffmpegBinary = path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static', binaryName);
if (!fs.existsSync(ffmpegBinary)) {
    ffmpegBinary = 'ffmpeg'; // Fallback to system ffmpeg
}

// Helper: Cek ukuran file
function getFileSize(filePath) {
    try {
        return fs.statSync(filePath).size;
    } catch (e) {
        return 0;
    }
}

// Helper: Eksekusi FFmpeg
async function convertToMp4(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        const args = [
            '-i', inputPath,
            '-vcodec', 'libx264',
            '-acodec', 'libmp3lame',
            '-ab', '128k',
            '-ac', '2',
            '-preset', 'ultrafast', // Sangat cepat
            '-crf', '24', // Kualitas seimbang, ukuran file lebih kecil
            '-vf', 'yadif,format=yuv420p',
            '-profile:v', 'baseline',
            '-level', '3.0',
            '-movflags', '+faststart',
            '-threads', '1', // 1 thread per file, karena kita jalankan 12 file bersamaan (total 12 thread)
            '-y', // Force overwrite
            outputPath
        ];

        const proc = execFile(ffmpegBinary, args, { maxBuffer: 50 * 1024 * 1024 });
        
        proc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg error code ${code}`));
        });
        proc.on('error', reject);
    });
}

// Helper: Cari lokasi asli file dari database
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

// Helper: Queue Parallel Eksekusi
async function runWithConcurrency(tasks, limit) {
    const results = [];
    const executing = new Set();
    
    for (const task of tasks) {
        const p = Promise.resolve().then(() => task());
        results.push(p);
        executing.add(p);
        const clean = () => executing.delete(p);
        p.then(clean).catch(clean);
        if (executing.size >= limit) {
            await Promise.race(executing);
        }
    }
    return Promise.all(results);
}

// Statistik Global
let stats = {
    total: 0,
    success: 0,
    failed: 0,
    skipped: 0
};

async function main() {
    const targetDir = process.argv[2] ? path.resolve(process.argv[2]) : null;

    console.log('======================================================');
    console.log('🚀 AA KARAOKE - MASS CONVERTER (MULTI-CORE)');
    console.log(`💻 Menggunakan ${CONCURRENCY_LIMIT} CPU Cores secara paralel`);
    if (targetDir) {
        console.log(`📁 Target Folder : ${targetDir}`);
    } else {
        console.log(`📁 Target Folder : SELURUH DATABASE`);
    }
    console.log('======================================================\n');

    console.log('⏳ Membaca database...');
    const allSongs = await prisma.song.findMany({ include: { location: true } });
    
    // Filter lagu yang formatnya BUKAN mp4 dan berada di dalam targetDir (jika ada)
    const toConvert = allSongs.filter(song => {
        const ext = path.extname(song.fileUrl).toLowerCase();
        if (!LEGACY_FORMATS.includes(ext)) return false;

        if (targetDir) {
            const p = resolvePath(song);
            if (!p) return false;
            // Hanya ambil lagu yang lokasinya berada di dalam targetDir
            if (!p.toLowerCase().startsWith(targetDir.toLowerCase())) return false;
        }

        return true;
    });

    stats.total = toConvert.length;

    stats.skipped = allSongs.length - toConvert.length;

    console.log(`✅ ${stats.skipped} lagu sudah berformat MP4 (Dilewati)`);
    console.log(`⚠️  ${stats.total} lagu format lama perlu dikonversi\n`);

    if (stats.total === 0) {
        console.log('Semua database sudah bersih dan berformat MP4!');
        process.exit(0);
    }

    let processedCount = 0;

    // Siapkan fungsi task untuk setiap lagu
    const tasks = toConvert.map(song => async () => {
        const inputPath = resolvePath(song);
        if (!inputPath) {
            console.log(`[!] File tidak ditemukan: ${song.title}`);
            stats.failed++;
            processedCount++;
            return;
        }

        const ext = path.extname(inputPath);
        const outputPath = inputPath.replace(new RegExp(`${ext}$`, 'i'), '.mp4');

        try {
            // Konversi
            await convertToMp4(inputPath, outputPath);
            
            // Verifikasi hasil
            const newSize = getFileSize(outputPath);
            if (newSize > 0) {
                // HAPUS FILE LAMA AGAR PENYIMPANAN TIDAK PENUH
                fs.unlinkSync(inputPath);

                // Update Database
                await prisma.song.update({
                    where: { id: song.id },
                    data: {
                        fileUrl: song.fileUrl.replace(new RegExp(`${ext}$`, 'i'), '.mp4'),
                        filePath: song.filePath ? song.filePath.replace(new RegExp(`${ext}$`, 'i'), '.mp4') : null
                    }
                });

                stats.success++;
                processedCount++;
                console.log(`[${processedCount}/${stats.total}] ✅ Berhasil & Ditimpa: ${song.title}`);
            } else {
                throw new Error("File output MP4 korup atau 0 bytes");
            }
        } catch (err) {
            stats.failed++;
            processedCount++;
            console.log(`[${processedCount}/${stats.total}] ❌ Gagal: ${song.title} - ${err.message}`);
            // Hapus file mp4 yang gagal/korup
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        }
    });

    console.log(`\n🔥 MEMULAI KONVERSI MASAL (${CONCURRENCY_LIMIT} PARALEL)...\n`);
    const startTime = Date.now();

    await runWithConcurrency(tasks, CONCURRENCY_LIMIT);

    const timeTaken = ((Date.now() - startTime) / 1000 / 60).toFixed(2);

    console.log('\n======================================================');
    console.log('🎉 KONVERSI SELESAI!');
    console.log(`⏱️  Waktu Proses : ${timeTaken} menit`);
    console.log(`✅ Berhasil     : ${stats.success}`);
    console.log(`❌ Gagal        : ${stats.failed}`);
    console.log(`⏭️  Dilewati     : ${stats.skipped} (Sudah MP4)`);
    console.log('======================================================\n');
    
    await prisma.$disconnect();
    process.exit(0);
}

main().catch(async err => {
    console.error('\n[FATAL ERROR]', err);
    await prisma.$disconnect();
    process.exit(1);
});
