"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session-helper";

export async function getStockMovements(filters?: {
    startDate?: Date;
    endDate?: Date;
    type?: string;
    productId?: number;
}) {
    const user = await getCurrentUser();
    const warehouseId = user.warehouseId;

    const where: any = {};

    if (warehouseId) {
        where.warehouseId = Number(warehouseId);
    }

    if (filters?.startDate || filters?.endDate) {
        where.createdAt = {};
        if (filters.startDate) where.createdAt.gte = filters.startDate;
        if (filters.endDate) where.createdAt.lte = filters.endDate;
    }

    if (filters?.type && filters.type !== "all") {
        where.type = filters.type;
    }

    if (filters?.productId) {
        where.productId = Number(filters.productId);
    }

    const movements = await prisma.stockMovement.findMany({
        where,
        include: {
            product: true
        },
        orderBy: {
            createdAt: "desc"
        }
    });

    return movements;
}

/**
 * Mengambil riwayat stok dari data ORDER (penjualan).
 * Berguna ketika tabel StockMovement masih kosong / belum digunakan.
 */
export async function getOrderBasedStockHistory(filters?: {
    startDate?: Date;
    endDate?: Date;
    productId?: number;
}) {
    const orderWhere: any = {
        status: { notIn: ["CANCELLED"] }
    };

    if (filters?.startDate || filters?.endDate) {
        orderWhere.createdAt = {};
        if (filters.startDate) orderWhere.createdAt.gte = filters.startDate;
        if (filters.endDate) orderWhere.createdAt.lte = filters.endDate;
    }

    const itemWhere: any = {
        order: orderWhere
    };

    if (filters?.productId) {
        itemWhere.productId = Number(filters.productId);
    }

    const items = await prisma.orderItem.findMany({
        where: itemWhere,
        include: {
            product: true,
            order: {
                select: {
                    id: true,
                    status: true,
                    type: true,
                    createdAt: true,
                    session: {
                        select: {
                            guestName: true,
                            room: { select: { name: true } }
                        }
                    }
                }
            }
        },
        orderBy: {
            order: { createdAt: "desc" }
        }
    });

    // Transform into a format similar to StockMovement
    return items.map(item => ({
        id: item.id,
        productId: item.productId,
        type: item.order.status === "CANCELLED" ? "CANCELLED" : "SALE",
        quantity: -item.qty,
        referenceId: item.orderId,
        notes: item.order.session
            ? `${item.order.session.room?.name || "Room"} - ${item.order.session.guestName || "Guest"}`
            : (item.order.type || "Direct Order"),
        createdAt: item.order.createdAt,
        product: item.product,
        orderType: item.order.type,
        orderStatus: item.order.status
    }));
}
