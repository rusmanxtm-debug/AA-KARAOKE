import net from 'net';

// ESC/POS Constants
const ESC = '\x1b';
const GS = '\x1d';
const LF = '\x0a';

/**
 * Basic ESC/POS Command Builder
 */
class ReceiptBuilder {
    private buffer: Buffer[];

    constructor() {
        this.buffer = [];
        this.reset();
    }

    reset() {
        this.writeBytes([0x1b, 0x40]); // Initialize
        return this;
    }

    private writeBytes(bytes: number[]) {
        this.buffer.push(Buffer.from(bytes));
    }

    private writeString(text: string) {
        // Simple encoding, assume ASCII compatible or UTF-8 if printer supports
        this.buffer.push(Buffer.from(text));
    }

    text(text: string) {
        this.writeString(text);
        return this;
    }

    textLine(text: string) {
        this.writeString(text + LF);
        return this;
    }

    feed(lines: number = 1) {
        for (let i = 0; i < lines; i++) {
            this.writeString(LF);
        }
        return this;
    }

    align(align: 'left' | 'center' | 'right') {
        const n = align === 'left' ? 0 : align === 'center' ? 1 : 2;
        this.writeBytes([0x1b, 0x61, n]);
        return this;
    }

    bold(enable: boolean) {
        this.writeBytes([0x1b, 0x45, enable ? 1 : 0]);
        return this;
    }

    size(width: number, height: number) {
        // 0-7 for width and height (GS ! n)
        // We actally use GS ! n where n = (height << 4) | width
        // But simpler command is GS ! n
        const n = ((height & 0x7) << 4) | (width & 0x7);
        this.writeBytes([0x1d, 0x21, n]);
        return this;
    }

    cut() {
        this.feed(3);
        this.writeBytes([0x1d, 0x56, 66, 0]); // Cut request
        return this;
    }

    toBuffer() {
        return Buffer.concat(this.buffer);
    }
}

/**
 * Send data to Network Printer
 */
export async function sendToPrinter(ip: string, port: number = 9100, data: Buffer): Promise<void> {
    return new Promise((resolve, reject) => {
        const client = new net.Socket();

        client.setTimeout(3000); // 3s timeout

        client.connect(port, ip, () => {
            client.write(data, (err) => {
                if (err) {
                    client.destroy();
                    reject(err);
                } else {
                    client.end(); // Close after write
                    resolve();
                }
            });
        });

        client.on('error', (err) => {
            console.error(`Printer Error (${ip}):`, err.message);
            client.destroy();
            reject(err);
        });

        client.on('timeout', () => {
            console.error(`Printer Timeout (${ip})`);
            client.destroy();
            reject(new Error('Connection timed out'));
        });
    });
}

/**
 * Format a Kitchen/Bar Ticket
 */
export function formatKitchenTicket(
    categoryName: string,
    tableName: string,
    guestName: string,
    items: { qty: number, name: string, notes?: string }[],
    userName?: string
): Buffer {
    const builder = new ReceiptBuilder();

    builder
        .reset()
        .align('center')
        .size(1, 1).bold(true).textLine(categoryName.toUpperCase())
        .size(0, 0).textLine('--------------------------------')
        .align('left').bold(false)
        .textLine(`Room: ${tableName}`)
        .textLine(`Guest: ${guestName || 'Shared'}`)
        .textLine(`Time: ${new Date().toLocaleTimeString('id-ID')}`)
        .textLine('--------------------------------')
        .feed(1);

    items.forEach(item => {
        builder.size(0, 1).bold(true) // Double height for better readability
            .text(`${item.qty} x ${item.name}`)
            .size(0, 0) // Reset size
            .textLine(""); // End line

        if (item.notes) {
            builder.bold(false).textLine(`   Note: ${item.notes}`);
        }
    });

    if (userName) {
        builder
            .feed(1)
            .align('center')
            .size(0, 1) // Double height
            .bold(true)
            .textLine(userName.toUpperCase())
            .size(0, 0) // Reset size
            .bold(false);
    }

    builder
        .feed(2)
        .cut();

    return builder.toBuffer();
}
