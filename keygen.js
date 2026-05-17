const readline = require('readline');

const crypto = require('crypto');
const SECRET_KEY = "AA_KARAOKE_LIC_KEY_SECRET_2026";
const ALGORITHM = 'aes-256-ctr';

// Standalone Generate Function
function generateKey(machineId, maxRooms) {
    const data = {
        machineId,
        maxRooms: parseInt(maxRooms),
        activeUntil: null // No expiry for now
    };

    const text = JSON.stringify(data);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, crypto.scryptSync(SECRET_KEY, 'salt', 32), iv);
    const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);

    return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

console.log("=== AA KARAOKE LICENSE GENERATOR ===");

rl.question('Enter Client Machine ID: ', (machineId) => {
    rl.question('Enter Max Rooms: ', (maxRooms) => {
        const key = generateKey(machineId, maxRooms);
        console.log("\nGenerated License Key:");
        console.log("---------------------------------------------------");
        console.log(key);
        console.log("---------------------------------------------------");
        rl.close();
    });
});
