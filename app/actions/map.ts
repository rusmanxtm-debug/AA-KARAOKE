"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// --- Map Objects (Decorations) ---

export async function getMapObjects(floorId: number) {
    return await prisma.mapObject.findMany({
        where: { floorId },
    });
}

export async function createMapObject(data: {
    floorId: number;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    label?: string;
    rotation?: number;
}) {
    try {
        const newObject = await prisma.mapObject.create({
            data: {
                floorId: data.floorId,
                type: data.type,
                x: data.x,
                y: data.y,
                width: data.width,
                height: data.height,
                label: data.label,
                rotation: data.rotation || 0,
            },
        });
        revalidatePath("/kasir");
        return { success: true, data: newObject };
    } catch (error) {
        console.error("Error creating map object:", error);
        return { success: false, error: "Failed to create map object" };
    }
}

export async function updateMapObject(
    id: string,
    data: {
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        rotation?: number;
        label?: string;
    }
) {
    try {
        const updated = await prisma.mapObject.update({
            where: { id },
            data,
        });
        revalidatePath("/kasir");
        return { success: true, data: updated };
    } catch (error) {
        console.error("Error updating map object:", error);
        return { success: false, error: "Failed to update map object" };
    }
}

export async function deleteMapObject(id: string) {
    try {
        await prisma.mapObject.delete({
            where: { id },
        });
        revalidatePath("/kasir");
        return { success: true };
    } catch (error) {
        console.error("Error deleting map object:", error);
        return { success: false, error: "Failed to delete map object" };
    }
}

// --- Room Layout ---

export async function updateRoomLayout(
    id: string,
    data: {
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        rotation?: number;
    }
) {
    try {
        const updated = await prisma.room.update({
            where: { id },
            data,
        });
        revalidatePath("/kasir");
        return { success: true, data: updated };
    } catch (error) {
        console.error("Error updating room layout:", error);
        return { success: false, error: "Failed to update room layout" };
    }
}
