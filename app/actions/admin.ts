"use server";

import prisma from "@/lib/prisma";

export async function getAdminDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get today's completed sessions for revenue
    const todaySessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            endTime: {
                gte: today,
                lt: tomorrow
            }
        }
    });
    const todayRevenue = todaySessions.reduce((sum, s) => sum + s.totalAmount, 0);

    // Get active rooms count
    const totalRooms = await prisma.room.count();
    const occupiedRooms = await prisma.room.count({
        where: { status: "OCCUPIED" }
    });

    // Get today's orders
    const todayOrders = await prisma.order.findMany({
        where: {
            createdAt: {
                gte: today,
                lt: tomorrow
            },
            status: { not: "CANCELLED" }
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

export async function getRevenueTrends(days: number = 7) {
    const results = [];

    for (let i = days - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);

        const nextDay = new Date(date);
        nextDay.setDate(nextDay.getDate() + 1);

        // Get completed sessions for this day
        const sessions = await prisma.roomSession.findMany({
            where: {
                status: { in: ["COMPLETED", "PIUTANG"] },
                endTime: {
                    gte: date,
                    lt: nextDay
                }
            }
        });

        const revenue = sessions.reduce((sum, s) => sum + s.totalAmount, 0);

        results.push({
            date: date.toLocaleDateString("id-ID", { weekday: "short", day: "numeric" }),
            revenue,
            fullDate: date.toISOString().split("T")[0]
        });
    }

    return results;
}

export async function getProfitLossReport(branchId?: number, startDate?: Date, endDate?: Date) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 1. Revenue (Total Sales from Room Sessions)
    const sessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            endTime: { gte: start, lte: end },
            ...(branchId ? { room: { floor: { branchId } } } : {})
        }
    });
    const totalRevenue = sessions.reduce((sum, s) => sum + s.totalAmount, 0);

    // 2. COGS (HPP) - Cost of items sold
    const orders = await prisma.order.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            createdAt: { gte: start, lte: end },
            ...(branchId ? { session: { room: { floor: { branchId } } } } : {})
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
            ...(branchId ? { branchId } : {})
        }
    });
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // 4. Accounts Payable (Total Utang)
    const unpaidPOs = await prisma.purchaseOrder.findMany({
        where: {
            isPaid: false,
            ...(branchId ? { branchId } : {})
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
