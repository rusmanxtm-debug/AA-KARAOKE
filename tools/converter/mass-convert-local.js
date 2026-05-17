const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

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

// Helper: Scan direktori secara rekursif (termasuk sub-folder)
function getAllFiles(dirPath, arrayOfFiles) {
    arrayOfFiles = arrayOfFiles || [];
    let files = [];
    
    try {
        files = fs.readdirSync(dirPath);
    } catch (err) {
        // Abaikan folder yang tidak bisa dibaca (misal: permission denied / folder sistem)
        return arrayOfFiles;
    }

    files.forEach(function(file) {
        const fullPath = path.join(dirPath, file);
        try {
            if (fs.statSync(fullPath).isDirectory()) {
                arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
            } else {
                arrayOfFiles.push(fullPath);
            }
        } catch (err) {
            // Abaikan file yang tidak bisa di-stat
        }
    });

    return arrayOfFiles;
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
            '-preset', 'ultrafast',
            '-crf', '24',
            '-vf', 'yadif,format=yuv420p',
            '-profile:v', 'baseline',
            '-level', '3.0',
            '-movflags', '+faststart',
            '-threads', '1',
            '-y',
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
    failed: 0
};

async function main() {
    const targetDir = process.argv[2] ? path.resolve(process.argv[2]) : null;

    console.log('======================================================');
    console.log('🚀 AA KARAOKE - PURE FOLDER CONVERTER (MULTI-CORE)');
    console.log(`💻 Menggunakan ${CONCURRENCY_LIMIT} CPU Cores secara paralel`);
    if (!targetDir) {
        console.error('❌ ERROR: Folder target tidak ditemukan!');
        process.exit(1);
    }
    console.log(`📁 Target Folder : ${targetDir}`);
    console.log('======================================================\n');

    console.log('⏳ Memindai folder (termasuk sub-folder)...');
    
    let allFiles = [];
    try {
        allFiles = getAllFiles(targetDir);
    } catch (e) {
        console.error(`❌ Gagal membaca folder: ${e.message}`);
        process.exit(1);
    }

    // Filter hanya format legacy
    const toConvert = allFiles.filter(file => {
        const ext = path.extname(file).toLowerCase();
        return LEGACY_FORMATS.includes(ext);
    });

    stats.total = toConvert.length;

    console.log(`✅ Ditemukan ${stats.total} file video format lama yang siap dikonversi\n`);

    if (stats.total === 0) {
        console.log('Tidak ada file berekstensi .mpg, .mkv, .avi dll di folder ini!');
        process.exit(0);
    }

    let processedCount = 0;

    // Siapkan fungsi task untuk setiap file
    const tasks = toConvert.map(inputPath => async () => {
        const ext = path.extname(inputPath);
        const outputPath = inputPath.replace(new RegExp(`${ext}$`, 'i'), '.mp4');
        const fileName = path.basename(inputPath);

        try {
            // Konversi
            await convertToMp4(inputPath, outputPath);
            
            // Verifikasi hasil
            const newSize = getFileSize(outputPath);
            if (newSize > 0) {
                // HAPUS FILE LAMA
                fs.unlinkSync(inputPath);

                stats.success++;
                processedCount++;
                console.log(`[${processedCount}/${stats.total}] ✅ Berhasil ditimpa: ${fileName}`);
            } else {
                throw new Error("File output MP4 korup atau 0 bytes");
            }
        } catch (err) {
            stats.failed++;
            processedCount++;
            console.log(`[${processedCount}/${stats.total}] ❌ Gagal: ${fileName} - ${err.message}`);
            // Hapus file mp4 yang gagal/korup
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        }
    });

    console.log(`\n🔥 MEMULAI KONVERSI MASAL (${CONCURRENCY_LIMIT} PARALEL)...\n`);
    const startTime = Date.now();

    await runWithConcurrency(tasks, CONCURRENCY_LIMIT);

    const timeTaken = ((Date.now() - startTime) / 1000 / 60).toFixed(2);

    console.log('\n======================================================');
    console.log('🎉 KONVERSI FOLDER SELESAI!');
    console.log(`⏱️  Waktu Proses : ${timeTaken} menit`);
    console.log(`✅ Berhasil     : ${stats.success} file`);
    console.log(`❌ Gagal        : ${stats.failed} file`);
    console.log('======================================================\n');
    
    process.exit(0);
}

main().catch(err => {
    console.error('\n[FATAL ERROR]', err);
    process.exit(1);
});
