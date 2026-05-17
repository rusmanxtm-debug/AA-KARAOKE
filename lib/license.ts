
import { machineIdSync } from 'node-machine-id';
import crypto from 'crypto';

// Encryption Key (This should be a secret, but for this app it's hardcoded here or ENV)
// We use a simple obfuscation/encryption for the license key.
// In a real scenario, use RSA keys (Server Private Key signs, App Public Key verifies).
// For simplicity here, we use AES.
const SECRET_KEY = "AA_KARAOKE_LIC_KEY_SECRET_2026";
const ALGORITHM = 'aes-256-ctr';

export interface LicenseData {
    machineId: string;
    maxRooms: number;
    maxTables?: number; // Optional separately licensed tables
    activeUntil?: string; // Opt: Expiration date ISO string
}

export function getMachineId(): string {
    try {
        // Return original ID
        return machineIdSync(true); // true = original id (not hashed)
    } catch (e) {
        console.error("Failed to get machine ID", e);
        return "UNKNOWN_ID";
    }
}

export function generateLicenseKey(data: LicenseData): string {
    const text = JSON.stringify(data);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, crypto.scryptSync(SECRET_KEY, 'salt', 32), iv);
    const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);

    // Format: IV:EncryptedContent (Base64)
    return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
}

export function verifyLicense(inputKey: string): { valid: boolean, data?: LicenseData, message?: string } {
    if (!inputKey) return { valid: false, message: "No license key provided" };

    try {
        const textParts = inputKey.split(':');
        if (textParts.length !== 2) return { valid: false, message: "Invalid key format" };

        const iv = Buffer.from(textParts[0], 'hex');
        const encryptedText = Buffer.from(textParts[1], 'hex');

        const decipher = crypto.createDecipheriv(ALGORITHM, crypto.scryptSync(SECRET_KEY, 'salt', 32), iv);
        const decrypted = Buffer.concat([decipher.update(encryptedText), decipher.final()]);

        const data: LicenseData = JSON.parse(decrypted.toString());

        // 1. Check Machine ID
        const currentMachineId = getMachineId();
        if (data.machineId !== currentMachineId) {
            return { valid: false, message: "License is bound to another machine" };
        }

        // 2. Check Expiration (Optional)
        if (data.activeUntil) {
            const expiry = new Date(data.activeUntil);
            if (new Date() > expiry) {
                return { valid: false, message: "License expired" };
            }
        }

        return { valid: true, data };

    } catch (e) {
        // console.error("License verification failed", e);
        return { valid: false, message: "Invalid or corrupted license key" };
    }
}
