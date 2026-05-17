"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getWaitlist() {
    return await prisma.waitlist.findMany({
        where: {
            status: "WAITING"
        },
        orderBy: {
            priority: "asc"
        }
    });
}

export async function addToWaitlist(data: {
    name: string;
    phone: string;
    guests: number;
    roomType: string;
    notes?: string;
    memberId?: string;
}) {
    // Get max priority to append to end
    const lastItem = await prisma.waitlist.findFirst({
        orderBy: { priority: "desc" }
    });
    const newPriority = (lastItem?.priority || 0) + 1;

    await prisma.waitlist.create({
        data: {
            name: data.name,
            phone: data.phone,
            guests: data.guests,
            roomType: data.roomType,
            notes: data.notes,
            priority: newPriority,
            status: "WAITING",
            memberId: data.memberId || undefined
        }
    });

    revalidatePath("/kasir/waitlist");
}

export async function updatePriority(id: number, direction: 'UP' | 'DOWN') {
    const item = await prisma.waitlist.findUnique({ where: { id } });
    if (!item) return;

    const currentPriority = item.priority;
    const targetPriority = direction === 'UP' ? currentPriority - 1 : currentPriority + 1;

    if (targetPriority < 1) return;

    // Find item to swap with
    const swapItem = await prisma.waitlist.findFirst({
        where: {
            priority: targetPriority,
            status: "WAITING"
        }
    });

    if (swapItem) {
        // Swap priorities
        await prisma.$transaction([
            prisma.waitlist.update({
                where: { id: item.id },
                data: { priority: targetPriority }
            }),
            prisma.waitlist.update({
                where: { id: swapItem.id },
                data: { priority: currentPriority }
            })
        ]);
        revalidatePath("/kasir/waitlist");
    }
}

export async function removeFromWaitlist(id: number, newStatus: 'CANCELLED' | 'COMPLETED' = 'CANCELLED') {
    await prisma.waitlist.update({
        where: { id },
        data: { status: newStatus }
    });

    // Reorder remaining items could be added here, but logically simple deletion is fine for now.
    // Gaps in priority are acceptable or can be cleaned up periodically.

    revalidatePath("/kasir/waitlist");
}
export async function assignToRoom(waitlistId: number, roomId: string, durationHours: number) {
    const waitlistEntry = await prisma.waitlist.findUnique({ where: { id: waitlistId } });
    if (!waitlistEntry) throw new Error("Waitlist entry not found");

    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room || room.status === "OCCUPIED") throw new Error("Room is not available");

    // Transactional update
    await prisma.$transaction(async (tx) => {
        // 1. Create Session
        await tx.roomSession.create({
            data: {
                roomId,
                guestName: waitlistEntry.name,
                status: "ACTIVE",
                duration: durationHours,
                memberId: waitlistEntry.memberId
            }
        });

        // 2. Update Room
        const crypto = require('crypto');
        const newToken = crypto.randomUUID();
        await tx.room.update({
            where: { id: roomId },
            data: {
                status: "OCCUPIED",
                token: newToken
            }
        });

        // 3. Mark Waitlist as Completed
        await tx.waitlist.update({
            where: { id: waitlistId },
            data: { status: "COMPLETED" }
        });
    });

    revalidatePath("/kasir");
    revalidatePath("/kasir/waitlist");
}
