'use server';

import net from 'net';

export async function printToLAN(ipAddress: string, port: number = 9100, dataBase64: string) {
    if (!ipAddress) {
        return { success: false, message: "Printer IP Address is missing" };
    }

    return new Promise<{ success: boolean; message: string }>((resolve) => {
        const client = new net.Socket();

        // Timeout handling (3 seconds)
        client.setTimeout(3000, () => {
            client.destroy();
            resolve({ success: false, message: "Connection timed out" });
        });

        client.connect(port, ipAddress, () => {
            // Connection success
            // Decode Base64 back to Buffer
            const buffer = Buffer.from(dataBase64, 'base64');

            client.write(buffer, (err) => {
                if (err) {
                    client.destroy();
                    resolve({ success: false, message: "Failed to write data: " + err.message });
                } else {
                    client.end(); // Close after writing
                    resolve({ success: true, message: "Printed successfully" });
                }
            });
        });

        client.on('error', (err) => {
            client.destroy();
            resolve({ success: false, message: "Connection error: " + err.message });
        });
    });
}
