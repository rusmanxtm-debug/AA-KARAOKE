"use server";

import prisma from "@/lib/prisma";
import { getRates } from "@/lib/settings";
import { calculateItemTax } from "@/lib/tax-calculator";
import { getCurrentUser } from "@/lib/session-helper";
import { getDayRange } from "@/lib/date-utils";

export async function getDailySalesReport(dateStr: string) {
    const { start: startOfDay, end: endOfDay } = getDayRange(dateStr);

    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);

    const user = await getCurrentUser();
    const branchId = user.branchId;

    const sessionWhere: any = {
        status: { in: ["COMPLETED", "PIUTANG"] },
        businessDate: targetDate
    };
    if (branchId) {
        sessionWhere.room = { floor: { branchId: Number(branchId) } };
    }

    // 1. Fetch Completed Sessions (Room Revenue + some F&B)
    const sessions = await prisma.roomSession.findMany({
        where: sessionWhere,
        include: {
            room: true,
            orders: {
                where: { status: { not: "CANCELLED" } },
                include: {
                    items: {
                        include: { product: true }
                    }
                }
            }
        }
    });

    // 2. Fetch Direct Orders (Walk-in F&B)
    const directWhere: any = {
        type: "DIRECT",
        status: "COMPLETED",
        businessDate: targetDate
    };
    if (branchId) {
        directWhere.shift = { branchId: Number(branchId) };
    }

    const directOrders = await prisma.order.findMany({
        where: directWhere,
        include: {
            items: {
                include: { product: true }
            }
        }
    });

    // 3. fetch ALL orders for item breakdown (Room orders included)
    const sessionIds = sessions.map(s => s.id);
    const sessionOrders = await prisma.order.findMany({
        where: {
            sessionId: { in: sessionIds },
            status: { not: "CANCELLED" }
        },
        include: {
            items: {
                include: { product: true }
            }
        }
    });

    // --- Aggregations ---

    // Total Revenue
    const sessionsRevenue = sessions.reduce((acc, s) => acc + s.totalAmount, 0);
    const directOrdersRevenue = directOrders.reduce((acc, o) => acc + o.total, 0);
    const totalRevenue = sessionsRevenue + directOrdersRevenue;

    // F&B Revenue (All orders)
    const sessionOrdersRevenue = sessionOrders.reduce((acc, o) => acc + o.total, 0);
    const fnbRevenue = sessionOrdersRevenue + directOrdersRevenue;

    // Room Revenue
    const roomRevenue = sessionsRevenue - sessionOrdersRevenue;

    // Transactions Count
    const totalTransactions = sessions.length + directOrders.length;

    // Average Transaction
    const avgTransaction = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;

    // Occupancy
    const totalDurationHours = sessions.reduce((acc, s) => acc + (s.duration || 0), 0);
    const totalRooms = await prisma.room.count();
    const maxCapacityHours = totalRooms * 12;
    const occupancyRate = maxCapacityHours > 0 ? Math.round((totalDurationHours / maxCapacityHours) * 100) : 0;

    // Hourly Breakdown
    const hourlyMap = new Map<string, number>();
    for (let i = 0; i < 24; i++) {
        const h = i.toString().padStart(2, '0') + ":00";
        hourlyMap.set(h, 0);
    }

    sessions.forEach(s => {
        if (s.endTime) {
            const h = s.endTime.getHours().toString().padStart(2, '0') + ":00";
            hourlyMap.set(h, (hourlyMap.get(h) || 0) + s.totalAmount);
        }
    });

    directOrders.forEach(o => {
        const h = o.createdAt.getHours().toString().padStart(2, '0') + ":00";
        hourlyMap.set(h, (hourlyMap.get(h) || 0) + o.total);
    });

    const hourlyData = Array.from(hourlyMap.entries()).map(([hour, revenue]) => ({
        hour,
        revenue
    })).sort((a, b) => a.hour.localeCompare(b.hour));

    // Top Items
    const itemMap = new Map<string, { qty: number, revenue: number }>();

    const processItems = (orders: any[]) => {
        orders.forEach(o => {
            o.items.forEach((item: any) => {
                const key = item.product.name;
                const current = itemMap.get(key) || { qty: 0, revenue: 0 };
                current.qty += item.qty;
                current.revenue += (item.price * item.qty);
                itemMap.set(key, current);
            });
        });
    };

    processItems(sessionOrders);
    processItems(directOrders);


    const topItems = Array.from(itemMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

    // --- Detailed Log Construction ---
    const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(branchId);

    const detailedLog: any[] = [];

    // 1. Process Sessions (Combine all orders + Room Charge)
    sessions.forEach(s => {
        const sessionItems: any[] = [];
        let sessionGrandTotal = 0;

        // F&B Items from Orders — using global calculator
        s.orders.forEach((o: any) => {
            o.items.forEach((item: any) => {
                const r = calculateItemTax(item.price, item.qty, item.product.hasService, item.product.hasTax, SERVICE_RATE, TAX_RATE);

                sessionGrandTotal += r.total;

                sessionItems.push({
                    name: item.product.name,
                    qty: item.qty,
                    dpp: r.dpp,
                    taxService: r.service + r.tax,
                    total: r.total
                });
            });
        });

        // Room Charge
        const fnbTotal = sessionItems.reduce((sum, i) => sum + i.total, 0);
        const roomCharge = s.totalAmount - fnbTotal;

        if (roomCharge > 0) {
            sessionItems.push({
                name: `Room Charge (${s.room?.name || 'Unknown'})`,
                qty: s.duration || 1,
                dpp: roomCharge,
                taxService: 0,
                total: roomCharge
            });
            sessionGrandTotal += roomCharge;
        }

        detailedLog.push({
            ref: s.id,
            customer: s.guestName || "Guest",
            items: sessionItems,
            total: sessionGrandTotal
        });
    });

    // 2. Process Direct Orders — using global calculator
    directOrders.forEach(o => {
        const orderItems: any[] = [];
        let orderTotal = 0;

        o.items.forEach((item: any) => {
            const r = calculateItemTax(item.price, item.qty, item.product.hasService, item.product.hasTax, SERVICE_RATE, TAX_RATE);

            orderTotal += r.total;

            orderItems.push({
                name: item.product.name,
                qty: item.qty,
                dpp: r.dpp,
                taxService: r.service + r.tax,
                total: r.total
            });
        });

        detailedLog.push({
            ref: o.id,
            customer: "Walk-in / Direct",
            items: orderItems,
            total: orderTotal
        });
    });

    return {
        date: dateStr,
        totalRevenue,
        roomRevenue,
        fnbRevenue,
        transactions: totalTransactions,
        avgTransaction,
        occupancyRate,
        hourlyData,
        topItems,
        detailedLog
    };
}

// ==========================================
// KELOMPOK 1: LAPORAN KEUANGAN (NERACA & LABA RUGI)
// ==========================================
export async function getFinanceReport(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const branchFilter = branchId ? { branchId: Number(branchId) } : {};
    const sessionBranchFilter = branchId ? { room: { floor: { branchId: Number(branchId) } } } : {};

    // 1. Aset Kas: Dihitung dari PaymentTransaction aktual (F-02 audit fix)
    // Fetch dilakukan di bawah bersama kasFlows — nilai dihitung setelah data tersedia

    // 2. Total Piutang Aktif (Aset Lancar) — difilter per tanggal posisi (F-03 audit fix with legacy check-out correction)
    const piutangSessions = await prisma.roomSession.findMany({
        where: {
            status: "PIUTANG",
            businessDate: { lte: end },
            ...sessionBranchFilter
        }
    });
    const totalPiutang = piutangSessions.reduce((sum, s) => {
        const actualPaid = s.totalPaid && s.totalPaid >= s.totalAmount - 0.01 ? 0 : (s.totalPaid || 0);
        return sum + Math.max(0, s.totalAmount - actualPaid);
    }, 0);

    // 3. Liabilitas Utang Pembelian (Hutang PO) — difilter per tanggal posisi (F-10 audit fix)
    const poHutang = await prisma.purchaseOrder.findMany({
        where: {
            status: { in: ["RECEIVED", "PARTIAL_RECEIVED", "DELIVERED"] },
            isPaid: false,
            date: { lte: end },
            ...branchFilter
        }
    });
    const totalUtang = poHutang.reduce((sum, po) => sum + Math.max(0, po.totalAmount - po.totalPaid), 0);

    // 4. Pendapatan Bersih (Kamar + F&B)
    const completedSessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: { gte: start, lte: end },
            ...sessionBranchFilter
        }
    });
    const sessionRevenue = completedSessions.reduce((sum, s) => sum + s.totalAmount, 0);

    const directOrders = await prisma.order.findMany({
        where: {
            type: "DIRECT",
            status: "COMPLETED",
            businessDate: { gte: start, lte: end },
            shift: branchId ? { branchId: Number(branchId) } : undefined
        }
    });
    const directRevenue = directOrders.reduce((sum, o) => sum + o.total, 0);
    const grossRevenue = sessionRevenue + directRevenue;

    // 5. Harga Pokok Penjualan (HPP / COGS)
    // Cari semua order item yang terjual pada periode tersebut
    const sessionIds = completedSessions.map(s => s.id);
    const orderItems = await prisma.orderItem.findMany({
        where: {
            order: {
                status: { not: "CANCELLED" },
                OR: [
                    { sessionId: { in: sessionIds } },
                    { 
                        type: "DIRECT", 
                        businessDate: { gte: start, lte: end },
                        shift: branchId ? { branchId: Number(branchId) } : undefined
                    }
                ]
            }
        },
        include: { product: { select: { cost: true, name: true, category: true } } }
    });
    const totalCOGS = orderItems.reduce((sum, item) => sum + (item.qty * (item.product?.cost || 0)), 0);

    // 6. Beban Operasional (Expenses)
    const expenses = await prisma.expense.findMany({
        where: {
            date: { gte: start, lte: end },
            ...branchFilter
        }
    });
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // 7. Beban Komisi PL (Bagi Hasil)
    const plAssignments = await prisma.sessionPemandu.findMany({
        where: {
            session: {
                businessDate: { gte: start, lte: end },
                ...sessionBranchFilter
            }
        }
    });
    const totalPLCommission = plAssignments.reduce((sum, pl) => sum + pl.commission, 0);

    // Laba Bersih Operasional
    const netProfit = grossRevenue - totalCOGS - totalExpenses - totalPLCommission;

    // 8. Laporan Kas & Arus Kas (Buku Kas) Terperinci
    const payments = await prisma.paymentTransaction.findMany({
        where: {
            businessDate: { gte: start, lte: end },
            ...(branchId ? {
                OR: [
                    { shift: { branchId: Number(branchId) } },
                    { session: { room: { floor: { branchId: Number(branchId) } } } }
                ]
            } : {})
        },
        include: {
            session: { select: { guestName: true, room: { select: { name: true } } } },
            order: { select: { id: true } }
        }
    });

    const poPayments = await prisma.purchasePayment.findMany({
        where: {
            date: { gte: start, lte: end },
            po: branchId ? { branchId: Number(branchId) } : undefined
        },
        include: {
            po: { select: { supplier: { select: { name: true } } } }
        }
    });

    const kasFlows: any[] = [];

    // Map aliran masuk kasir/tamu
    payments.forEach(p => {
        let desc = "Penerimaan Transaksi";
        if (p.session) {
            desc = `Pembayaran Kamar & Sesi (${p.session.guestName || 'Guest'} - ${p.session.room?.name || ''})`;
        } else if (p.order) {
            desc = "Pembayaran Direct Order F&B";
        }
        kasFlows.push({
            id: p.id,
            date: p.createdAt,
            account: p.method || "CASH",
            type: "IN",
            amount: p.amount,
            description: desc
        });
    });

    // Map aliran keluar utang pemasok
    poPayments.forEach(p => {
        kasFlows.push({
            id: p.id,
            date: p.date,
            account: p.method || "CASH",
            type: "OUT",
            amount: p.amount,
            description: `Pelunasan Utang PO Pemasok (${p.po?.supplier?.name || 'Supplier'})`
        });
    });

    // Map aliran keluar beban operasional
    expenses.forEach(e => {
        kasFlows.push({
            id: e.id,
            date: e.date,
            account: "CASH / TUNAI",
            type: "OUT",
            amount: e.amount,
            description: `Beban Operasional: ${e.category} ${e.description ? '(' + e.description + ')' : ''}`
        });
    });

    // Urutkan aliran kas dari yang terbaru
    kasFlows.sort((a, b) => b.date.getTime() - a.date.getTime());

    // 9. Valuasi Persediaan Barang Dagang
    const allProducts = await prisma.product.findMany({
        select: { stock: true, cost: true }
    });
    const totalPersediaan = allProducts.reduce((sum, p) => sum + (Math.max(0, p.stock) * p.cost), 0);

    // Kas & Bank dari PaymentTransaction aktual (F-02 audit fix)
    const totalKasMasuk = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalKasKeluarPO = poPayments.reduce((sum, p) => sum + p.amount, 0);
    const kasDanBank = totalKasMasuk - totalKasKeluarPO - totalExpenses;

    // Rincian Kas & Bank per Tipe Pembayaran (Kas & Bank Detail)
    const kasDetailMap: { [method: string]: number } = {};
    payments.forEach(p => {
        const method = (p.method || "CASH").toUpperCase();
        kasDetailMap[method] = (kasDetailMap[method] || 0) + p.amount;
    });
    poPayments.forEach(p => {
        const method = (p.method || "CASH").toUpperCase();
        kasDetailMap[method] = (kasDetailMap[method] || 0) - p.amount;
    });
    // Seluruh pengeluaran beban kasir/kantor dibayar menggunakan TUNAI/CASH
    kasDetailMap["CASH"] = (kasDetailMap["CASH"] || 0) - totalExpenses;

    const kasDetailList = Object.entries(kasDetailMap)
        .map(([method, amount]) => ({ method, amount }))
        .sort((a, b) => b.amount - a.amount);

    const totalAset = kasDanBank + totalPiutang + totalPersediaan;
    const totalLiabilitas = totalUtang;
    const labaBerjalan = netProfit;
    // Saldo penyeimbang: selisih residual — bukan modal disetor sesungguhnya (F-01 audit fix)
    const modalPenyeimbang = totalAset - totalLiabilitas - labaBerjalan;
    const totalEkuitas = labaBerjalan + modalPenyeimbang;
    // Validasi keseimbangan (seharusnya selalu seimbang karena residual, tapi berguna untuk deteksi bug)
    const selisihNeraca = Math.abs(totalAset - (totalLiabilitas + totalEkuitas));

    return {
        period: { start: start.toISOString(), end: end.toISOString() },
        neraca: {
            aset: {
                kasDanBank,
                kasDetail: kasDetailList,
                piutangUsaha: totalPiutang,
                persediaanBarang: totalPersediaan,
                totalAset
            },
            liabilitas: {
                utangUsaha: totalUtang,
                totalLiabilitas
            },
            ekuitas: {
                modalDasar: modalPenyeimbang,
                labaBerjalan,
                totalEkuitas
            },
            selisihNeraca,
            kasSumber: 'PaymentTransaction'
        },
        labaRugi: {
            pendapatanKotor: grossRevenue,
            hpp: totalCOGS,
            labaKotor: grossRevenue - totalCOGS,
            bebanOperasional: totalExpenses,
            bebanKomisiPL: totalPLCommission,
            labaBersih: netProfit,
            rincianBeban: expenses
        },
        kasFlows
    };
}

// ==========================================
// KELOMPOK 2: PENJUALAN & PIUTANG
// ==========================================
export async function getSalesAndReceivablesReport(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const branchFilter = branchId ? { branchId: Number(branchId) } : {};
    const sessionBranchFilter = branchId ? { room: { floor: { branchId: Number(branchId) } } } : {};

    // 1. Penjualan Ringkas Harian
    const completedSessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: { gte: start, lte: end },
            ...sessionBranchFilter
        },
        include: { room: true }
    });

    const directOrders = await prisma.order.findMany({
        where: {
            type: "DIRECT",
            status: "COMPLETED",
            businessDate: { gte: start, lte: end },
            shift: branchId ? { branchId: Number(branchId) } : undefined
        }
    });

    // Kelompokkan omzet per hari
    const dailyMap = new Map<string, { gross: number, discount: number, net: number }>();
    
    completedSessions.forEach(s => {
        const d = s.businessDate ? s.businessDate.toISOString().split('T')[0] : s.startTime.toISOString().split('T')[0];
        const curr = dailyMap.get(d) || { gross: 0, discount: 0, net: 0 };
        curr.gross += s.totalAmount + s.discount;
        curr.discount += s.discount;
        curr.net += s.totalAmount;
        dailyMap.set(d, curr);
    });

    directOrders.forEach(o => {
        const d = o.businessDate ? o.businessDate.toISOString().split('T')[0] : o.createdAt.toISOString().split('T')[0];
        const curr = dailyMap.get(d) || { gross: 0, discount: 0, net: 0 };
        curr.gross += o.total + o.discount;
        curr.discount += o.discount;
        curr.net += o.total;
        dailyMap.set(d, curr);
    });

    const dailySummary = Array.from(dailyMap.entries()).map(([date, vals]) => ({
        date,
        ...vals
    })).sort((a, b) => a.date.localeCompare(b.date));

    // 2. Histori Shift
    const shiftHistory = await prisma.shift.findMany({
        where: {
            businessDate: { gte: start, lte: end },
            ...branchFilter
        },
        orderBy: { startTime: 'desc' },
        include: { branch: true }
    });

    // 3. Penjualan Per Barang (SKU Analytics) — F-06 audit fix: tambah filter cabang pada DIRECT
    const sessionIds = completedSessions.map(s => s.id);
    const orderItems = await prisma.orderItem.findMany({
        where: {
            order: {
                status: { not: "CANCELLED" },
                OR: [
                    { sessionId: { in: sessionIds } },
                    { type: "DIRECT", businessDate: { gte: start, lte: end }, shift: branchId ? { branchId: Number(branchId) } : undefined }
                ]
            }
        },
        include: { product: true }
    });

    const itemMap = new Map<string, { category: string, qty: number, revenue: number }>();
    orderItems.forEach(item => {
        if (!item.product) return;
        const name = item.product.name;
        const curr = itemMap.get(name) || { category: item.product.category, qty: 0, revenue: 0 };
        curr.qty += item.qty;
        curr.revenue += (item.price * item.qty);
        itemMap.set(name, curr);
    });
    const itemAnalytics = Array.from(itemMap.entries()).map(([name, vals]) => ({
        name,
        ...vals
    })).sort((a, b) => b.revenue - a.revenue);

    // 4. Daftar Piutang Belum Lunas
    const activePiutang = await prisma.roomSession.findMany({
        where: {
            status: "PIUTANG",
            ...sessionBranchFilter
        },
        include: { room: true },
        orderBy: { endTime: 'desc' }
    });
    // Apply the legacy check-out bug correction to map totalPaid to 0 if it equals totalAmount
    const mappedPiutang = activePiutang.map(s => {
        if (s.totalPaid && s.totalPaid >= s.totalAmount - 0.01) {
            return { ...s, totalPaid: 0 };
        }
        return s;
    });
    const filteredPiutang = mappedPiutang.filter(s => (s.totalAmount - (s.totalPaid || 0)) > 0.01);

    // 5. Rincian Transaksi Pembayaran — F-05 audit fix: tambah filter cabang
    const payments = await prisma.paymentTransaction.findMany({
        where: {
            businessDate: { gte: start, lte: end },
            ...(branchId ? {
                OR: [
                    { shift: { branchId: Number(branchId) } },
                    { session: { room: { floor: { branchId: Number(branchId) } } } }
                ]
            } : {})
        },
        orderBy: { createdAt: 'desc' },
        include: {
            session: { include: { room: true } },
            order: true
        }
    });

    return {
        dailySummary,
        shiftHistory,
        itemAnalytics,
        piutangList: filteredPiutang,
        payments
    };
}

// ==========================================
// KELOMPOK 3: PEMBELIAN & UTANG
// ==========================================
export async function getPurchasesAndPayablesReport(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const branchFilter = branchId ? { branchId: Number(branchId) } : {};

    // 1. Laporan Pembelian Ringkas
    const purchases = await prisma.purchaseOrder.findMany({
        where: {
            date: { gte: start, lte: end },
            ...branchFilter
        },
        include: { supplier: true, items: true },
        orderBy: { date: 'desc' }
    });
    const totalPurchasesAmount = purchases.reduce((sum, p) => sum + p.totalAmount, 0);

    // 2. Nota Belum Lunas (Utang Aktif)
    const utangList = await prisma.purchaseOrder.findMany({
        where: {
            status: { in: ["RECEIVED", "PARTIAL_RECEIVED", "DELIVERED"] },
            isPaid: false,
            ...branchFilter
        },
        include: { supplier: true },
        orderBy: { date: 'asc' }
    });
    const filteredUtang = utangList.filter(po => (po.totalAmount - po.totalPaid) > 0);

    // 3. Histori Pembayaran Utang
    const payments = await prisma.purchasePayment.findMany({
        where: {
            date: { gte: start, lte: end }
        },
        include: { po: { include: { supplier: true } } },
        orderBy: { date: 'desc' }
    });

    return {
        summary: {
            totalOrders: purchases.length,
            totalAmount: totalPurchasesAmount,
            list: purchases
        },
        utangList: filteredUtang,
        paymentsHistory: payments
    };
}

// ==========================================
// KELOMPOK 4: BARANG & INVENTARIS
// ==========================================
export async function getInventoryValuationAndAnalytics(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const movementBranchFilter = branchId ? { warehouse: { branchId: Number(branchId) } } : {};
    const orderBranchFilter = branchId ? { shift: { branchId: Number(branchId) } } : {};

    // 1. Kartu Stok (Histori Pergerakan Terkini pada rentang tanggal)
    const stockMovements = await prisma.stockMovement.findMany({
        where: {
            createdAt: { gte: start, lte: end },
            ...movementBranchFilter
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
        include: { product: true, warehouse: true }
    });

    // 2. Valuasi Persediaan
    const products = await prisma.product.findMany({
        where: { deletedAt: null },
        include: { stocks: { include: { warehouse: true } } }
    });

    const valuationList = products.map(p => {
        // Jika ada filter cabang, hitung stok di gudang cabang tersebut saja
        const filteredStocks = branchId ? p.stocks.filter(s => s.warehouse?.branchId === Number(branchId)) : p.stocks;
        const totalStock = filteredStocks.reduce((sum, s) => sum + s.stock, 0);
        return {
            id: p.id,
            name: p.name,
            category: p.category,
            unit: p.unit,
            cost: p.cost,
            price: p.price,
            totalStock,
            totalValue: totalStock * p.cost
        };
    });
    const totalInventoryValue = valuationList.reduce((sum, p) => sum + p.totalValue, 0);

    // 3. Barang Kurang Stok (Low Stock Alert)
    const lowStockList = valuationList.filter(p => p.totalStock < (products.find(orig => orig.id === p.id)?.minStock || 10));

    // 4. Barang Paling Laris (Top Sellers berdasarkan transaksi aktual di rentang waktu terpilih)
    const orderItems = await prisma.orderItem.findMany({
        where: {
            order: {
                status: { not: "CANCELLED" },
                businessDate: { gte: start, lte: end },
                ...orderBranchFilter
            }
        },
        include: { product: true }
    });

    const sellerMap = new Map<number, { id: number, name: string, category: string, price: number, qtySold: number, totalValue: number }>();
    orderItems.forEach(item => {
        if (!item.product) return;
        const pid = item.productId;
        const curr = sellerMap.get(pid) || {
            id: pid,
            name: item.product.name,
            category: item.product.category,
            price: item.price,
            qtySold: 0,
            totalValue: 0
        };
        curr.qtySold += item.qty;
        curr.totalValue += (item.price * item.qty);
        sellerMap.set(pid, curr);
    });

    const topSellers = Array.from(sellerMap.values()).sort((a, b) => b.totalValue - a.totalValue).slice(0, 20);

    return {
        period: { start: start.toISOString(), end: end.toISOString() },
        stockMovements,
        valuation: {
            totalSKU: products.length,
            totalValue: totalInventoryValue,
            list: valuationList
        },
        lowStockList,
        topSellers,
        productsList: products.map(p => ({ id: p.id, name: p.name, category: p.category })) // Untuk kemudahan autocomplete client
    };
}

// ==========================================
// KELOMPOK 5: PEMANDU LAGU (PL)
// ==========================================
export async function getPemanduCommissionReport(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const sessionFilter = branchId ? { session: { room: { floor: { branchId: Number(branchId) } } } } : {};

    // 1. Rincian Penugasan PL
    const detailedAssignments = await prisma.sessionPemandu.findMany({
        where: {
            session: {
                businessDate: { gte: start, lte: end },
                ...(branchId ? { room: { floor: { branchId: Number(branchId) } } } : {})
            }
        },
        include: {
            pemandu: true,
            session: { include: { room: true } }
        },
        orderBy: { assignedAt: 'desc' }
    });

    // 2. Pendapatan PL Ringkas (Agregasi)
    const plMap = new Map<number, { name: string, alias: string, totalSessions: number, totalCommission: number, redeemedCommission: number, pendingCommission: number }>();
    
    detailedAssignments.forEach(a => {
        if (!a.pemandu) return;
        const pid = a.pemanduId;
        const curr = plMap.get(pid) || { 
            name: a.pemandu.namaAsli, 
            alias: a.pemandu.namaAlias, 
            totalSessions: 0, 
            totalCommission: 0, 
            redeemedCommission: 0, 
            pendingCommission: 0 
        };
        curr.totalSessions += 1;
        curr.totalCommission += a.commission;
        if (a.couponRedeemed) {
            curr.redeemedCommission += a.commission;
        } else {
            curr.pendingCommission += a.commission;
        }
        plMap.set(pid, curr);
    });
    const summaryList = Array.from(plMap.entries()).map(([id, vals]) => ({ id, ...vals })).sort((a, b) => b.totalCommission - a.totalCommission);

    // 3. Pembayaran Bonus (Redeemed)
    const redeemedList = detailedAssignments.filter(a => a.couponRedeemed);

    // 4. Bonus Belum Terbayar (Pending)
    const pendingList = detailedAssignments.filter(a => !a.couponRedeemed && a.commission > 0);

    return {
        detailedAssignments,
        summaryList,
        redeemedList,
        pendingList,
        totals: {
            grossCommission: summaryList.reduce((sum, pl) => sum + pl.totalCommission, 0),
            totalRedeemed: summaryList.reduce((sum, pl) => sum + pl.redeemedCommission, 0),
            totalPending: summaryList.reduce((sum, pl) => sum + pl.pendingCommission, 0)
        }
    };
}

// ==========================================
// KELOMPOK 6: LOG SISTEM & AUDIT (AUDIT LOGS)
// ==========================================
export async function getAuditLogsReport(startDateStr?: string, endDateStr?: string, limit: number = 300, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    // F-09 audit fix: filter berdasarkan cabang user jika dipilih
    const userBranchFilter = branchId ? { user: { branchId: Number(branchId) } } : {};

    const logs = await prisma.auditLog.findMany({
        where: {
            createdAt: { gte: start, lte: end },
            ...userBranchFilter
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { user: { select: { name: true, username: true, branchId: true } } }
    });

    return logs;
}

// ==========================================
// KELOMPOK 7: RINCIAN NOTA & STRUK KASIR (INVOICE LEDGER)
// ==========================================
export async function getDetailedSalesInvoiceReport(startDateStr?: string, endDateStr?: string, branchId?: number) {
    const start = startDateStr ? new Date(startDateStr) : new Date();
    if (!startDateStr) start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const end = endDateStr ? new Date(endDateStr) : new Date();
    end.setHours(23, 59, 59, 999);

    const branchFilter = branchId ? { branchId: Number(branchId) } : {};
    const sessionBranchFilter = branchId ? { room: { floor: { branchId: Number(branchId) } } } : {};

    // 1. Fetch Room Sessions ending in this window
    const sessions = await prisma.roomSession.findMany({
        where: {
            status: { in: ["COMPLETED", "PIUTANG"] },
            businessDate: { gte: start, lte: end },
            ...sessionBranchFilter
        },
        include: {
            room: true,
            member: true,
            orders: {
                where: { status: { not: "CANCELLED" } },
                include: { items: { include: { product: { include: { pemanduCategories: true } } } } }
            },
            pemanduAssignments: {
                include: { pemandu: { include: { category: { include: { relatedProduct: true } } } } }
            }
        },
        orderBy: { endTime: 'desc' }
    });

    const sessionIds = sessions.map(s => s.id);

    // 2. Fetch associated PaymentTransactions for exact amounts paid per session/order
    const payments = await prisma.paymentTransaction.findMany({
        where: {
            OR: [
                { businessDate: { gte: start, lte: end } },
                { sessionId: { in: sessionIds } }
            ]
        }
    });

    // 3. Fetch Direct Orders
    const directOrders = await prisma.order.findMany({
        where: {
            type: "DIRECT",
            status: "COMPLETED",
            businessDate: { gte: start, lte: end },
            shift: branchId ? { branchId: Number(branchId) } : undefined
        },
        include: {
            items: { include: { product: true } },
            session: { include: { member: true, room: true } }
        },
        orderBy: { businessDate: 'desc' }
    });

    const invoiceGroups: any[] = [];

    // Map Sessions
    sessions.forEach(s => {
        const lineItems: any[] = [];
        let fnbTotal = 0;

        // F&B Items grouped by product name and price
        const itemMap = new Map<string, any>();
        s.orders.forEach(o => {
            o.items.forEach(item => {
                const isPlProduct = item.product?.pemanduCategories && item.product.pemanduCategories.length > 0;
                if (isPlProduct) {
                    // Skip PL products here, they will be handled by the pemanduAssignments loop below!
                    return;
                }
                const name = item.product?.name || "Item";
                const sku = item.product?.name || "Item";
                const unit = item.product?.unit || "Pcs";
                const price = item.price;
                const qty = item.qty;
                const total = price * qty;
                fnbTotal += total;

                const key = `${name}_${price}`;
                if (itemMap.has(key)) {
                    const existing = itemMap.get(key);
                    existing.qty += qty;
                    existing.total += total;
                } else {
                    itemMap.set(key, {
                        sku,
                        name,
                        qty,
                        unit,
                        price,
                        discount: 0,
                        total
                    });
                }
            });
        });

        // Add grouped F&B items to lineItems
        lineItems.push(...Array.from(itemMap.values()));

        // Calculate PL Charges
        let plTotal = 0;
        const plLineItems: any[] = [];
        s.pemanduAssignments?.forEach((a: any) => {
            const product = a.pemandu?.category?.relatedProduct;
            if (!product) return;
            
            const isFree = a.isFree;
            const price = product.price || 0;
            const billingType = a.pemandu?.category?.billingType || 'PER_HOUR';
            
            const finishT = a.finishedAt ? new Date(a.finishedAt).getTime() : (s.endTime ? new Date(s.endTime).getTime() : new Date().getTime());
            const startT = new Date(s.startTime).getTime();
            const assignmentHours = Math.ceil(Math.max(1, (finishT - startT) / (1000 * 60 * 60)));
            const billedQty = billingType === 'PER_SESSION' ? 1 : assignmentHours;
            
            const totalVal = isFree ? 0 : (price * billedQty);
            plTotal += totalVal;
            
            plLineItems.push({
                sku: `PL-${a.pemandu?.category?.name || 'PL'}`,
                name: `${a.pemandu?.category?.name || 'PL'}${a.pemandu?.namaAlias ? ` - ${a.pemandu.namaAlias}` : ''}`,
                qty: billedQty,
                unit: billingType === 'PER_SESSION' ? "Sesi" : "Jam",
                price: price,
                discount: 0,
                total: totalVal
            });
        });

        // Room Charge Line Item — F-07 audit fix: gunakan subtotal sebelum diskon
        const subtotalBeforeDiscount = s.totalAmount + (s.discount || 0);
        const roomCharge = Math.max(0, subtotalBeforeDiscount - fnbTotal - plTotal);
        if (roomCharge > 0) {
            lineItems.push({
                sku: `ROOM-${s.room?.name || 'Kamar'}`,
                name: `Sewa Kamar ${s.room?.name || ''}`,
                qty: s.duration || 1,
                unit: "Jam",
                price: Math.round(roomCharge / (s.duration || 1)),
                discount: 0,
                total: roomCharge
            });
        }

        // Add PL items to lineItems
        lineItems.push(...plLineItems);

        // Map assigned PLs for receipt mockup
        const pemanduList = s.pemanduAssignments?.map(a => ({
            alias: a.pemandu?.namaAlias || a.pemandu?.namaAsli || "PL",
            className: a.pemandu?.category?.name || "-"
        })) || [];

        // Linked payments
        const linkedPayments = payments.filter(p => p.sessionId === s.id);
        const totalPaid = linkedPayments.reduce((sum, p) => sum + p.amount, 0);
        const paymentMethodsString = linkedPayments.map(p => p.method).join(', ') || (s.status === 'PIUTANG' ? 'PIUTANG' : 'CASH');

        // Customer Name
        const customerName = s.guestName || s.member?.name || "Guest";

        invoiceGroups.push({
            invoiceId: s.id,
            type: `Kamar (${s.room?.name || '-'})`,
            customerName: customerName,
            roomName: s.room?.name || '-',
            date: s.endTime ? s.endTime.toISOString() : s.startTime.toISOString(),
            lineItems: lineItems,
            subtotal: s.totalAmount + (s.discount || 0),
            discountNota: s.discount || 0,
            totalNota: s.totalAmount,
            payments: linkedPayments.map(p => ({ method: p.method, amount: p.amount })),
            paymentSummaryString: `${paymentMethodsString} = Rp ${totalPaid.toLocaleString('id-ID')}`,
            totalPaid: totalPaid,
            sisaNota: Math.max(0, s.totalAmount - totalPaid),
            cashierName: "Kasir",
            checkIn: s.startTime.toISOString(),
            duration: s.duration || 1,
            promoName: s.promoName || "-",
            pemanduList: pemanduList,
            status: s.status
        });
    });

    // Map Direct Orders
    directOrders.forEach(o => {
        const lineItems: any[] = [];
        let subtotal = 0;

        o.items.forEach(item => {
            const itemTot = item.price * item.qty;
            subtotal += itemTot;
            lineItems.push({
                sku: item.product?.name || "Item",
                name: item.product?.name || "Item",
                qty: item.qty,
                unit: item.product?.unit || "Pcs",
                price: item.price,
                discount: 0,
                total: itemTot
            });
        });

        const linkedPayments = payments.filter(p => p.orderId === o.id);
        const totalPaid = linkedPayments.reduce((sum, p) => sum + p.amount, 0);
        const paymentMethodsString = linkedPayments.map(p => p.method).join(', ') || 'CASH';
        const customerName = o.session?.guestName || o.session?.member?.name || "Walk-in Guest";

        invoiceGroups.push({
            invoiceId: o.id,
            type: "F&B Direct",
            customerName: customerName,
            roomName: "-",
            date: o.createdAt.toISOString(),
            lineItems: lineItems,
            subtotal: subtotal,
            discountNota: o.discount || 0,
            totalNota: o.total,
            payments: linkedPayments.map(p => ({ method: p.method, amount: p.amount })),
            paymentSummaryString: `${paymentMethodsString} = Rp ${totalPaid.toLocaleString('id-ID')}`,
            totalPaid: totalPaid,
            sisaNota: Math.max(0, o.total - totalPaid),
            cashierName: "Kasir",
            checkIn: o.createdAt.toISOString(),
            duration: 1,
            promoName: "-",
            pemanduList: [],
            status: "COMPLETED"
        });
    });

    // Sort by Date Descending
    invoiceGroups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return invoiceGroups;
}
