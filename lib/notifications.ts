/**
 * Notifications Helper
 * Sentralisasi trigger socket event untuk WhatsApp & Email
 */

const SOCKET_URL = process.env.SOCKET_URL || 'http://localhost:3001';

export async function triggerSocketEvent(event: string, data: any) {
    try {
        await fetch(`${SOCKET_URL}/trigger`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event, data })
        });
    } catch (e) {
        console.error(`[Notification] Failed to trigger ${event}:`, e);
    }
}

export async function sendWAMulticast(numbers: string[], reportData: any) {
    if (numbers.length === 0) return;
    await triggerSocketEvent('system-send-wa-pdf-multicast', { numbers, reportData });
}

export async function sendWAText(number: string, message: string) {
    await triggerSocketEvent('send-text', { number, message });
}

export async function sendEmailReport(email: string, reportData: any, smtpConfig: any) {
    await triggerSocketEvent('system-send-email-report', { email, reportData, smtpConfig });
}
