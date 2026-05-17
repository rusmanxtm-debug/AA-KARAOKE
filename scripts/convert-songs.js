/**
 * PRIORITY 3: Batch Conversion Script — MPG/MKV/AVI to MP4
 * 
 * Script ini mengkonversi semua file lagu yang berformat MPG, MKV, atau AVI
 * ke format MP4 (H.264 + AAC) untuk menghilangkan kebutuhan transcoding realtime.
 * 
 * Cara Pakai:
 *   node scripts/convert-songs.js
 * 
 * Opsi:
 *   node scripts/convert-songs.js --dry-run   (hanya tampilkan daftar, tidak konversi)
 *   node scripts/convert-songs.js --limit=10  (konversi maksimal 10 file sekaligus)
 */

const { PrismaClient } = require('@prisma/client');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const prisma = new PrismaClient();

// FFmpeg path
const isWindows = os.platform() === 'win32';
const binaryName = isWindows ? 'ffmpeg.exe' : 'ffmpeg';
let ffmpegBinary = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', binaryName);
if (!fs.existsSync(ffmpegBinary)) {
    ffmpegBinary = 'ffmpeg'; // Fallback to system ffmpeg
}

// Args
const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const limitArg = args.find(a => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1]) : Infinity;

// File formats that need conversion
const LEGACY_FORMATS = ['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts'];

// Convert a single file to MP4
function convertToMp4(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        const args = [
            '-i', inputPath,
            '-vcodec', 'libx264',
            '-acodec', 'aac',
            '-preset', 'fast',
            '-crf', '22',
            '-pix_fmt', 'yuv420p',
            '-profile:v', 'baseline',
            '-level', '3.0',
            '-movflags', '+faststart',
            '-y', // Overwrite output
            outputPath
        ];

        console.log(`  🔄 Converting: ${path.basename(inputPath)}`);
        
        const proc = execFile(ffmpegBinary, args, { maxBuffer: 50 * 1024 * 1024 });

        proc.stderr.on('data', (data) => {
            // Uncomment to debug:
            // process.stdout.write('.');
        });

        proc.on('close', (code) => {
            if (code === 0) {
                resolve();
            } else {
                reject(new Error(`FFmpeg exited with code ${code}`));
            }
        });

        proc.on('error', reject);
    });
}

// Resolve actual file path from song record
function resolveFilePath(song) {
    if (song.location && song.filePath) {
        const p = path.join(song.location.path, song.filePath);
        if (fs.existsSync(p)) return p;
    }
    if (fs.existsSync(song.fileUrl)) return song.fileUrl;
    
    const publicPath = path.join(__dirname, '..', 'public', song.fileUrl.startsWith('/') ? song.fileUrl.slice(1) : song.fileUrl);
    if (fs.existsSync(publicPath)) return publicPath;

    return null;
}

async function main() {
    console.log('');
    console.log('╔═══════════════════════════════════════╗');
    console.log('║  AA Karaoke - Batch Song Converter    ║');
    console.log('╚═══════════════════════════════════════╝');
    console.log('');

    if (isDryRun) {
        console.log('🔍 DRY RUN MODE — tidak ada file yang akan dikonversi\n');
    }

    // Fetch all songs from DB
    const songs = await prisma.song.findMany({
        include: { location: true }
    });

    // Filter songs that need conversion
    const toConvert = songs.filter(song => {
        const ext = path.extname(song.fileUrl).toLowerCase();
        return LEGACY_FORMATS.includes(ext);
    });

    if (toConvert.length === 0) {
        console.log('✅ Semua lagu sudah dalam format MP4. Tidak ada yang perlu dikonversi.');
        await prisma.$disconnect();
        return;
    }

    console.log(`📋 Ditemukan ${toConvert.length} lagu dengan format legacy:\n`);

    let successCount = 0;
    let failCount = 0;
    let skipCount = 0;
    let processedCount = 0;

    for (const song of toConvert) {
        if (processedCount >= limit) {
            console.log(`\n⏸️  Batas --limit=${limit} tercapai. Sisanya bisa dijalankan nanti.`);
            break;
        }

        const ext = path.extname(song.fileUrl).toLowerCase();
        const inputPath = resolveFilePath(song);

        if (!inputPath) {
            console.log(`  ⚠️  [#${song.id}] "${song.title}" — File tidak ditemukan, dilewati`);
            skipCount++;
            continue;
        }

        // Output path: same directory, same name, .mp4 extension
        const outputPath = inputPath.replace(/\.[^.]+$/, '.mp4');

        console.log(`\n[${processedCount + 1}/${Math.min(toConvert.length, limit === Infinity ? toConvert.length : limit)}] ${song.title} — ${song.artist}`);
        console.log(`  📁 Input : ${inputPath}`);
        console.log(`  📁 Output: ${outputPath}`);

        if (isDryRun) {
            processedCount++;
            continue;
        }

        // Skip if output already exists and is larger than 0 bytes
        if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
            console.log(`  ✅ Output sudah ada, memperbarui DB...`);
        } else {
            try {
                await convertToMp4(inputPath, outputPath);
                console.log(`  ✅ Konversi berhasil!`);
            } catch (err) {
                console.error(`  ❌ Konversi gagal: ${err.message}`);
                failCount++;
                processedCount++;
                continue;
            }
        }

        // Update DB to point to new .mp4 file
        try {
            let newFileUrl = outputPath;
            let newFilePath = null;

            if (song.location && song.filePath) {
                // Update filePath only (keep locationId)
                newFilePath = path.basename(outputPath);
                newFileUrl = outputPath; // Keep full path as fileUrl for backward compat
            } else if (song.fileUrl.startsWith('/songs/')) {
                // Was in public/songs, update the relative URL
                newFileUrl = '/songs/' + path.basename(outputPath);
            }

            await prisma.song.update({
                where: { id: song.id },
                data: {
                    fileUrl: newFileUrl,
                    filePath: newFilePath !== null ? newFilePath : song.filePath,
                }
            });
            console.log(`  💾 Database diperbarui`);
            successCount++;
        } catch (dbErr) {
            console.error(`  ⚠️  File terkonversi tapi DB gagal diupdate: ${dbErr.message}`);
            failCount++;
        }

        processedCount++;
    }

    console.log('');
    console.log('═══════════════════════════════════════');
    console.log(`📊 HASIL KONVERSI:`);
    console.log(`   ✅ Berhasil : ${successCount}`);
    console.log(`   ❌ Gagal    : ${failCount}`);
    console.log(`   ⏭️  Dilewati : ${skipCount}`);
    if (isDryRun) {
        console.log(`   📋 Total ditemukan: ${toConvert.length} file`);
    }
    console.log('═══════════════════════════════════════');
    console.log('');

    if (!isDryRun && successCount > 0) {
        console.log('💡 File asli (MPG/MKV) TIDAK dihapus otomatis.');
        console.log('   Setelah memverifikasi lagu berjalan normal,');
        console.log('   Anda bisa hapus file lama secara manual untuk menghemat disk.\n');
    }

    await prisma.$disconnect();
}

main().catch(async (err) => {
    console.error('Fatal error:', err);
    await prisma.$disconnect();
    process.exit(1);
});
