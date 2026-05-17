"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session-helper";

/**
 * Get promos — branch-aware
 * Returns: global promos (branchId = null) + branch-specific promos
 */
export async function getPromos() {
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const where: any = {};
    if (branchId) {
        where.OR = [
            { branchId: null },     // Global promos
            { branchId: branchId }  // Branch-specific promos
        ];
    }

    return await prisma.promo.findMany({
        where,
        orderBy: { id: 'asc' },
        include: {
            branch: {
                select: { id: true, name: true }
            }
        }
    });
}

/**
 * Get ALL promos (for admin — no branch filter)
 */
export async function getAllPromos() {
    return await prisma.promo.findMany({
        orderBy: { id: 'asc' },
        include: {
            branch: {
                select: { id: true, name: true }
            }
        }
    });
}

export async function upsertPromo(data: any) {
    const { id, ...rest } = data;

    // Remove relation objects that Prisma cannot handle directly in 'data'
    // especially when they come from an 'include' query
    delete rest.branch;

    // Ensure branchId is properly typed
    if (rest.branchId !== undefined) {
        rest.branchId = rest.branchId ? Number(rest.branchId) : null;
    }

    if (id) {
        await prisma.promo.update({
            where: { id },
            data: rest
        });
    } else {
        await prisma.promo.create({
            data: rest
        });
    }

    revalidatePath("/admin/discounts");
    revalidatePath("/kasir");
}

export async function deletePromo(id: number) {
    await prisma.promo.delete({
        where: { id }
    });

    revalidatePath("/admin/discounts");
    revalidatePath("/kasir");
}
