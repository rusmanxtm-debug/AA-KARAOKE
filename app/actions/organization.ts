"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// --- BRANCH ACTIONS ---

export async function getBranches() {
    return await prisma.branch.findMany({
        orderBy: { name: "asc" },
        include: {
            _count: {
                select: {
                    warehouses: true,
                    users: true,
                    settings: true,
                    productPrices: true,
                    promos: true,
                    roomTypePricings: true
                }
            }
        }
    });
}

export async function createBranch(data: { name: string; location?: string }) {
    await prisma.branch.create({
        data: {
            name: data.name,
            location: data.location
        }
    });
    revalidatePath("/admin/settings/branches");
}

export async function updateBranch(id: number, data: { name: string; location?: string }) {
    await prisma.branch.update({
        where: { id },
        data: {
            name: data.name,
            location: data.location
        }
    });
    revalidatePath("/admin/settings/branches");
}

export async function deleteBranch(id: number) {
    await prisma.branch.delete({
        where: { id }
    });
    revalidatePath("/admin/settings/branches");
}

// --- WAREHOUSE ACTIONS ---

export async function getWarehouses() {
    return await prisma.warehouse.findMany({
        orderBy: { name: "asc" },
        include: {
            branch: true,
            _count: {
                select: {
                    stocks: true,
                    users: true
                }
            }
        }
    });
}

export async function createWarehouse(data: { name: string; branchId: number }) {
    await prisma.warehouse.create({
        data: {
            name: data.name,
            branchId: Number(data.branchId)
        }
    });
    revalidatePath("/admin/settings/warehouses");
}

export async function updateWarehouse(id: number, data: { name: string; branchId: number }) {
    await prisma.warehouse.update({
        where: { id },
        data: {
            name: data.name,
            branchId: Number(data.branchId)
        }
    });
    revalidatePath("/admin/settings/warehouses");
}

export async function deleteWarehouse(id: number) {
    await prisma.warehouse.delete({
        where: { id }
    });
    revalidatePath("/admin/settings/warehouses");
}

// --- BRANCH SETTINGS ACTIONS ---

/**
 * Get all settings for a specific branch
 */
export async function getBranchSettings(branchId: number) {
    const settings = await prisma.branchSetting.findMany({
        where: { branchId }
    });
    return settings.reduce((acc: Record<string, string>, curr: { key: string; value: string }) => {
        acc[curr.key] = curr.value;
        return acc;
    }, {} as Record<string, string>);
}

/**
 * Upsert branch settings (key-value pairs)
 * Only keys with values override global SystemSetting
 */
export async function updateBranchSettings(branchId: number, data: Record<string, string>) {
    for (const [key, value] of Object.entries(data)) {
        if (value === '' || value === undefined) {
            // Remove override → fall back to global
            await prisma.branchSetting.deleteMany({
                where: { branchId, key }
            });
        } else {
            await prisma.branchSetting.upsert({
                where: {
                    branchId_key: { branchId, key }
                },
                update: { value: String(value) },
                create: { branchId, key, value: String(value) }
            });
        }
    }
    revalidatePath("/admin/settings/branches");
    revalidatePath("/kasir");
}

// --- BRANCH PRODUCT PRICE ACTIONS ---

/**
 * Get all price overrides for a specific branch
 */
export async function getBranchProductPrices(branchId: number) {
    return await prisma.branchProductPrice.findMany({
        where: { branchId },
        include: {
            product: {
                select: { id: true, name: true, price: true, category: true }
            }
        },
        orderBy: { product: { name: "asc" } }
    });
}

/**
 * Set a product price override for a specific branch
 * If price is null/0, removes the override (falls back to default)
 */
export async function upsertBranchProductPrice(branchId: number, productId: number, price: number | null) {
    if (!price || price <= 0) {
        // Remove override
        await prisma.branchProductPrice.deleteMany({
            where: { branchId, productId }
        });
    } else {
        await prisma.branchProductPrice.upsert({
            where: {
                branchId_productId: { branchId, productId }
            },
            update: { price },
            create: { branchId, productId, price }
        });
    }
    revalidatePath("/admin/settings/branches");
    revalidatePath("/kasir");
}

/**
 * Batch update product prices for a branch
 */
export async function batchUpdateBranchProductPrices(branchId: number, prices: { productId: number; price: number | null }[]) {
    for (const { productId, price } of prices) {
        await upsertBranchProductPrice(branchId, productId, price);
    }
    revalidatePath("/admin/settings/branches");
    revalidatePath("/kasir");
}

/**
 * Delete a specific branch product price override
 */
export async function deleteBranchProductPrice(branchId: number, productId: number) {
    await prisma.branchProductPrice.deleteMany({
        where: { branchId, productId }
    });
    revalidatePath("/admin/settings/branches");
    revalidatePath("/kasir");
}
