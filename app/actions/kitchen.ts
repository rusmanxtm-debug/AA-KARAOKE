"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/app/actions/audit";
import { getRates } from "@/lib/settings";
import { calculateItemTax } from "@/lib/tax-calculator";
import { restoreStock } from "@/lib/stock";
import { getCurrentUser } from "@/lib/session-helper";
import logger from "@/lib/logger";

export async function getKitchenOrders() {
    try {
        const orders = await prisma.order.findMany({
            where: {
                status: { in: ["PENDING", "PENDING_KITCHEN", "PREPARING", "READY_TO_SERVE"] }
            },
            include: {
                session: {
                    select: {
                        guestName: true,
                        roomId: true,
                        room: { select: { name: true } }
                    }
                },
                items: { include: { product: true } }
            },
            orderBy: { createdAt: "asc" }
        });
        logger.debug("Kitchen", `Fetched ${orders.length} active orders`);
        return orders;
    } catch (e) {
        logger.error("Kitchen", "Error fetching orders", e);
        return [];
    }
}

export async function updateOrderStatus(orderId: string, status: "PENDING" | "PREPARING" | "READY_TO_SERVE" | "COMPLETED" | "CANCELLED") {
    try {
        const updatedOrder = await prisma.order.update({
            where: { id: orderId },
            data: { status }
        });
        const { broadcast } = await import("@/lib/socket");
        await broadcast("order-update", { orderId, status });
        logger.info("Kitchen", `Order ${orderId.slice(-6)} → ${status}`);
        revalidatePath("/dapur");
        revalidatePath("/kasir");
        return { success: true, status: updatedOrder.status };
    } catch (e) {
        logger.error("Kitchen", `Error updating order ${orderId}`, e);
        throw e;
    }
}

// 1.5 Update Order Status helper
// ... (existing updateOrderStatus)

// Helper: Verify PIN via Cashier Action (Reusing logic)
import { verifyAdminPin } from "@/app/actions/cashier";

export async function declineOrder(orderId: string, pin: string, reason: string = "-") {
    // 1. Verify PIN
    const auth = await verifyAdminPin(pin);
    if (!auth.success) return { error: auth.message };

    try {
        // ... (rest of declineOrder logic)
        // ...
        // Re-implementing declineOrder body to ensure scope correctness
        // 2. Fetch Order Details
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { items: true }
        });

        if (!order) return { error: "Order not found" };

        // 3. Restore Stock
        const latestMovement = await prisma.stockMovement.findFirst({
            where: { referenceId: orderId },
            select: { warehouseId: true }
        });
        const warehouseId = latestMovement?.warehouseId || undefined;

        for (const item of order.items) {
            const product = await prisma.product.findUnique({ where: { id: item.productId }, include: { recipeItems: true } });
            if (product) {
                await restoreStock(product, item.qty, warehouseId, orderId, `Decline Order: ${reason}`);
            }
        }

        // 4. Revert Financials
        if (order.sessionId) {
            await prisma.roomSession.update({
                where: { id: order.sessionId },
                data: { totalAmount: { decrement: order.total } }
            });
        }

        // 5. Update Status
        await prisma.order.update({
            where: { id: orderId },
            data: { status: "CANCELLED" }
        });

        // 5.5 Audit Log
        await logActivity("CANCEL_ORDER", `Cancelled Order ${orderId.slice(-6)}. Reason: ${reason}. Auth: ${auth.user?.name}`, { orderId, reason });

        // 6. Broadcast
        const { broadcast } = await import("@/lib/socket");
        await broadcast("order-update", { orderId, status: "CANCELLED" });

        revalidatePath("/dapur");
        revalidatePath("/kasir");

        return { success: true };
    } catch (e) {
        console.error("[Kitchen] Error declining order:", e);
        return { error: "Failed to decline order" };
    }
}

export async function declineOrderItem(orderId: string, itemId: string, pin: string, reason: string = "-") {
    const auth = await verifyAdminPin(pin);
    if (!auth.success) return { error: auth.message };

    try {
        // ... (rest of declineOrderItem logic)
        // Re-implementing body
        // 1. Get Item Details
        const item = await prisma.orderItem.findUnique({
            where: { id: itemId },
            include: { order: true, product: true }
        });

        if (!item) return { error: "Item not found" };
        if (item.orderId !== orderId) return { error: "Item mismatch" };

        const itemTotal = item.price * item.qty;

        // 2. Restore Stock
        const latestMovement = await prisma.stockMovement.findFirst({
            where: { referenceId: orderId, productId: item.productId },
            select: { warehouseId: true }
        });
        const warehouseId = latestMovement?.warehouseId || undefined;

        const product = await prisma.product.findUnique({ where: { id: item.productId }, include: { recipeItems: true } });
        if (product) {
            await restoreStock(product, item.qty, warehouseId, orderId, `Decline Item: ${reason}`);
        }

        // 3. Update Order Total
        await prisma.order.update({
            where: { id: orderId },
            data: { total: { decrement: itemTotal } }
        });

        // 4. Update Session Total (if tied to session)
        if (item.order.sessionId) {
            await prisma.roomSession.update({
                where: { id: item.order.sessionId },
                data: { totalAmount: { decrement: itemTotal } }
            });
        }

        // 5. Delete Item
        await prisma.orderItem.delete({
            where: { id: itemId }
        });

        // 5.5 Audit Log
        await logActivity("CANCEL_ITEM", `Cancelled Item: ${item.product.name} (x${item.qty}). Reason: ${reason}. Auth: ${auth.user?.name}`, {
            orderId,
            itemId,
            itemName: item.product.name,
            qty: item.qty,
            reason
        });

        // 6. Check if Order is Empty
        const remainingItems = await prisma.orderItem.count({ where: { orderId } });
        let newStatus = item.order.status;

        if (remainingItems === 0) {
            await prisma.order.update({
                where: { id: orderId },
                data: { status: "CANCELLED" }
            });
            newStatus = "CANCELLED";
        }

        // 7. Broadcast
        const { broadcast } = await import("@/lib/socket");
        await broadcast("order-update", { orderId, status: newStatus });

        revalidatePath("/dapur");
        revalidatePath("/kasir");

        return { success: true };
    } catch (e) {
        console.error("[Kitchen] Error declining item:", e);
        return { error: "Failed to decline item" };
    }
}

export async function updateOrderItemQuantity(orderId: string, itemId: string, newQty: number, pin: string, reason: string = "-") {
    const auth = await verifyAdminPin(pin);
    if (!auth.success) return { error: auth.message };

    if (newQty < 0) return { error: "Quantity cannot be negative" };

    try {
        const item = await prisma.orderItem.findUnique({
            where: { id: itemId },
            include: { order: true, product: true }
        });

        if (!item) return { error: "Item not found" };
        if (item.orderId !== orderId) return { error: "Item mismatch" };
        if (newQty >= item.qty) return { error: "New quantity must be less than current quantity" };

        const diffQty = item.qty - newQty;
        // Logic similar to declineOrderItem but partial

        // 1. Restore Stock for Diff
        const latestMovement = await prisma.stockMovement.findFirst({
            where: { referenceId: orderId, productId: item.productId },
            select: { warehouseId: true }
        });
        const warehouseId = latestMovement?.warehouseId || undefined;

        const product = await prisma.product.findUnique({ where: { id: item.productId }, include: { recipeItems: true } });

        // Handle Recipe or Direct Stock
        if (product) {
            await restoreStock(product, diffQty, warehouseId, orderId, `Update Qty Reduction: ${reason}`);
        }

        // 2. Update Order Item
        await prisma.orderItem.update({
            where: { id: itemId },
            data: { qty: newQty }
        });

        // 3. Recalculate Totals using global tax calculator (branch-aware)
        const user = await getCurrentUser();
        const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(user.branchId);
        const reduction = calculateItemTax(item.price, diffQty, item.product.hasService, item.product.hasTax, SERVICE_RATE, TAX_RATE);
        const totalReduction = reduction.total;

        // 4. Update Order Total
        await prisma.order.update({
            where: { id: orderId },
            data: { total: { decrement: totalReduction } }
        });

        // 5. Update Session Total
        if (item.order.sessionId) {
            await prisma.roomSession.update({
                where: { id: item.order.sessionId },
                data: { totalAmount: { decrement: totalReduction } }
            });
        }

        // 6. Audit Log
        await logActivity("UPDATE_QTY", `Reduced Item: ${item.product.name} (${item.qty} -> ${newQty}). Reason: ${reason}. Auth: ${auth.user?.name}`, {
            orderId,
            itemId,
            oldQty: item.qty,
            newQty,
            reason
        });

        // 7. Broadcast
        const { broadcast } = await import("@/lib/socket");
        await broadcast("order-update", { orderId, status: "UPDATED" }); // Generic update

        revalidatePath("/dapur");
        revalidatePath("/kasir");

        return { success: true };

    } catch (e) {
        console.error("[Kitchen] Error updating item quantity:", e);
        return { error: "Failed to update item quantity" };
    }
}
