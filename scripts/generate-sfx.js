/**
 * Generate minimal SFX placeholder WAV files for karaoke system.
 * These are simple sine-wave tones with varying patterns.
 * Replace with professional audio files for production use.
 */

const fs = require('fs');
const path = require('path');

const SFX_DIR = path.join(__dirname, '..', 'public', 'sfx');

// Ensure directory exists
if (!fs.existsSync(SFX_DIR)) {
    fs.mkdirSync(SFX_DIR, { recursive: true });
}

// Helper: Generate WAV file from samples
function createWav(samples, sampleRate = 44100) {
    const numSamples = samples.length;
    const dataSize = numSamples * 2; // 16-bit = 2 bytes per sample
    const fileSize = 44 + dataSize;

    const buffer = Buffer.alloc(fileSize);

    // RIFF header
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(fileSize - 8, 4);
    buffer.write('WAVE', 8);

    // fmt  chunk
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16);       // chunk size
    buffer.writeUInt16LE(1, 20);        // PCM format
    buffer.writeUInt16LE(1, 22);        // mono
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
    buffer.writeUInt16LE(2, 32);        // block align
    buffer.writeUInt16LE(16, 34);       // bits per sample

    // data chunk
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);

    for (let i = 0; i < numSamples; i++) {
        const val = Math.max(-1, Math.min(1, samples[i]));
        buffer.writeInt16LE(Math.floor(val * 32767), 44 + i * 2);
    }

    return buffer;
}

// Generate patterns
function generateApplause(duration = 2.0, sampleRate = 44100) {
    const samples = [];
    const total = Math.floor(duration * sampleRate);
    for (let i = 0; i < total; i++) {
        const t = i / sampleRate;
        // White noise shaped with envelope
        const envelope = t < 0.3 ? t / 0.3 : (duration - t) / (duration - 0.3);
        const noise = (Math.random() * 2 - 1) * 0.6;
        // Add some resonance to make it less harsh
        const resonance = Math.sin(2 * Math.PI * 200 * t) * 0.1 + Math.sin(2 * Math.PI * 400 * t) * 0.05;
        samples.push((noise + resonance) * Math.max(0, envelope));
    }
    return samples;
}

function generateCheer(duration = 1.5, sampleRate = 44100) {
    const samples = [];
    const total = Math.floor(duration * sampleRate);
    for (let i = 0; i < total; i++) {
        const t = i / sampleRate;
        const envelope = t < 0.2 ? t / 0.2 : Math.exp(-(t - 0.2) * 2);
        // Mix of noise and harmonics for a horn-like cheer
        const noise = (Math.random() * 2 - 1) * 0.3;
        const tone1 = Math.sin(2 * Math.PI * 523 * t) * 0.3; // C5
        const tone2 = Math.sin(2 * Math.PI * 659 * t) * 0.2; // E5
        const tone3 = Math.sin(2 * Math.PI * 784 * t) * 0.15; // G5
        samples.push((noise + tone1 + tone2 + tone3) * Math.max(0, envelope));
    }
    return samples;
}

function generateBoo(duration = 1.5, sampleRate = 44100) {
    const samples = [];
    const total = Math.floor(duration * sampleRate);
    for (let i = 0; i < total; i++) {
        const t = i / sampleRate;
        const envelope = t < 0.1 ? t / 0.1 : Math.exp(-(t - 0.1) * 1.5);
        // Low frequency descending tone
        const freq = 200 - t * 80;
        const tone = Math.sin(2 * Math.PI * freq * t) * 0.5;
        const noise = (Math.random() * 2 - 1) * 0.2;
        samples.push((tone + noise) * Math.max(0, envelope));
    }
    return samples;
}

function generateDrumroll(duration = 2.0, sampleRate = 44100) {
    const samples = [];
    const total = Math.floor(duration * sampleRate);
    const hitsPerSecond = 20;
    for (let i = 0; i < total; i++) {
        const t = i / sampleRate;
        const globalEnvelope = t < 0.5 ? t / 0.5 : 1.0;
        // Individual drum hit
        const hitPhase = (t * hitsPerSecond) % 1;
        const hitEnvelope = hitPhase < 0.1 ? Math.exp(-hitPhase * 30) : 0;
        // Drum = low thump + noise transient
        const thump = Math.sin(2 * Math.PI * 120 * t) * hitEnvelope * 0.4;
        const transient = (Math.random() * 2 - 1) * hitEnvelope * 0.3;
        samples.push((thump + transient) * globalEnvelope);
    }
    return samples;
}

function generateTadaa(duration = 1.5, sampleRate = 44100) {
    const samples = [];
    const total = Math.floor(duration * sampleRate);
    for (let i = 0; i < total; i++) {
        const t = i / sampleRate;
        // Rising fanfare
        const envelope = t < 0.1 ? t / 0.1 : (t > duration - 0.3 ? (duration - t) / 0.3 : 1.0);
        // Major chord progression
        const f1 = t < 0.5 ? 262 : 330; // C4 → E4
        const f2 = t < 0.5 ? 330 : 392; // E4 → G4
        const f3 = t < 0.5 ? 392 : 523; // G4 → C5
        const tone1 = Math.sin(2 * Math.PI * f1 * t) * 0.3;
        const tone2 = Math.sin(2 * Math.PI * f2 * t) * 0.25;
        const tone3 = Math.sin(2 * Math.PI * f3 * t) * 0.2;
        // Add shimmer
        const shimmer = Math.sin(2 * Math.PI * 880 * t) * 0.05 * Math.sin(2 * Math.PI * 4 * t);
        samples.push((tone1 + tone2 + tone3 + shimmer) * Math.max(0, envelope));
    }
    return samples;
}

// Generate and save all SFX
const sfxFiles = {
    'applause.wav': generateApplause(),
    'cheer.wav': generateCheer(),
    'boo.wav': generateBoo(),
    'drumroll.wav': generateDrumroll(),
    'score.wav': generateTadaa(),
};

for (const [filename, samples] of Object.entries(sfxFiles)) {
    const wavBuffer = createWav(samples);
    const filepath = path.join(SFX_DIR, filename);
    fs.writeFileSync(filepath, wavBuffer);
    console.log(`✅ Generated: ${filename} (${(wavBuffer.length / 1024).toFixed(1)} KB)`);
}

console.log(`\n🎵 All SFX files generated in: ${SFX_DIR}`);
console.log('💡 Replace with professional audio files for production quality.');
