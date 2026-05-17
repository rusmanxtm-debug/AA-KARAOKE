/**
 * printHandler.ts
 * Centralized print utility — extracted from kasir/client.tsx handlePrint()
 * Supports: Browser, RawBT WebSocket, LAN (server-side), Android Native, Fully Kiosk
 */

import type { ReceiptData } from "@/types/receipt";
import { generateEscPosReceipt } from "@/app/(dashboard)/kasir/shift/print-receipt-helper";
import { printToLAN } from "@/app/actions/printer";

export type PrintMode = "BROWSER" | "RAWBT" | "LAN" | "ANDROID_NATIVE" | "FULLY_KIOSK" | "NONE";

export type PrintSettings = {
    printer_type?: PrintMode | string;
    printer_address?: string;
    paper_size?: string;
    storeName?: string;
    storeAddress?: string;
    storePhone?: string;
    [key: string]: string | undefined;
};

type PrintResult = { success: boolean; message?: string };

// ─── Browser Print ─────────────────────────────────────────────────────────────

function printBrowser(htmlContent: string): PrintResult {
    const printWindow = window.open("", "", "width=400,height=600");
    if (!printWindow) return { success: false, message: "Popup blocked" };
    printWindow.document.write(`
        <html>
            <head>
                <title>Receipt</title>
                <style>
                    body { font-family: monospace; padding: 0; margin: 0; font-size: 14px; width: 100%; }
                    .text-center { text-align: center; }
                    .flex { display: flex; justify-content: space-between; }
                    .font-bold { font-weight: bold; }
                    .mb-4 { margin-bottom: 1rem; }
                    .border-b { border-bottom: 2px dashed #000; }
                    .pb-4 { padding-bottom: 1rem; }
                    button { display: none; }
                    @media print { @page { margin: 0; } body { margin: 0; padding: 5px; } }
                </style>
            </head>
            <body>
                <div style="width:100%;padding:5px;">${htmlContent}</div>
                <script>window.onload=function(){window.print();window.close();}<\/script>
            </body>
        </html>
    `);
    printWindow.document.close();
    return { success: true };
}

// ─── RawBT WebSocket Print ─────────────────────────────────────────────────────

function printRawBT(receiptData: ReceiptData, settings: PrintSettings): PrintResult {
    const base64Data = generateEscPosReceipt(receiptData, settings);
    if (!base64Data || base64Data.length === 0) {
        return { success: false, message: "Data struk kosong" };
    }

    let wsAddr = settings.printer_address || "ws://localhost:40213";
    if (!wsAddr.startsWith("ws://")) {
        wsAddr = /^\d+$/.test(wsAddr) ? `ws://localhost:${wsAddr}` : `ws://${wsAddr}`;
    }

    const ws = new WebSocket(wsAddr);
    ws.onopen = () => {
        ws.send(JSON.stringify({ base64: base64Data, file: "receipt.bin" }));
        setTimeout(() => { if (ws.readyState === WebSocket.OPEN) ws.close(); }, 5000);
    };
    ws.onerror = () => {
        const port = wsAddr.split(":").pop()?.replace(/\D/g, "") || "?";
        alert(`Gagal koneksi RawBT (port: ${port}). Cek WS API Server.`);
    };
    return { success: true };
}

// ─── Android Native Bluetooth Print ───────────────────────────────────────────

function printAndroidNative(receiptData: ReceiptData, settings: PrintSettings): PrintResult {
    const mac = settings.printer_address;
    if (!mac) return { success: false, message: "Bluetooth MAC Address belum diset. Buka Settings → Printer." };

    const base64Data = generateEscPosReceipt(receiptData, settings);
    const androidBridge = (window as Window & { AndroidPrint?: { printBase64: (mac: string, data: string) => void } }).AndroidPrint;

    if (!androidBridge) {
        return { success: false, message: "Interface Android Native tidak ditemukan. Gunakan aplikasi Android khusus." };
    }
    androidBridge.printBase64(mac, base64Data);
    return { success: true };
}

// ─── Fully Kiosk Print ────────────────────────────────────────────────────────

function printFullyKiosk(htmlContent: string): PrintResult {
    const fully = (window as Window & { fully?: { printHtml: (html: string) => void } }).fully;
    if (!fully) return { success: false, message: "Fully Kiosk interface not found" };
    try {
        fully.printHtml(htmlContent);
        return { success: true };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Unknown error";
        return { success: false, message: `Fully Kiosk Print Error: ${msg}` };
    }
}

// ─── LAN Print (server-side, async) ───────────────────────────────────────────

export async function printLAN(
    receiptData: ReceiptData,
    settings: PrintSettings
): Promise<PrintResult> {
    const ip = settings.printer_address;
    if (!ip) return { success: false, message: "IP Printer LAN belum diset" };

    const base64Data = generateEscPosReceipt(receiptData, settings);
    if (!base64Data || base64Data.length === 0) {
        return { success: false, message: "Data struk kosong" };
    }

    try {
        const result = await printToLAN(ip, 9100, base64Data);
        return { success: result.success, message: result.message };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Print error";
        return { success: false, message: msg };
    }
}

// ─── Main Dispatcher ──────────────────────────────────────────────────────────

/**
 * Dispatch a print job based on configured printer type.
 * Returns a Promise<PrintResult> for all modes (LAN is async, others resolve synchronously).
 */
export async function handlePrint(
    printerType: PrintMode | string,
    receiptData: ReceiptData,
    settings: PrintSettings,
    htmlContent: string = ""
): Promise<PrintResult> {
    switch (printerType) {
        case "FULLY_KIOSK":
            return printFullyKiosk(htmlContent);
        case "RAWBT":
            return printRawBT(receiptData, settings);
        case "ANDROID_NATIVE":
            return printAndroidNative(receiptData, settings);
        case "LAN":
            return printLAN(receiptData, settings);
        case "BROWSER":
        default:
            return printBrowser(htmlContent);
    }
}
