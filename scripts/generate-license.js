const crypto = require('crypto');
const machineIdSync = require('node-machine-id').machineIdSync;

const SECRET_KEY = "AA_KARAOKE_LIC_KEY_SECRET_2026";
const ALGORITHM = 'aes-256-ctr';

function generateLicenseKey(data) {
    const text = JSON.stringify(data);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, crypto.scryptSync(SECRET_KEY, 'salt', 32), iv);
    const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);

    return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
}

const args = process.argv.slice(2);
const help = `
Usage: node generate-license.js <MachineID> [MaxRooms] [DurationDays]

Example:
  node generate-license.js 3959-2811-1100 20 365
`;

if (args.length < 1) {
    console.log(help);
    // Try to detect current machine ID for convenience
    try {
        const currentId = machineIdSync(true);
        console.log(`\nCurrent Machine ID: ${currentId}`);
        console.log(`To generate for this machine: node generate-license.js ${currentId}`);
    } catch (e) { }
    process.exit(1);
}

const machineId = args[0];
const maxRooms = parseInt(args[1] || "50");
const days = parseInt(args[2] || "3650"); // Default 10 years

const activeUntil = new Date();
activeUntil.setDate(activeUntil.getDate() + days);

const licenseData = {
    machineId,
    maxRooms,
    activeUntil: activeUntil.toISOString()
};

const key = generateLicenseKey(licenseData);

console.log("\n=== AA KARAOKE LICENSE GENERATOR ===");
console.log("Machine ID :", machineId);
console.log("Max Rooms  :", maxRooms);
console.log("Valid Until:", activeUntil.toISOString().split('T')[0]);
console.log("------------------------------------");
console.log("LICENSE KEY:");
console.log(key);
console.log("------------------------------------");
