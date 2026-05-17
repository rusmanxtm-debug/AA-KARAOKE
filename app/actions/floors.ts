"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getFloors() {
    return await prisma.floor.findMany({
        orderBy: { level: 'asc' },
        include: { rooms: true }
    });
}

export async function addFloor(data: { name: string, level: number, branchId?: number | null }) {
    await prisma.floor.create({ data: {
        name: data.name,
        level: data.level,
        branchId: data.branchId ? Number(data.branchId) : null
    } });
    revalidatePath("/admin/floors");
    revalidatePath("/admin/rooms");
}

export async function updateFloor(id: number, data: { name: string, level: number, branchId?: number | null }) {
    await prisma.floor.update({
        where: { id },
        data: {
            name: data.name,
            level: data.level,
            branchId: data.branchId !== undefined ? (data.branchId ? Number(data.branchId) : null) : undefined
        }
    });
    revalidatePath("/admin/floors");
}

export async function deleteFloor(id: number) {
    // Check if rooms exist? For now, let's assume we can only delete empty floors or handle error
    try {
        await prisma.floor.delete({ where: { id } });
        revalidatePath("/admin/floors");
        return { success: true };
    } catch (error) {
        return { success: false, error: "Failed to delete floor. It might contain rooms." };
    }
}
