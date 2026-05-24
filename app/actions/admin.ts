"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session-helper";

export async function getAdminDashboardStats(dateStr?: string) {
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const today = dateStr ? new Date(dateStr) : new Date();
    today.setHours(0, 0, 0, 0);

    // Get today's completed sessions for revenue (using businessDate)
    const todaySessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: today,
            ...(branchId ? { room: { floor: { branchId } } } : {})
        }
    });

    // Get today's completed direct orders for revenue (using businessDate)
    const todayDirectOrders = await prisma.order.findMany({
        where: {
            type: "DIRECT",
            status: "COMPLETED",
            businessDate: today,
            ...(branchId ? { shift: { branchId } } : {})
        }
    });

    const sessionsRevenue = todaySessions.reduce((sum, s) => sum + s.totalAmount, 0);
    const directRevenue = todayDirectOrders.reduce((sum, o) => sum + o.total, 0);
    const todayRevenue = sessionsRevenue + directRevenue;

    // Get active rooms count
    const totalRooms = await prisma.room.count({
        where: {
            ...(branchId ? { floor: { branchId } } : {})
        }
    });
    const occupiedRooms = await prisma.room.count({
        where: { 
            status: "OCCUPIED",
            ...(branchId ? { floor: { branchId } } : {})
        }
    });

    // Get today's orders (using businessDate)
    const todayOrders = await prisma.order.findMany({
        where: {
            businessDate: today,
            status: { not: "CANCELLED" },
            ...(branchId ? {
                OR: [
                    { session: { room: { floor: { branchId } } } },
                    { shift: { branchId } }
                ]
            } : {})
        },
        include: {
            items: {
                include: { product: true }
            },
            session: {
                include: { room: true }
            }
        },
        orderBy: { createdAt: "desc" },
        take: 10
    });

    // Get recent completed transactions
    const recentTransactions = todayOrders.slice(0, 5).map(order => ({
        time: order.createdAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
        room: order.session?.room?.name || "Direct Sale",
        items: order.items.map(i => `${i.qty}x ${i.product.name}`).join(", "),
        amount: order.total,
        status: order.status === "COMPLETED" ? "Completed" : "Pending"
    }));

    // Calculate occupancy percentage
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    return {
        todayRevenue,
        occupiedRooms,
        totalRooms,
        occupancyRate,
        totalOrders: todayOrders.length,
        recentTransactions
    };
}

export async function getRevenueTrends(days: number = 7, dateStr?: string) {
    const results = [];
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const baseDate = dateStr ? new Date(dateStr) : new Date();
    baseDate.setHours(0, 0, 0, 0);

    for (let i = days - 1; i >= 0; i--) {
        const date = new Date(baseDate);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);

        // Get completed sessions for this day (using businessDate)
        const sessions = await prisma.roomSession.findMany({
            where: {
                status: { in: ["COMPLETED", "PIUTANG"] },
                businessDate: date,
                ...(branchId ? { room: { floor: { branchId } } } : {})
            }
        });

        // Get completed direct orders for this day (using businessDate)
        const directOrders = await prisma.order.findMany({
            where: {
                type: "DIRECT",
                status: "COMPLETED",
                businessDate: date,
                ...(branchId ? { shift: { branchId } } : {})
            }
        });

        const sessionsRevenue = sessions.reduce((sum, s) => sum + s.totalAmount, 0);
        const directRevenue = directOrders.reduce((sum, o) => sum + o.total, 0);
        const revenue = sessionsRevenue + directRevenue;

        results.push({
            date: date.toLocaleDateString("id-ID", { weekday: "short", day: "numeric" }),
            revenue,
            fullDate: date.toISOString().split("T")[0]
        });
    }

    return results;
}

export async function getProfitLossReport(branchId?: number, startDate?: Date, endDate?: Date, dateStr?: string) {
    const user = await getCurrentUser();
    const effectiveBranchId = branchId || user.branchId;

    const baseDate = dateStr ? new Date(dateStr) : new Date();
    baseDate.setHours(0, 0, 0, 0);
    const start = startDate ? new Date(startDate) : new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : new Date(baseDate);
    end.setHours(0, 0, 0, 0);

    // 1. Revenue (Total Sales from Room Sessions + Direct Orders) (using businessDate)
    const sessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: { gte: start, lte: end },
            ...(effectiveBranchId ? { room: { floor: { branchId: effectiveBranchId } } } : {})
        }
    });
    const sessionsRevenue = sessions.reduce((sum, s) => sum + s.totalAmount, 0);

    const directOrders = await prisma.order.findMany({
        where: {
            type: "DIRECT",
            status: "COMPLETED",
            businessDate: { gte: start, lte: end },
            ...(effectiveBranchId ? { shift: { branchId: effectiveBranchId } } : {})
        }
    });
    const directRevenue = directOrders.reduce((sum, o) => sum + o.total, 0);
    const totalRevenue = sessionsRevenue + directRevenue;

    // 2. COGS (HPP) - Cost of items sold (using businessDate)
    const orders = await prisma.order.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: { gte: start, lte: end },
            ...(effectiveBranchId ? {
                OR: [
                    { session: { room: { floor: { branchId: effectiveBranchId } } } },
                    { shift: { branchId: effectiveBranchId } }
                ]
            } : {})
        },
        include: {
            items: {
                include: { product: true }
            }
        }
    });

    let totalCOGS = 0;
    orders.forEach(order => {
        order.items.forEach(item => {
            totalCOGS += item.qty * (item.product.cost || 0);
        });
    });

    // 3. Operational Expenses (Biaya)
    const expenses = await prisma.expense.findMany({
        where: {
            date: { gte: start, lte: end },
            category: { notIn: ["PURCHASING", "STOK"] },
            ...(effectiveBranchId ? { branchId: effectiveBranchId } : {})
        }
    });
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // 4. Accounts Payable (Total Utang)
    const unpaidPOs = await prisma.purchaseOrder.findMany({
        where: {
            isPaid: false,
            ...(effectiveBranchId ? { branchId: effectiveBranchId } : {})
        }
    });
    const totalDebt = unpaidPOs.reduce((sum, po) => sum + (po.totalAmount - po.totalPaid), 0);

    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;

    return {
        totalRevenue,
        totalCOGS,
        grossProfit,
        totalExpenses,
        netProfit,
        totalDebt,
        expenseCount: expenses.length,
        period: { start, end }
    };
}

export async function getApprovalCounts() {
    // Count pending Purchase Orders
    const pendingPOs = await prisma.purchaseOrder.count({
        where: { status: "PENDING" }
    });

    // Count orders needing approval (Void / Disc)
    const pendingVoids = await prisma.order.count({
        where: { needsApproval: true }
    });

    return {
        pendingPOs,
        pendingVoids,
        total: pendingPOs + pendingVoids
    };
}
