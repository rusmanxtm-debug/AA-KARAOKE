"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getActiveShift } from "@/app/actions/shift";
import { getSettings } from "@/lib/settings";
import { decrementStock } from "@/lib/stock";

export async function getRoomSession(roomId: string) {
    const room = await prisma.room.findUnique({
        where: { id: roomId },
        include: {
            sessions: {
                where: { endTime: null },
                orderBy: { startTime: 'desc' },
                take: 1,
                include: {
                    orders: {
                        include: {
                            items: {
                                include: {
                                    product: true
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    if (!room) return { error: "Room not found" };

    const activeSession = room.sessions[0] || null;
    const pricing = await prisma.roomTypePricing.findMany();

    // Additional data for bill calculation (matching POS logic)
    const roomTypes = await prisma.roomType.findMany();
    const activePromos = await prisma.promo.findMany({
        where: { active: true }
    });
    const settings = await getSettings('taxRate', 'serviceRate');

    return { room, session: activeSession, pricing, roomTypes, activePromos, settings };
}

export async function getMenu() {
    return await prisma.product.findMany({
        where: {
            showInCustomer: true,
            deletedAt: null
        },
        orderBy: { category: "asc" }
    });
}

export async function placeFNBOrder(sessionId: string, items: { productId: number, qty: number }[]) {
    // Reusing logic from cashier could be better, but separating for safety is also good.
    // For now, simple implementation

    let total = 0;
    const orderItemsData = [];

    for (const item of items) {
        const product = await prisma.product.findUnique({ where: { id: item.productId } });
        if (!product) continue;

        total += product.price * item.qty;
        orderItemsData.push({
            productId: item.productId,
            qty: item.qty,
            price: product.price
        });

        // Stock management
        if (!product.isService) {
            await decrementStock(item.productId, item.qty);
        }
    }

    const activeShift = await getActiveShift();

    const newOrder = await prisma.order.create({
        data: {
            sessionId,
            shiftId: activeShift?.id,
            status: "PENDING_KITCHEN",
            total,
            items: { create: orderItemsData }
        }
    });

    await prisma.roomSession.update({
        where: { id: sessionId },
        data: { totalAmount: { increment: total } }
    });

    // Broadcast new order
    const { broadcast } = await import("@/lib/socket");
    await broadcast("new-order", { sessionId });

    // Trigger Printing
    try {
        const { printOrderToKitchen } = await import("@/app/actions/printing");
        await printOrderToKitchen(newOrder.id);
    } catch (e) {
        console.error("[Customer] Printing failed:", e);
    }


    revalidatePath("/mobile");
    revalidatePath("/kasir");
}

export async function toggleCallStaff(roomId: string, calling: boolean) {
    await prisma.room.update({
        where: { id: roomId },
        data: { callingStaff: calling }
    });
    const { broadcast } = await import("@/lib/socket");
    await broadcast("call-staff", { roomId, calling });

    revalidatePath("/kasir");
    revalidatePath("/mobile");
}
