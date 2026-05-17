const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const fs = require('fs/promises');
const path = require('path');
const { generateReportHTML } = require('./reports/html-generator');
// Using shared logger implicitly passed or fallback, but we can also use the module directly if we want consistency.
// However, the class currently accepts a logger. We will defaults to console if not provided, but the socket server passes one.

const PUPPETEER_ARGS = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-accelerated-2d-canvas',
    '--no-first-run',
    '--no-zygote',
    '--disable-extensions',
    '--disable-gpu'
];

class WhatsAppService {
    constructor(io, logFn) {
        this.io = io;
        this.log = logFn || console.log;
        this.client = null;
        this.status = 'DISCONNECTED';
        this.qrCode = null;
    }

    async initialize(retryCount = 0, customClientId = null) {
        this.updateStatus('INITIALIZING');
        this.log(`[WAService] Initializing... (Attempt ${retryCount + 1})`);

        // Use custom ID if provided (for hard resets), otherwise default or existing
        this.currentClientId = customClientId || this.currentClientId || 'admin-bot';

        try {
            this.client = new Client({
                authStrategy: new LocalAuth({ clientId: this.currentClientId }),
                puppeteer: {
                    headless: true,
                    args: PUPPETEER_ARGS
                },
                webVersionCache: {
                    type: 'none'
                }
            });

            this.setupListeners();

            // Race condition: If initialize takes too long (stuck), we should retry or fail
            const initPromise = this.client.initialize();
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Initialization Timeout")), 45000)); // 45s timeout

            await Promise.race([initPromise, timeoutPromise]);

            this.startHealthCheck();

        } catch (e) {
            this.log(`[WAService] Init Failed: ${e.message}`);
            this.updateStatus('ERROR: ' + e.message);
            this.qrCode = null; // Clear QR on error

            if ((e.message.includes('Target closed') || e.message.includes('session') || e.message.includes('Timeout')) && retryCount < 3) {
                this.log('[WAService] Auto-recovering in 3s...');
                await this.fullyDestroy();
                await new Promise(r => setTimeout(r, 3000));
                return this.initialize(retryCount + 1);
            }
        }
    }

    startHealthCheck() {
        if (this.healthCheckInterval) clearInterval(this.healthCheckInterval);
        this.healthCheckInterval = setInterval(async () => {
            if (this.client) {
                try {
                    // 1. Try to get actual state
                    // Set a timeout for getState because if browser hangs, this await hangs forever
                    const statePromise = this.client.getState();
                    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("State Timeout")), 5000));

                    const state = await Promise.race([statePromise, timeoutPromise]);

                    // this.log(`[WAService] Health Check: Client State = ${state}, Internal Status = ${this.status}`);
                    this.consecutiveHealthFailures = 0; // Reset on success

                    if (state === 'CONNECTED' && this.status !== 'CONNECTED') {
                        this.log('[WAService] Correcting Status Drift -> CONNECTED');
                        this.updateStatus('CONNECTED');
                        this.qrCode = null;
                        this.io.emit('admin-wa-qr', null);
                    }
                    else if (state === 'UNPAIRED' && this.status === 'CONNECTED') {
                        this.log('[WAService] Correcting Status Drift -> DISCONNECTED (Unpaired)');
                        this.updateStatus('DISCONNECTED');
                    }
                } catch (e) {
                    // this.log(`[WAService] Health Check Error: ${e.message}`);
                    this.consecutiveHealthFailures = (this.consecutiveHealthFailures || 0) + 1;

                    if (this.consecutiveHealthFailures >= 3) {
                        this.log('[WAService] Client unresponsive for 3 checks. Force Restarting...');
                        this.consecutiveHealthFailures = 0;
                        await this.fullyDestroy();
                        this.initialize();
                    }
                }
            }
        }, 60000); // Check every 60s
    }

    setupListeners() {
        this.client.on('qr', (qr) => {
            if (!this.qrCode) this.log('[WAService] QR Received');
            this.qrCode = qr;
            this.updateStatus('SCAN_QR');
            this.io.emit('admin-wa-qr', qr);
        });

        this.client.on('ready', () => {
            this.log('[WAService] EVENT: READY! Session is active.');
            this.updateStatus('CONNECTED');
            this.qrCode = null;
            this.io.emit('admin-wa-qr', null); // Explicitly clear QR on client
            this.retryCount = 0; // Reset retries on successful connection
        });

        this.client.on('active', () => {
            this.log('[WAService] Authenticated');
            this.updateStatus('AUTHENTICATED');
        });

        this.client.on('disconnected', async (reason) => {
            this.log(`[WAService] Disconnected: ${reason}`);
            this.updateStatus('DISCONNECTED');
            this.qrCode = null;

            // Auto-reconnect
            this.log('[WAService] Attempting auto-reconnect in 5s...');
            await this.fullyDestroy();
            setTimeout(() => {
                this.initialize();
            }, 5000);
        });

        // Auth failure
        this.client.on('auth_failure', async (msg) => {
            this.log(`[WAService] Auth Failure: ${msg}`);
            this.updateStatus('AUTH_FAILURE');
            // Do not auto-reconnect immediately on auth failure to avoid loops, 
            // but maybe restart session?
            // Best to wait for manual intervention or hard reset.
        });
    }

    updateStatus(status) {
        this.status = status;
        this.io.emit('admin-wa-status', status);
    }

    async sendMessage(number, message) {
        if (!this.client || this.status !== 'CONNECTED') throw new Error('WA Client not ready');

        // Clean number
        let cleanNumber = number.replace(/\D/g, '');
        if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.slice(1);
        if (!cleanNumber.endsWith('@c.us')) cleanNumber += '@c.us';

        return this.client.sendMessage(cleanNumber, message);
    }

    async sendPdfReport(number, reportData) {
        if (!this.client || this.status !== 'CONNECTED') throw new Error('WA Client not ready');

        let cleanNumber = number.replace(/\D/g, '');
        if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.slice(1);

        try {
            const id = await this.client.getNumberId(cleanNumber);
            if (!id) throw new Error('Number not registered');
            const target = id._serialized;

            const html = generateReportHTML(reportData);

            // Use internal browser
            const browser = this.client.pupBrowser;
            if (!browser) throw new Error('Puppeteer browser not found');

            const page = await browser.newPage();
            await page.setContent(html);

            const tempDir = path.join(__dirname, '..', 'temp_pdf'); // Use parent/temp_pdf
            await fs.mkdir(tempDir, { recursive: true });

            const crypto = require('crypto');
            const uniqueId = crypto.randomUUID();
            const filename = `Laporan_Shift_${reportData.shift ? reportData.shift.id.slice(-6) : 'Unknown'}_${uniqueId}.pdf`;
            const filePath = path.join(tempDir, filename);

            await page.pdf({ path: filePath, format: 'A4' });
            await page.close();

            const media = MessageMedia.fromFilePath(filePath);

            // Send as document
            await this.client.sendMessage(target, media, {
                sendMediaAsDocument: true,
                linkPreview: false,
                caption: "Shift Report",
                sendSeen: false // Bypass potential 'markedUnread' error
            });

            await fs.unlink(filePath).catch(e => console.error(e)); // Cleanup
            return true;

        } catch (e) {
            this.log(`[WAService] PDF Send Error: ${e.message}`);
            throw e;
        }
    }

    async sendPdfReportBroadcast(numbers, reportData) {
        if (!this.client || this.status !== 'CONNECTED') throw new Error('WA Client not ready');

        try {
            const html = generateReportHTML(reportData);

            // Use internal browser
            const browser = this.client.pupBrowser;
            if (!browser) throw new Error('Puppeteer browser not found');

            const page = await browser.newPage();
            await page.setContent(html);

            const tempDir = path.join(__dirname, '..', 'temp_pdf');
            await fs.mkdir(tempDir, { recursive: true });

            const crypto = require('crypto');
            const uniqueId = crypto.randomUUID();
            const filename = `Laporan_Shift_${reportData.shift ? reportData.shift.id.slice(-6) : 'Unknown'}_${uniqueId}.pdf`;
            const filePath = path.join(tempDir, filename);

            await page.pdf({ path: filePath, format: 'A4' });
            await page.close();

            this.log(`[WAService] PDF Generated: ${filePath}`);

            const media = MessageMedia.fromFilePath(filePath);
            let successCount = 0;

            // Deduplicate numbers
            const uniqueNumbers = [...new Set(numbers)];

            for (let number of uniqueNumbers) {
                let cleanNumber = number.replace(/\D/g, '');
                if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.slice(1);

                try {
                    const id = await this.client.getNumberId(cleanNumber);
                    if (id) {
                        try {
                            // Send PDF directly using client.sendMessage (more reliable)
                            this.log(`[WAService] Attempting to send media to ${cleanNumber}...`);

                            await this.client.sendMessage(id._serialized, media, {
                                sendMediaAsDocument: true,
                                linkPreview: false,
                                caption: "Shift Report",
                                sendSeen: false // Bypass potential 'markedUnread' error
                            });

                            successCount++;
                            this.log(`[WAService] PDF Sent to ${cleanNumber}`);
                        } catch (sendErr) {
                            this.log(`[WAService] Media Send error for ${cleanNumber}: ${sendErr.message}`);
                        }

                        // Small delay between numbers
                        await new Promise(r => setTimeout(r, 2000));
                    } else {
                        this.log(`[WAService] Skipped ${cleanNumber}: Not registered`);
                    }
                } catch (sendErr) {
                    this.log(`[WAService] Failed to send to ${cleanNumber}: ${sendErr.message}`);
                }
            }

            // Cleanup
            await fs.unlink(filePath).catch(e => console.error(e));

            return successCount;

        } catch (e) {
            this.log(`[WAService] PDF Broadcast Error: ${e.message}`);
            throw e;
        }
    }

    async logout() {
        if (this.client) {
            await this.client.logout();
            await this.fullyDestroy();
        }
    }

    async fullyDestroy() {
        if (this.client) {
            try {
                // Race destroy with timeout to ensure we don't hang if pupBrowser is zombie
                const destroyPromise = this.client.destroy();
                const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 5000));
                await Promise.race([destroyPromise, timeoutPromise]);
            } catch (e) {
                this.log(`[WAService] Destroy Error (Ignored): ${e.message}`);
            }
            this.client = null;
        }
        this.status = 'DISCONNECTED';
        this.qrCode = null;
        this.io.emit('admin-wa-status', 'DISCONNECTED');
    }
}

module.exports = WhatsAppService;
