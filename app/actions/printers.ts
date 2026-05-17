"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getPrinters() {
    return await prisma.printer.findMany({
        orderBy: { id: "asc" }
    });
}

export async function savePrinter(id: number | null, data: { name: string, ipAddress: string, type: string, categories: string }) {
    if (id) {
        await prisma.printer.update({
            where: { id },
            data
        });
    } else {
        await prisma.printer.create({
            data
        });
    }
    revalidatePath("/admin/printers");
}

export async function deletePrinter(id: number) {
    await prisma.printer.delete({
        where: { id }
    });
    revalidatePath("/admin/printers");
}

export async function testPrint(id: number): Promise<{ success: boolean; message: string }> {
    const printer = await prisma.printer.findUnique({ where: { id } });
    if (!printer) {
        return { success: false, message: "Printer not found" };
    }

    try {
        // Dynamic import to avoid issues with 'net' module on client
        const { sendToPrinter } = await import("@/lib/printer");
        
        // Build test receipt using ESC/POS commands
        const ESC = '\x1b';
        const GS = '\x1d';
        const LF = '\x0a';
        
        const lines: string[] = [];
        
        // Initialize printer
        lines.push(ESC + '@');
        
        // Center align
        lines.push(ESC + 'a' + '\x01');
        
        // Bold + Double size
        lines.push(ESC + 'E' + '\x01');
        lines.push(GS + '!' + '\x11');
        lines.push('TEST PRINT' + LF);
        
        // Reset size, keep bold
        lines.push(GS + '!' + '\x00');
        lines.push('================================' + LF);
        
        // Left align, normal
        lines.push(ESC + 'a' + '\x00');
        lines.push(ESC + 'E' + '\x00');
        
        lines.push(`Printer: ${printer.name}` + LF);
        lines.push(`IP: ${printer.ipAddress}` + LF);
        lines.push(`Type: ${printer.type}` + LF);
        lines.push(`Categories: ${printer.categories || 'None'}` + LF);
        lines.push('--------------------------------' + LF);
        lines.push(`Time: ${new Date().toLocaleString('id-ID')}` + LF);
        lines.push(LF);
        
        // Center align
        lines.push(ESC + 'a' + '\x01');
        lines.push('If you see this message,' + LF);
        lines.push('your printer is working!' + LF);
        lines.push(LF);
        lines.push('================================' + LF);
        lines.push('AA KARWIN SYSTEM' + LF);
        
        // Feed and cut
        lines.push(LF + LF + LF);
        lines.push(GS + 'V' + 'B' + '\x00');
        
        const buffer = Buffer.from(lines.join(''));
        
        await sendToPrinter(printer.ipAddress, 9100, buffer);
        
        return { success: true, message: `Test print sent to ${printer.name}` };
    } catch (error: any) {
        console.error(`[TestPrint] Failed:`, error);
        return { success: false, message: error.message || "Connection failed" };
    }
}
