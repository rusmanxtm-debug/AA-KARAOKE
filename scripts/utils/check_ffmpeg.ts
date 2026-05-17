
import ffmpegPath from "ffmpeg-static";
import { execFile } from "child_process";
import fs from "fs";

console.log("FFmpeg Path:", ffmpegPath);

if (!ffmpegPath) {
    console.error("FFmpeg path is null!");
    process.exit(1);
}

try {
    fs.accessSync(ffmpegPath, fs.constants.X_OK);
    console.log("Binary is executable.");
} catch (err) {
    console.error("Binary is NOT executable:", err);
    // Try to make it executable
    try {
        fs.chmodSync(ffmpegPath, 0o755);
        console.log("Fixed permissions.");
    } catch (e) {
        console.error("Failed to fix permissions:", e);
    }
}

// Use execFile which handles spaces automatically
execFile(ffmpegPath, ['-version'], (error, stdout, stderr) => {
    if (error) {
        console.error(`Error executing ffmpeg: ${error.message}`);
        return;
    }
    console.log(`FFmpeg Version Output:\n${stdout.split('\n')[0]}`);
});
