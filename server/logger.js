const fs = require('fs/promises');
const path = require('path');

const LOG_FILE = path.join(__dirname, '..', 'wa-debug.log');

/**
 * Logs a message to both the console and a debug file with a timestamp.
 * @param {string} msg - The message to log.
 */
const logToFile = async (msg) => {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] ${msg}\n`;
    console.log(msg); // Keep stdout
    try {
        await fs.appendFile(LOG_FILE, line);
    } catch (e) {
        console.error('Failed to write log:', e);
    }
};

module.exports = { logToFile };
