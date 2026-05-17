
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const SOURCE_DIR = 'D:\\COBA';
const TARGET_DIR = 'D:\\COBA\\FIXED';

if (!fs.existsSync(TARGET_DIR)) {
    fs.mkdirSync(TARGET_DIR, { recursive: true });
}

const isWindows = os.platform() === 'win32';
const binaryName = isWindows ? 'ffmpeg.exe' : 'ffmpeg';
let ffmpegBinary = path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static', binaryName);
if (!fs.existsSync(ffmpegBinary)) {
    ffmpegBinary = 'ffmpeg';
}

async function convertUltraCompatible(inputPath, outputPath) {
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

        console.log(`  🔄 Memproses: ${path.basename(inputPath)}...`);
        const proc = execFile(ffmpegBinary, args);
        proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`Exit code ${code}`)));
        proc.on('error', reject);
    });
}

async function main() {
    console.log('\n--- Konversi Ulang (Ultra Compatibility Mode) ---');
    console.log(`Sumber: ${SOURCE_DIR}`);
    console.log(`Tujuan: ${TARGET_DIR}\n`);

    const files = fs.readdirSync(SOURCE_DIR);
    const mediaFiles = files.filter(f => f.toLowerCase().endsWith('.mp4') || f.toLowerCase().endsWith('.mpg'));

    if (mediaFiles.length === 0) {
        console.log('Tidak ada file media ditemukan di D:\\COBA');
        return;
    }

    for (const file of mediaFiles) {
        const input = path.join(SOURCE_DIR, file);
        const output = path.join(TARGET_DIR, file.replace(/\.[^.]+$/, '.mp4'));
        
        try {
            await convertUltraCompatible(input, output);
            console.log(`  ✅ Berhasil: ${file}`);
        } catch (err) {
            console.error(`  ❌ Gagal: ${file} - ${err.message}`);
        }
    }

    console.log('\nSelesai! File hasil perbaikan ada di D:\\COBA\\FIXED');
}

main();
