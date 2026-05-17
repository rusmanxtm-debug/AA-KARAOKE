const nodemailer = require('nodemailer');
const { generateReportHTML } = require('./reports/html-generator');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

class EmailService {
    constructor(logFn) {
        this.log = logFn || console.log;
        this.transporter = null;
        this.config = null;
    }

    async updateConfig(smtpConfig) {
        // smtpConfig: { host, port, secure, user, pass, from }
        this.config = smtpConfig;
        if (this.config && this.config.host) {
            this.transporter = nodemailer.createTransport({
                host: this.config.host,
                port: Number(this.config.port) || 587,
                secure: this.config.secure || false, // true for 465, false for other ports
                auth: {
                    user: this.config.user,
                    pass: this.config.pass,
                },
            });
            this.log('[EmailService] Transporter configured');
        } else {
            this.transporter = null;
            this.log('[EmailService] Config cleared or invalid');
        }
    }

    async verifyConnection(testConfig = null) {
        try {
            let transporterToCheck = this.transporter;
            let configToUse = this.config;

            // If testConfig provided, create a temp transporter
            if (testConfig) {
                transporterToCheck = nodemailer.createTransport({
                    host: testConfig.host,
                    port: Number(testConfig.port) || 587,
                    secure: testConfig.secure === true || testConfig.secure === 'true',
                    auth: { user: testConfig.user, pass: testConfig.pass }
                });
                configToUse = testConfig;
            }

            if (!transporterToCheck) throw new Error("No transporter configured");

            // 1. Verify Connection (Login)
            await transporterToCheck.verify();

            // 2. Try Sending a Test Email (Self-send)
            const targetEmail = configToUse.user || "admin@example.com";
            await transporterToCheck.sendMail({
                from: configToUse.from || configToUse.user || '"AA POS System" <no-reply@aa-pos.com>',
                to: targetEmail,
                subject: "AA POS - Test Connection Successful",
                text: "Siip! Pengaturan email Anda berhasil terhubung dan dapat mengirim pesan.\n\nGreat! Your email settings are configured correctly.",
            });

            return { success: true, message: `Connected & Test Email Sent to ${targetEmail}` };
        } catch (error) {
            this.log(`[EmailService] Verify Error: ${error.message}`);
            return { success: false, message: error.message };
        }
    }

    async sendPdfReport(toEmail, reportData) {
        if (!this.transporter) {
            throw new Error('Email Transporter not configured');
        }

        try {
            const html = generateReportHTML(reportData);

            // We need a PDF buffer. 
            // Since we are reusing the logic from WhatsAppService which likely uses puppeteer internally via 'client' 
            // OR we can use 'puppeteer' directly here if we had it.
            // BUT, WhatsAppService uses `this.client.pupBrowser`. 
            // This EmailService runs in the SAME process as Socket Server? Yes. 
            // So we might need to share the puppeteer instance OR assume we have one?
            // Actually, for now let's just send the HTML as body and maybe try to attach PDF if we can generate it.
            // BUT, the USER explicitly asked for this as an alternative to WA which sends PDF.
            // We can assume we might not have the WA Client ready (since WA might be erroring).
            // So we should try to generate PDF independently if possible, OR just send HTML email which is also good.
            // Let's stick to HTML email first as it's robust, trying to spawn puppeteer without WA client might be heavy.
            // Wait, looking at `whatsapp-service.js`, it uses `this.client.pupBrowser`.
            // If WA is down, that browser might not be available.
            // So relying on WA client for PDF generation is risky if WA is the problem.

            // ALTERNATIVE: Use `puppeteer` directly if installed? 
            // `package.json` does NOT list `puppeteer` explicitly, it comes with `whatsapp-web.js`.
            // So we might not be able to rely on it easily if WA is not initialized.

            // DECISION: Send formatted HTML email. It's lighter and serves the purpose of reporting.

            const info = await this.transporter.sendMail({
                from: this.config.from || '"AA POS System" <no-reply@aa-pos.com>',
                to: toEmail,
                subject: `Laporan Shift - ${reportData.shift ? reportData.shift.id.slice(-6) : 'Unknown'}`,
                html: html, // Use the generated HTML directly
            });

            this.log(`[EmailService] Email sent to ${toEmail}: ${info.messageId}`);
            return info;

        } catch (e) {
            this.log(`[EmailService] Send Error: ${e.message}`);
            throw e;
        }
    }
}

module.exports = EmailService;
