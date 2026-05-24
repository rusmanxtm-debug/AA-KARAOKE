"use server";

import prisma from "@/lib/prisma";

import { revalidatePath } from "next/cache";
import { logActivity } from "./audit";
import { getCurrentUser } from "@/lib/session-helper";

// --- ROOM ACTIONS ---

export async function getRooms() {
    return await prisma.room.findMany({
        orderBy: { id: "asc" },
        include: { floor: true }
    });
}

import { verifyLicense } from "@/lib/license";

export async function createRoom(data: any) {
    // 1. License Check
    const settings = await prisma.systemSetting.findUnique({ where: { key: "LICENSE_KEY" } });
    const licenseKey = settings?.value || "";
    const verification = verifyLicense(licenseKey);

    // Default Limit if No/Invalid License (e.g., Trial Mode)
    const MAX_ROOMS = verification.valid && verification.data ? verification.data.maxRooms : 1;
    const MAX_TABLES = verification.valid && verification.data && verification.data.maxTables ? verification.data.maxTables : 1; // Default 1 table if not licensed

    // Count existing rooms based on type
    const isTable = data.type === 'TABLE';

    if (isTable) {
        const currentTables = await prisma.room.count({ where: { type: 'TABLE' } });
        if (currentTables >= MAX_TABLES) {
            throw new Error(`License Limit Reached! Your license allows max ${MAX_TABLES} tables. Current: ${currentTables}.`);
        }
    } else {
        // Count non-table rooms (Standard, VIP, etc)
        const currentRooms = await prisma.room.count({ where: { type: { not: 'TABLE' } } });
        if (currentRooms >= MAX_ROOMS) {
            throw new Error(`License Limit Reached! Your license allows max ${MAX_ROOMS} KTV rooms. Current: ${currentRooms}.`);
        }
    }

    await prisma.room.create({
        data: {
            id: data.id,
            name: data.name,
            type: data.type,
            capacity: Number(data.capacity),
            pricePerHour: Number(data.pricePerHour),
            status: "AVAILABLE",
            floorId: data.floorId ? Number(data.floorId) : null,
            relayChannel: data.relayChannel ? Number(data.relayChannel) : null,
            relayAddress: data.relayAddress || null
        }
    });

    await logActivity("CREATE_ROOM", `Created room ${data.id} (${data.name})`, { id: data.id, type: data.type });
    revalidatePath("/admin/rooms");
    revalidatePath("/admin/floors");
}


export async function updateRoom(id: string, data: any) {
    await prisma.room.update({
        where: { id },
        data: {
            name: data.name,
            type: data.type,
            capacity: Number(data.capacity),
            pricePerHour: Number(data.pricePerHour),
            floorId: data.floorId ? Number(data.floorId) : null,
            relayChannel: data.relayChannel ? Number(data.relayChannel) : null,
            relayAddress: data.relayAddress || null
        }
    });

    await logActivity("UPDATE_ROOM", `Updated room ${id}`, { id });
    revalidatePath("/admin/rooms");
    revalidatePath("/admin/floors");
}

export async function deleteRoom(id: string) {
    await prisma.room.delete({
        where: { id }
    });

    await logActivity("DELETE_ROOM", `Deleted room ${id}`, { id });
    revalidatePath("/admin/rooms");
    revalidatePath("/admin/floors");
}

// --- NON-ROOM ITEMS (PRODUCT) ACTIONS ---

export async function getProducts(categoryFilter?: string) {
    const where = categoryFilter ? { category: categoryFilter } : {};
    return await prisma.product.findMany({
        where,
        orderBy: { name: "asc" }
    });
}

export async function createProduct(data: any) {
    await prisma.product.create({
        data: {
            name: data.name,
            category: data.category, // Equipment, Accessories, Services -> Maps to schema? 
            // Schema has specific enums or string. Let's assume string is fine or map it.
            // Schema: category String. 
            price: Number(data.price),
            stock: 999, // Default unlimited for 'non-room items' in this context? Or 0?
            isService: false // Can be added to form later
        }
    });
    revalidatePath("/admin/rooms"); // Revalidate rooms page as it shows items too
}

export async function updateProduct(id: number, data: any) {
    await prisma.product.update({
        where: { id },
        data: {
            name: data.name,
            category: data.category,
            price: Number(data.price),
        }
    });
    revalidatePath("/admin/rooms");
}

export async function deleteProduct(id: number) {
    await prisma.product.delete({
        where: { id }
    });
    revalidatePath("/admin/rooms");
}

// --- ROOM TYPE PRICING ACTIONS ---

export async function getRoomTypePricing() {
    // Branch-aware: return global + branch-specific
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const where: any = {};
    if (branchId) {
        where.OR = [
            { branchId: null },
            { branchId: branchId }
        ];
    }

    return await prisma.roomTypePricing.findMany({
        where,
        orderBy: [{ roomType: "asc" }, { startTime: "asc" }],
        include: {
            branch: {
                select: { id: true, name: true }
            }
        }
    });
}

export async function upsertRoomTypePricing(data: {
    id?: number;
    roomType: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    price: number;
    branchId?: number | null;
}) {
    const branchId = data.branchId !== undefined ? (data.branchId ? Number(data.branchId) : null) : null;

    if (data.id) {
        // Update existing by ID
        await prisma.roomTypePricing.update({
            where: { id: data.id },
            data: {
                roomType: data.roomType,
                shiftName: data.shiftName,
                startTime: data.startTime,
                endTime: data.endTime,
                price: data.price,
                branchId
            }
        });
    } else {
        // For nullable branchId composite keys, use find+create/update
        const existing = await prisma.roomTypePricing.findFirst({
            where: {
                roomType: data.roomType,
                shiftName: data.shiftName,
                branchId: branchId
            }
        });

        if (existing) {
            await prisma.roomTypePricing.update({
                where: { id: existing.id },
                data: {
                    startTime: data.startTime,
                    endTime: data.endTime,
                    price: data.price
                }
            });
        } else {
            await prisma.roomTypePricing.create({
                data: {
                    roomType: data.roomType,
                    shiftName: data.shiftName,
                    startTime: data.startTime,
                    endTime: data.endTime,
                    price: data.price,
                    branchId
                }
            });
        }
    }
    await logActivity("UPSERT_PRICING", `Updated pricing for ${data.roomType} - ${data.shiftName}`, { ...data });
    revalidatePath("/admin/rooms");
}

export async function deleteRoomTypePricing(id: number) {
    await prisma.roomTypePricing.delete({
        where: { id }
    });

    await logActivity("DELETE_PRICING", `Deleted pricing ID ${id}`, { id });
    revalidatePath("/admin/rooms");
}

// --- ROOM TYPE ACTIONS ---

export async function getRoomTypes() {
    return await prisma.roomType.findMany({
        orderBy: { id: "asc" }
    });
}

export async function createRoomType(data: { name: string; color: string; isTimeBased?: boolean; relatedProductId?: number; useRelay?: boolean; relayType?: string }) {
    await prisma.roomType.create({
        data: {
            name: data.name.toUpperCase(),
            color: data.color,
            isTimeBased: data.isTimeBased,
            relatedProductId: data.relatedProductId,
            useRelay: !!data.useRelay,
            relayType: data.useRelay ? data.relayType : null
        }
    });
    revalidatePath("/admin/rooms");
}

export async function updateRoomType(id: number, data: { name: string; color: string; isTimeBased?: boolean; relatedProductId?: number; useRelay?: boolean; relayType?: string }) {
    await prisma.roomType.update({
        where: { id },
        data: {
            name: data.name.toUpperCase(),
            color: data.color,
            isTimeBased: data.isTimeBased,
            relatedProductId: data.relatedProductId,
            useRelay: !!data.useRelay,
            relayType: data.useRelay ? data.relayType : null
        }
    });
    revalidatePath("/admin/rooms");
}

export async function deleteRoomType(id: number) {
    await prisma.roomType.delete({
        where: { id }
    });
    revalidatePath("/admin/rooms");
}

export async function saveRoomLayout(updates: { id: string, x: number, y: number, width: number, height: number }[]) {
    await Promise.all(updates.map(update =>
        prisma.room.update({
            where: { id: update.id },
            data: {
                x: update.x,
                y: update.y,
                width: update.width,
                height: update.height
            }
        })
    ));

    revalidatePath("/admin/rooms");
    revalidatePath("/admin/floors");
}
