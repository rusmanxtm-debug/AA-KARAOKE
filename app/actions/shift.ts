"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "./audit";
import { getSettings, getRates, getStoreProfile, getAdminNumbers, getSmtpConfig } from "@/lib/settings";
import { calculateItemTax } from "@/lib/tax-calculator";
import { restoreStock } from "@/lib/stock";
import { sendWAMulticast, sendWAText, sendEmailReport } from "@/lib/notifications";
import { getCurrentUser } from "@/lib/session-helper";
import { verifyAdminPin } from "@/lib/auth-verify";
import logger from "@/lib/logger";

// --- Shift Actions ---

export async function getActiveShift() {
    // Branch-aware: only show shifts for current user's branch
    const user = await getCurrentUser();
    const branchFilter: any = { status: "OPEN" };
    if (user.branchId) {
        branchFilter.branchId = user.branchId;
    }

    const shift = await prisma.shift.findFirst({
        where: branchFilter,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });

    if (!shift) return null;

    // 1. Fetch Sessions first to get IDs
    const sessionsQuery = await prisma.roomSession.findMany({
        where: {
            OR: [
                { status: "ACTIVE" },
                { status: "COMPLETED", endTime: { gte: shift.startTime } }
            ]
        },
        select: { id: true }
    });
    const sessionIds = sessionsQuery.map(s => s.id);

    const orders = await prisma.order.findMany({
        where: {
            OR: [
                { createdAt: { gte: shift.startTime } },
                { sessionId: { in: sessionIds } }
            ]
        },
        include: {
            items: { include: { product: true } },
            session: { include: { room: true, member: true } }
        },
        orderBy: { createdAt: "desc" }
    });

    const { taxRate, serviceRate } = await getRates(user.branchId);
    const storeProfile = await getStoreProfile(user.branchId);

    const rates = {
        taxRate: taxRate * 100, // Return as percentage for frontend
        serviceRate: serviceRate * 100
    };

    // 4. Fetch Active/Completed Sessions for this shift
    const sessions = await prisma.roomSession.findMany({
        where: {
            OR: [
                { status: "ACTIVE" },
                {
                    status: "COMPLETED",
                    endTime: { gte: shift.startTime }
                }
            ]
        },
        include: { room: true, orders: true }
    });

    // 5. Fetch CASH payments for this shift
    const paymentTransactions = await prisma.paymentTransaction.findMany({
        where: { shiftId: shift.id, method: "CASH" }
    });
    const cashSales = paymentTransactions.reduce((sum, pt) => sum + pt.amount, 0);

    return { ...shift, orders, sessions, rates, storeProfile, cashSales };
}

export async function isShiftOpen() {
    const active = await getActiveShift();
    return !!active;
}

export async function getShiftHistory() {
    // Branch-aware
    const user = await getCurrentUser();
    const where: any = { status: "CLOSED" };
    if (user.branchId) {
        where.branchId = user.branchId;
    }
    return await prisma.shift.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 10
    });
}

export async function getAllShifts(limit: number = 20, offset: number = 0) {
    const shifts = await prisma.shift.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset
    });

    const count = await prisma.shift.count();

    return { shifts, total: count };
}

export async function getShiftDetails(id: string) {
    const shift = await prisma.shift.findUnique({ where: { id } });
    if (!shift) return null;

    const endTime = shift.endTime || new Date();

    const sessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            endTime: {
                gte: shift.startTime,
                lte: endTime
            }
        },
        include: {
            room: true,
            orders: true
        },
        orderBy: { endTime: "desc" }
    });

    const sessionIds = sessions.map(s => s.id);

    const orders = await prisma.order.findMany({
        where: {
            status: { not: "PENDING" },
            OR: [
                { createdAt: { gte: shift.startTime, lte: endTime } },
                {
                    sessionId: { in: sessionIds }
                }
            ]
        },
        include: {
            session: {
                include: { room: true }
            },
            items: {
                include: { product: true }
            }
        },
        orderBy: { createdAt: "desc" }
    });

    logger.info("Shift", `getShiftDetails: shift=${id}`, { orders: orders.length, sessions: sessions.length });

    // Fetch Rates for Calculation — branch-aware
    const shiftBranchId = shift.branchId || undefined;
    const { taxRate, serviceRate } = await getRates(shiftBranchId);
    const rates = {
        taxRate: taxRate * 100, // Return as percentage
        serviceRate: serviceRate * 100
    };

    return { ...shift, orders, sessions, rates };
}

export async function startShift(cashierName: string, startCash: number) {
    const existingShift = await getActiveShift();
    if (existingShift) {
        throw new Error("A shift is already open. Close it first.");
    }

    // Branch-aware: save branchId from current user
    const user = await getCurrentUser();

    const todayLocal = new Date();
    todayLocal.setHours(0, 0, 0, 0);

    await prisma.shift.create({
        data: {
            cashierName,
            startCash,
            status: "OPEN",
            startTime: new Date(),
            businessDate: todayLocal,
            branchId: user.branchId || null
        }
    });

    await logActivity("START_SHIFT", `Started shift with ${startCash}`, { startCash, cashierName });

    revalidatePath("/kasir/shift");
}

export async function endShift(id: string, actualEndCash: number, notes?: string) {
    const shift = await prisma.shift.findUnique({ where: { id } });
    if (!shift) throw new Error("Shift not found");

    // Calculate expected cash: Start Cash + Cash Sales + Cash In - Cash Out
    const cashTransactions = await prisma.paymentTransaction.findMany({
        where: { shiftId: id, method: "CASH" }
    });
    const cashSales = cashTransactions.reduce((sum, pt) => sum + pt.amount, 0);
    const expectedCash = shift.startCash + cashSales + shift.cashIn - shift.cashOut;

    await prisma.shift.update({
        where: { id },
        data: {
            status: "CLOSED",
            endTime: new Date(),
            endCash: actualEndCash,
            expectedCash,
            notes
        }
    });

    await logActivity("END_SHIFT", `Ended shift. Expected: ${expectedCash}, Actual: ${actualEndCash}, Diff: ${actualEndCash - expectedCash}`, { id, actualEndCash, expectedCash });

    // 4. Send WhatsApp & Email Report via Socket Trigger
    try {
        const report = await getShiftReport(id);
        const endTime = new Date();

        // Fetch Admin Numbers & Store Name
        const settingsMap = await getSettings('storeName');
        const storeName = settingsMap.storeName || "AA KARAOKE";

        // Construct Data Payload
        const pdfData = {
            shift: report.shift,
            paymentBreakdown: report.paymentBreakdown,
            invoices: report.invoices,
            productUsage: report.productUsage,
            lowStockProducts: report.lowStockProducts,
            cancelledItems: report.cancelledItems,
            actualCash: actualEndCash,
            notes,
            storeName,
            endTime
        };

        // A. Send WA Multicast
        const numbers = await getAdminNumbers();
        await sendWAMulticast(numbers, pdfData);

        // B. Send Email Report
        const smtp = await getSmtpConfig();
        if (smtp.recipient) {
            await sendEmailReport(smtp.recipient, pdfData, {
                host: smtp.host,
                port: smtp.port,
                secure: smtp.secure,
                user: smtp.user,
                pass: smtp.pass,
                from: smtp.from
            });
        }

    } catch (e) {
        console.error("Error generating/sending reports:", e);
    }

    revalidatePath("/kasir/shift");
}

export async function deleteTransaction(orderId: string, pin: string, reason: string, userName: string) {
    // 1. Verify PIN
    const auth = await verifyAdminPin(pin);
    if (!auth.success) {
        throw new Error(auth.message || "Invalid PIN or Password");
    }

    // 2. Cancel Order
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: { include: { product: { include: { recipeItems: true } } } } }
    });
    if (!order) throw new Error("Order not found");

    if (order.status === 'CANCELLED') throw new Error("Order already cancelled");

    // Restore Stock using global helper
    const latestMovement = await prisma.stockMovement.findFirst({
        where: { referenceId: orderId },
        select: { warehouseId: true }
    });
    const warehouseId = latestMovement?.warehouseId || undefined;

    for (const item of order.items) {
        await restoreStock(item.product, item.qty, warehouseId, orderId, `Void Transaction: ${reason}`);
    }

    await prisma.order.update({
        where: { id: orderId },
        data: { status: "CANCELLED" }
    });

    // Remove any associated PaymentTransaction records and decrement Shift sales/transactions if present
    const associatedPayments = await prisma.paymentTransaction.findMany({
        where: { orderId: orderId }
    });

    if (associatedPayments.length > 0 && order.shiftId) {
        const totalRefundAmount = associatedPayments.reduce((sum, p) => sum + p.amount, 0);
        
        await prisma.shift.update({
            where: { id: order.shiftId },
            data: {
                totalSales: { decrement: totalRefundAmount },
                transactions: { decrement: associatedPayments.length }
            }
        });

        await prisma.paymentTransaction.deleteMany({
            where: { orderId: orderId }
        });
    }

    // 3. Log Activity
    await logActivity("CANCEL_ORDER", `Order ${orderId} cancelled by ${userName}. Reason: ${reason}`, { orderId, reason, userName });

    // 4. Send WA Notification
    try {
        const settingsMap = await getSettings('storeName');
        const storeName = settingsMap.storeName || "AA KARAOKE";
        const numbers = await getAdminNumbers();

        const message = `*ALERT: TRANSACTION VOIDED*\n\nStore: ${storeName}\nOrder Ref: ${orderId}\nBy User: ${userName}\nReason: ${reason}\nTime: ${new Date().toLocaleString('id-ID')}`;

        for (const num of numbers) {
            await sendWAText(num, message);
        }
    } catch (e) {
        console.error("Error sending WA void alert:", e);
    }

    revalidatePath("/kasir/shift");
}

export async function resendShiftReport(id: string) {
    try {
        const report = await getShiftReport(id);
        const shift = await prisma.shift.findUnique({ where: { id } });
        if (!shift) throw new Error("Shift not found");

        const endTime = shift.endTime || new Date();

        // Construct Data Payload for PDF Generation
        const pdfData = {
            shift: report.shift,
            paymentBreakdown: report.paymentBreakdown,
            invoices: report.invoices,
            productUsage: report.productUsage,
            lowStockProducts: report.lowStockProducts,
            cancelledItems: report.cancelledItems,
            actualCash: shift.endCash || 0,
            notes: shift.notes || "",
            storeName: report.storeName,
            storeAddress: report.storeAddress,
            storePhone: report.storePhone,
            endTime
        };

        // Send to Admins Multicast
        const numbers = await getAdminNumbers();
        await sendWAMulticast(numbers, pdfData);

        // Send Email
        const smtp = await getSmtpConfig();
        if (smtp.recipient) {
            await sendEmailReport(smtp.recipient, pdfData, {
                host: smtp.host,
                port: smtp.port,
                secure: smtp.secure,
                user: smtp.user,
                pass: smtp.pass,
                from: smtp.from
            });
        }

        return { success: true };

    } catch (e: any) {
        console.error("Error resending WA PDF report:", e);
        throw new Error(e.message || "Failed to resend report");
    }
}

export async function addCashEntry(id: string, amount: number, type: 'in' | 'out', notes?: string) {
    const shift = await prisma.shift.findUnique({ where: { id } });
    if (!shift) throw new Error("Shift not found");

    if (type === 'in') {
        await prisma.shift.update({
            where: { id },
            data: { cashIn: { increment: amount } }
        });
    } else {
        await prisma.shift.update({
            where: { id },
            data: { cashOut: { increment: amount } }
        });
    }

    await logActivity("CASH_ENTRY", `Added ${type === 'in' ? 'Cash In' : 'Cash Out'}: ${amount}. Note: ${notes}`, { id, amount, type, notes });
    revalidatePath("/kasir/shift");
}

export async function recordTransactionInShift(shiftId: string, amount: number) {
    await prisma.shift.update({
        where: { id: shiftId },
        data: {
            transactions: { increment: 1 },
            totalSales: { increment: amount }
        }
    });
}

export async function getShiftReport(shiftId: string) {
    const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new Error("Shift not found");

    const endTime = shift.endTime || new Date();

    // 1. Fetch Sessions ending in this shift window (including PIUTANG)
    const sessions = await prisma.roomSession.findMany({
        where: {
            endTime: { gte: shift.startTime, lte: endTime },
            status: { in: ["COMPLETED", "PIUTANG"] }
        },
        include: {
            orders: true,
            room: true,
            member: true
        }
    });

    const sessionIds = sessions.map(s => s.id);

    // 2. Fetch Orders (Both Direct and Session-linked, EXCLUDING CANCELLED/PENDING)
    const orders = await prisma.order.findMany({
        where: {
            status: { notIn: ["PENDING", "CANCELLED"] },
            OR: [
                { createdAt: { gte: shift.startTime, lte: endTime } },
                { sessionId: { in: sessionIds } }
            ]
        },
        include: {
            items: { include: { product: true } },
            session: { include: { member: true, room: true } }
        }
    });

    // 2. Fetch Rates & Store Info — branch-aware
    const branchId = shift.branchId || undefined;
    const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(branchId);
    const storeProfile = await getStoreProfile(branchId);

    const storeName = storeProfile.name;
    const storeAddress = storeProfile.address;
    const storePhone = storeProfile.phone;

    // 3. Payment Breakdown & Detailed Invoices
    const paymentBreakdown: Record<string, number> = {};
    
    // FETCH EXACT TRANSACTIONS FOR BREAKDOWN
    const paymentTransactions = await prisma.paymentTransaction.findMany({
        where: { shiftId: shiftId }
    });
    
    paymentTransactions.forEach(pt => {
        const method = pt.method || "UNKNOWN";
        paymentBreakdown[method] = (paymentBreakdown[method] || 0) + pt.amount;
    });

    // Group invoices by sessionId or orderId based on PaymentTransactions for 100% consistent totals
    const invoiceGroups: Record<string, any> = {};

    for (const pt of paymentTransactions) {
        const key = pt.sessionId || pt.orderId || pt.id;
        
        if (!invoiceGroups[key]) {
            let customerName = "Guest";
            let type = "Direct Order";
            let time = pt.createdAt;
            
            if (pt.sessionId) {
                // Find matching session in our sessions array
                const session = sessions.find(s => s.id === pt.sessionId);
                if (session) {
                    customerName = session.guestName || session.member?.name || "Guest";
                    type = `ROOM (${session.room?.name || 'Unknown'})`;
                    time = session.endTime || pt.createdAt;
                } else {
                    // Fallback: fetch session from DB if it ended in a previous shift (Piutang settlement)
                    const dbSession = await prisma.roomSession.findUnique({
                        where: { id: pt.sessionId },
                        include: { room: true, member: true }
                    });
                    if (dbSession) {
                        customerName = dbSession.guestName || dbSession.member?.name || "Guest";
                        type = `ROOM (${dbSession.room?.name || 'Unknown'})`;
                        time = dbSession.endTime || pt.createdAt;
                    }
                }
            } else if (pt.orderId) {
                // Find matching order in our orders array
                const order = orders.find(o => o.id === pt.orderId);
                if (order) {
                    customerName = order.session?.guestName || order.session?.member?.name || "Guest";
                    type = "F&B (Direct)";
                    time = order.createdAt;
                } else {
                    // Fallback to fetch from DB
                    const dbOrder = await prisma.order.findUnique({
                        where: { id: pt.orderId },
                        include: { session: { include: { member: true, room: true } } }
                    });
                    if (dbOrder) {
                        customerName = dbOrder.session?.guestName || dbOrder.session?.member?.name || "Guest";
                        type = "F&B (Direct)";
                        time = dbOrder.createdAt;
                    }
                }
            }
            
            invoiceGroups[key] = {
                id: key,
                time: time,
                type: type,
                payment: pt.method || "UNKNOWN",
                subtotal: pt.amount,
                service: 0,
                tax: 0,
                total: pt.amount,
                customerName: customerName
            };
        } else {
            // Group multiple payments for the same session/order
            invoiceGroups[key].total += pt.amount;
            invoiceGroups[key].subtotal += pt.amount;
            if (!invoiceGroups[key].payment.includes(pt.method)) {
                invoiceGroups[key].payment += `, ${pt.method}`;
            }
        }
    }

    // Include PIUTANG sessions directly to restore complete transactional visibility since they bypass PaymentTransaction generation
    sessions.forEach(session => {
        if (session.status === "PIUTANG") {
            const key = session.id;
            const amount = session.totalAmount || 0;
            if (!invoiceGroups[key]) {
                invoiceGroups[key] = {
                    id: key,
                    time: session.endTime || shift.startTime,
                    type: `ROOM (${session.room?.name || 'Unknown'})`,
                    payment: "PIUTANG",
                    subtotal: amount,
                    service: 0,
                    tax: 0,
                    total: amount,
                    customerName: session.guestName || session.member?.name || "Guest"
                };
                paymentBreakdown["PIUTANG"] = (paymentBreakdown["PIUTANG"] || 0) + amount;
            }
        }
    });

    const invoices = Object.values(invoiceGroups);
    invoices.sort((a, b) => a.id.localeCompare(b.id));

    // 4. Product Usage (Stock Out) & Low Stock
    const productUsage: Record<string, { name: string, qty: number, currentStock: number }> = {};

    for (const o of orders) {
        for (const item of o.items) {
            const key = item.productId.toString();
            if (!productUsage[key]) {
                productUsage[key] = {
                    name: item.product.name,
                    qty: 0,
                    currentStock: item.product.stock
                };
            }
            productUsage[key].qty += item.qty;
        }
    }

    // 5. Low Stock Alert
    const lowStockProducts = await prisma.product.findMany({
        where: {
            stock: { lte: prisma.product.fields.minStock },
            deletedAt: null
        },
        select: { name: true, stock: true, minStock: true }
    });

    // 6. Cancelled Items (Audit Logs)
    const cancelledItemsRaw = await prisma.auditLog.findMany({
        where: {
            action: { in: ["CANCEL_ORDER", "CANCEL_ITEM"] },
            createdAt: { gte: shift.startTime, lte: endTime }
        },
        orderBy: { createdAt: "desc" }
    });

    const cancelledItems = cancelledItemsRaw.map(log => {
        let name = "Unknown";
        let qty = 1;

        try {
            const meta = JSON.parse(log.metadata || "{}");
            if (log.action === "CANCEL_ITEM") {
                name = meta.itemName || "Item";
                qty = meta.qty || 1;
            } else {
                name = "Full Order";
                qty = 1;
            }
            return {
                time: log.createdAt,
                name,
                qty,
                reason: meta.reason || "-"
            };
        } catch (e) {
            return {
                time: log.createdAt,
                name: "Error parsing log",
                qty: 1,
                reason: "-"
            };
        }
    });

    return {
        shift,
        paymentBreakdown,
        invoices,
        productUsage: Object.values(productUsage),
        lowStockProducts,
        cancelledItems,
        storeName,
        storeAddress,
        storePhone,
        orders
    };
}
