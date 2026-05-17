/**
 * Mega-Optimizer for AA Karaoke
 * Target: 27,000+ songs, 12 CPU cores.
 * Output: Optimized H.264 MP4 (Overwrites original)
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// --- CONFIGURATION ---
const SCAN_DIRECTORIES = ['D:\\Local1', 'D:\\Local2', 'D:\\Local3'];
const FFMPEG_PATH = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const CONCURRENT_WORKERS = 2; // Process 2 songs at a time
const LOG_FILE = 'C:\\AA_KARAOKE_DEPLOY\\Project_Source\\public\\tv\\optimize-status.json';
const THREADS_PER_SONG = 4; // Use 4 cores per song (Total 8 cores used)

let stats = {
    totalFound: 0,
    processed: 0,
    success: 0,
    failed: 0,
    skipped: 0,
    startTime: Date.now(),
    currentFiles: []
};

function saveStats() {
    fs.writeFileSync(LOG_FILE, JSON.stringify(stats, null, 2));
}

async function start() {
    console.log('=== AA KARAOKE MEGA OPTIMIZER ===');
    console.log(`Scanning: ${SCAN_DIRECTORIES.join(', ')}`);
    console.log(`Parallel Workers: ${CONCURRENT_WORKERS}`);

    const allFiles = [];
    for (const dir of SCAN_DIRECTORIES) {
        if (fs.existsSync(dir)) {
            console.log(`Cleaning up old temp files in ${dir}...`);
            cleanupTempFiles(dir);
            scanDir(dir, allFiles);
        }
    }

    stats.totalFound = allFiles.length;
    console.log(`Found ${allFiles.length} files to process.`);
    saveStats();

    // Split files into chunks for workers
    const workers = [];
    for (let i = 0; i < CONCURRENT_WORKERS; i++) {
        workers.push(worker(allFiles));
    }

    await Promise.all(workers);
    console.log('=== MEGA OPTIMIZATION COMPLETE ===');
    saveStats();
}

function scanDir(dir, fileList) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        try {
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                scanDir(fullPath, fileList);
            } else {
                const ext = path.extname(file).toLowerCase();
                if (['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts', '.mp4', '.webm'].includes(ext)) {
                    // Check if it's our own temp file
                    if (file.endsWith('_temp_opt.mp4')) continue;

                    fileList.push(fullPath);
                }
            }
        } catch (e) {
            console.error(`Error scanning ${fullPath}: ${e.message}`);
        }
    }
}

function cleanupTempFiles(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            cleanupTempFiles(fullPath);
        } else if (file.endsWith('_temp_opt.mp4')) {
            console.log(`[CLEANUP] Removing orphaned temp: ${file}`);
            fs.unlinkSync(fullPath);
        }
    }
}

async function worker(fileList) {
    while (fileList.length > 0) {
        const inputPath = fileList.shift();
        if (!inputPath) break;

        const ext = path.extname(inputPath);
        const dir = path.dirname(inputPath);
        const baseName = path.basename(inputPath, ext);
        const tempPath = path.join(dir, `${baseName}_temp_opt.mp4`);
        const finalPath = path.join(dir, `${baseName}.mp4`);

        // Skip if it's our own temp file
        if (inputPath.endsWith('_temp_opt.mp4')) continue;

        stats.currentFiles.push(baseName);
        saveStats();

        try {
            const codec = await getCodec(inputPath);
            const isMp4 = ext === '.mp4';
            
            if (isMp4 && (codec === 'h264' || codec === 'avc1')) {
                console.log(`[FAST] ${baseName} (Already H.264, applying Faststart)`);
                await remux(inputPath, tempPath);
            } else {
                console.log(`[CONVERT] ${baseName} (Codec: ${codec}, converting to H.264)`);
                await convert(inputPath, tempPath);
            }
            
            // Success: Remove original and rename temp
            if (fs.existsSync(inputPath)) {
                fs.unlinkSync(inputPath);
            }
            if (fs.existsSync(tempPath)) {
                fs.renameSync(tempPath, finalPath);
            }
            
            stats.success++;
            console.log(`[OK] ${baseName}`);
        } catch (err) {
            stats.failed++;
            console.error(`[FAIL] ${baseName}: ${err.message}`);
            if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); // Cleanup temp
        }

        stats.processed++;
        stats.currentFiles = stats.currentFiles.filter(f => f !== baseName);
        if (stats.processed % 10 === 0) saveStats();
    }
}

function getCodec(input) {
    return new Promise((resolve) => {
        const proc = spawn(FFMPEG_PATH, ['-i', input, '-hide_banner']);
        let output = '';
        proc.stderr.on('data', (data) => output += data.toString());
        proc.on('close', () => {
            const match = output.match(/Video: (\w+)/);
            resolve(match ? match[1].toLowerCase() : 'unknown');
        });
    });
}

function remux(input, output) {
    return new Promise((resolve, reject) => {
        const args = [
            '-y', '-i', input,
            '-c', 'copy', 
            '-movflags', '+faststart',
            output
        ];
        const proc = spawn(FFMPEG_PATH, args);
        proc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Remux failed with code ${code}`));
        });
        proc.on('error', (err) => reject(err));
    });
}

function convert(input, output) {
    return new Promise((resolve, reject) => {
        const args = [
            '-y', '-i', input,
            '-c:v', 'libx264', '-profile:v', 'baseline', '-level', '3.0',
            '-preset', 'ultrafast', '-crf', '28',
            '-vf', 'scale=-2:720',
            '-c:a', 'aac', '-b:a', '128k', '-ar', '44100',
            '-movflags', '+faststart',
            '-threads', THREADS_PER_SONG.toString(), 
            output
        ];

        const proc = spawn(FFMPEG_PATH, args);
        proc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Exit code ${code}`));
        });
        proc.on('error', (err) => reject(err));
    });
}

start().catch(console.error);
