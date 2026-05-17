"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "./audit";
import os from "os";

export async function getServerLocalIp() {
    const interfaces = os.networkInterfaces();
    const results: string[] = [];

    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]!) {
            // Skip internal and non-IPv4
            if ("IPv4" !== iface.family || iface.internal) {
                continue;
            }
            results.push(iface.address);
        }
    }

    // Heuristic: specific priority for 192.168.x.x (common Home/Office LAN)
    const lanIp = results.find(ip => ip.startsWith('192.168.'));
    if (lanIp) return lanIp;

    // Next priority: 10.x.x.x or 172.16-31 (Private networks)
    const privateIp = results.find(ip => ip.startsWith('10.') || (parseInt(ip.split('.')[0]) === 172 && parseInt(ip.split('.')[1]) >= 16 && parseInt(ip.split('.')[1]) <= 31));
    if (privateIp) return privateIp;

    return results[0] || "127.0.0.1";
}

export async function getSettings() {
    const settings = await prisma.systemSetting.findMany();
    // Convert array [{key: 'storeName', value: '...'}] to object {storeName: '...'}
    return settings.reduce((acc, curr) => {
        acc[curr.key] = curr.value;
        return acc;
    }, {} as Record<string, string>);
}

export async function updateSettings(data: Record<string, string>) {
    // Upsert each key
    for (const [key, value] of Object.entries(data)) {
        await prisma.systemSetting.upsert({
            where: { key },
            update: { value: String(value) },
            create: { key, value: String(value) }
        });
    }

    await logActivity("UPDATE_SETTINGS", "Updated system settings", { keys: Object.keys(data) });
    revalidatePath("/admin/settings");
    revalidatePath("/kasir");
    revalidatePath("/kasir/shift");
}

import { getMachineId, verifyLicense } from "@/lib/license";

export async function getLicenseInfo() {
    const machineId = getMachineId();
    const settings = await getSettings();
    const licenseKey = settings.LICENSE_KEY || "";

    const verification = verifyLicense(licenseKey);

    return {
        machineId,
        licenseKey: licenseKey ? "****************" : "", // Masked for safety if sending to client (though key is needed for verification)
        status: verification
    };
}
// ... (existing exports)

export async function clearTransactions() {
    // Determine if user has permission (should be checked in middleware or here with session)
    // For now assuming the caller (admin) has access.

    await prisma.$transaction([
        prisma.orderItem.deleteMany(),
        prisma.order.deleteMany(),
        prisma.roomSession.deleteMany(),
        prisma.booking.deleteMany(),
        prisma.waitlist.deleteMany(),
        prisma.stockMovement.deleteMany(),
        prisma.auditLog.deleteMany(),
        prisma.shift.deleteMany(),
        // Reset Room Status
        prisma.room.updateMany({
            data: { status: "AVAILABLE" }
        })
    ]);

    await logActivity("CLEAR_TRANSACTIONS", "Cleared all transaction data", {});
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/kasir");
}
