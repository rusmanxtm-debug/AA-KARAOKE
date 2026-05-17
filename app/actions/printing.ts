"use server";

import prisma from "@/lib/prisma";
import { formatKitchenTicket, sendToPrinter } from "@/lib/printer";
import { getCurrentUser } from "@/lib/session-helper";

export async function printOrderToKitchen(orderId: string) {
    console.log(`[Printing] Helper called for Order ${orderId}`);

    const user = await getCurrentUser();
    const cashierName = user?.name || "Admin";

    // 1. Fetch Order Data
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
            session: { include: { room: true } },
            items: {
                include: { product: true }
            }
        }
    });

    if (!order) {
        console.error(`[Printing] Order ${orderId} not found`);
        return;
    }

    // 2. Fetch Printer Configurations
    const printers = await prisma.printer.findMany();
    if (printers.length === 0) {
        console.log("[Printing] No printers configured");
        return;
    }

    // 3. Map Categories to Printers
    // Format: { "FOOD": "192.168.1.50", "BEVERAGE": "192.168.1.51" }
    const printerMap: Record<string, string> = {};
    const printerNames: Record<string, string> = {};

    printers.forEach(p => {
        if (!p.categories) return;
        const cats = p.categories.split(',');
        cats.forEach(c => {
            const cleanCat = c.trim().toUpperCase();
            if (cleanCat) {
                printerMap[cleanCat] = p.ipAddress;
                printerNames[cleanCat] = p.name;
            }
        });
    });

    // 4. Group Items by Destination Printer IP
    const printJobs: Record<string, { printerName: string, items: any[] }> = {};

    order.items.forEach(item => {
        const category = item.product.category || ""; // e.g. "FOOD", "BEVERAGE"
        // Normalize category by trimming whitespace and converting to uppercase for exact robust matching
        const normCat = category.trim().toUpperCase();

        // Match specific category, fallback to 'OTHER', 'DEFAULT', or the first configured printer to ensure no waitstaff preparation ticket is ever lost
        const targetIp = printerMap[normCat] || printerMap["OTHER"] || printerMap["DEFAULT"] || printers[0]?.ipAddress;
        const targetPrinterName = printerNames[normCat] || printerNames["OTHER"] || printerNames["DEFAULT"] || printers[0]?.name || "Kitchen";

        if (targetIp) {
            if (!printJobs[targetIp]) {
                printJobs[targetIp] = {
                    printerName: targetPrinterName,
                    items: []
                };
            }
            printJobs[targetIp].items.push({
                qty: item.qty,
                name: item.product.name,
                notes: "" // Notes not yet in schema per item, maybe add later
            });
        } else {
            console.log(`[Printing] No printer assigned for category ${category} (Item: ${item.product.name})`);
        }
    });

    // 5. Execute Print Jobs
    const roomName = order.session?.room?.name || "Direct Order";
    const guestName = order.session?.guestName || "Guest";

    for (const [ip, job] of Object.entries(printJobs)) {
        try {
            console.log(`[Printing] Sending ${job.items.length} items to ${job.printerName} (${ip})...`);

            const buffer = formatKitchenTicket(
                job.printerName, // Title on ticket
                roomName,
                guestName,
                job.items,
                cashierName
            );

            await sendToPrinter(ip, 9100, buffer);
            console.log(`[Printing] Success: ${job.printerName}`);
        } catch (e) {
            console.error(`[Printing] Failed to print to ${ip}:`, e);
        }
    }
}
