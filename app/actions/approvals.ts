"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session-helper";

export async function requestOrderVoid(orderId: string, reason: string) {
    const user = await getCurrentUser();
    
    await prisma.order.update({
        where: { id: orderId },
        data: {
            needsApproval: true,
            voidReason: reason,
            voidRequestBy: user.id
        }
    });
    
    revalidatePath("/admin/mobile/approvals");
}

export async function approveOrderAction(orderId: string, action: 'VOID' | 'DISCOUNT' | 'REJECT') {
    const user = await getCurrentUser();
    
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: { include: { product: true } } }
    });
    
    if (!order) return { success: false, error: "Order not found" };

    if (action === 'VOID') {
        // 1. Cancel Order
        await prisma.order.update({
            where: { id: orderId },
            data: {
                status: "CANCELLED",
                needsApproval: false,
                approvedBy: user.id
            }
        });

        // 2. Restore Stock (if applicable)
        for (const item of order.items) {
            if (!item.product.isService) {
                await prisma.product.update({
                    where: { id: item.productId },
                    data: { stock: { increment: item.qty } }
                });
            }
        }
    } else if (action === 'REJECT') {
        await prisma.order.update({
            where: { id: orderId },
            data: {
                needsApproval: false,
                approvedBy: user.id
            }
        });
    }

    revalidatePath("/admin/mobile/approvals");
    revalidatePath("/admin/mobile");
    return { success: true };
}

export async function getPendingApprovals() {
    // 1. Pending POs
    const pendingPOs = await prisma.purchaseOrder.findMany({
        where: { status: "PENDING" },
        include: { supplier: true, items: true }
    });

    // 2. Orders needing Approval (Void/Discount)
    const pendingOrders = await prisma.order.findMany({
        where: { needsApproval: true },
        include: { 
            items: { include: { product: true } },
            session: { include: { room: true } }
        }
    });

    return {
        purchaseOrders: pendingPOs,
        orders: pendingOrders
    };
}
