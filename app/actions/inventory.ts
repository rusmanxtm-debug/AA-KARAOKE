"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session-helper";

export async function getInventoryItems() {
    const user = await getCurrentUser();
    const warehouseId = user.warehouseId;

    const products = await prisma.product.findMany({
        where: { deletedAt: null },
        include: {
            stocks: warehouseId ? { where: { warehouseId: Number(warehouseId) } } : false,
            branchPrices: true
        },
        orderBy: { name: "asc" }
    });

    if (warehouseId) {
        return products.map(p => ({
            ...p,
            stock: p.stocks?.[0]?.stock || 0
        }));
    }
    return products;
}

export async function createInventoryItem(data: any) {
    await prisma.product.create({
        data: {
            name: data.name,
            category: data.category,
            price: Number(data.price),
            cost: Number(data.cost || 0),
            stock: Number(data.stock || 0),
            minStock: Number(data.minStock || 10),
            unit: data.unit || "pcs",
            isService: data.category === "SERVICE" || data.type === "Service",
            showInCashier: data.showInCashier === "on" || data.showInCashier === true,
            showInCustomer: data.showInCustomer === "on" || data.showInCustomer === true,
            hasTax: data.hasTax === "on" || data.hasTax === true,
            hasService: data.hasService === "on" || data.hasService === true,
            isDiscountable: data.isDiscountable === "on" || data.isDiscountable === true,
            printerId: data.printerId ? Number(data.printerId) : null,
            imageUrl: data.imageUrl || null,
        }
    });
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/rooms"); // Updates rooms page too if relevant
}

export async function updateInventoryItem(id: number, data: any) {
    const updateData: any = {
        name: data.name,
        category: data.category,
        price: Number(data.price),
        unit: data.unit,
        showInCashier: data.showInCashier === "on" || data.showInCashier === true,
        showInCustomer: data.showInCustomer === "on" || data.showInCustomer === true,
        hasTax: data.hasTax === "on" || data.hasTax === true,
        hasService: data.hasService === "on" || data.hasService === true,
        isDiscountable: data.isDiscountable === "on" || data.isDiscountable === true,
        printerId: data.printerId ? Number(data.printerId) : null,
        imageUrl: data.imageUrl || null,
    };

    if (data.cost) updateData.cost = Number(data.cost);
    if (data.minStock) updateData.minStock = Number(data.minStock);
    if (data.category === "SERVICE") updateData.isService = true;

    await prisma.product.update({
        where: { id },
        data: updateData
    });
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/rooms");
}

export async function restockItem(id: number, quantity: number, cost?: number) {
    const user = await getCurrentUser();
    const warehouseId = user.warehouseId;

    if (!warehouseId) {
        throw new Error("Anda tidak memiliki akses gudang untuk melakukan restock.");
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new Error("Product not found");

    // 1. Update Global Stock (Legacy)
    const newGlobalStock = product.stock + quantity;
    const newCost = cost !== undefined ? cost : product.cost;

    await prisma.product.update({
        where: { id },
        data: {
            stock: newGlobalStock,
            cost: newCost,
        }
    });

    // 2. Update Warehouse Stock
    await prisma.productStock.upsert({
        where: {
            productId_warehouseId: {
                productId: id,
                warehouseId: Number(warehouseId)
            }
        },
        create: {
            productId: id,
            warehouseId: Number(warehouseId),
            stock: quantity
        },
        update: {
            stock: { increment: quantity }
        }
    });

    // 3. Create StockMovement
    await prisma.stockMovement.create({
        data: {
            productId: id,
            warehouseId: Number(warehouseId),
            type: "ADJUSTMENT",
            quantity: quantity,
            notes: "Manual stock adjustment"
        }
    });

    revalidatePath("/admin/inventory");
}

export async function deleteInventoryItem(id: number) {
    await prisma.product.update({
        where: { id },
        data: { deletedAt: new Date() }
    });
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/rooms");
}

export async function toggleShowInCashier(id: number, currentState: boolean) {
    await prisma.product.update({
        where: { id },
        data: { showInCashier: !currentState }
    });
    revalidatePath("/admin/inventory");
}

// --- RECIPE ACTIONS ---

export async function getProductRecipes(productId: number) {
    return await prisma.recipe.findMany({
        where: { productId },
        include: {
            ingredient: true
        }
    });
}

export async function upsertRecipe(productId: number, ingredientId: number, quantity: number) {
    // Check if recipe exists
    const existing = await prisma.recipe.findUnique({
        where: {
            productId_ingredientId: {
                productId,
                ingredientId
            }
        }
    });

    if (existing) {
        await prisma.recipe.update({
            where: { id: existing.id },
            data: { quantity }
        });
    } else {
        await prisma.recipe.create({
            data: {
                productId,
                ingredientId,
                quantity
            }
        });
    }
    revalidatePath("/admin/inventory");
}

export async function deleteRecipe(recipeId: number) {
    await prisma.recipe.delete({
        where: { id: recipeId }
    });
    revalidatePath("/admin/inventory");
}

export async function updateProductBranchPrices(productId: number, pricesData: { branchId: number; price: number | null }[]) {
    // We execute this as a transaction: delete old overrides for this product, then create the new ones
    
    // Using a simple loop or transaction
    const operations = [
        prisma.branchProductPrice.deleteMany({
            where: { productId }
        })
    ];

    const validPrices = pricesData.filter(p => p.price !== null && p.price !== undefined);
    
    if (validPrices.length > 0) {
        operations.push(
            prisma.branchProductPrice.createMany({
                data: validPrices.map(p => ({
                    productId,
                    branchId: p.branchId,
                    price: Number(p.price)
                }))
            })
        );
    }

    await prisma.$transaction(operations);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/settings/branches"); // also refresh settings
}

// --- PRODUCT CATEGORY ACTIONS ---

export async function getProductCategories() {
    return await prisma.productCategory.findMany({
        orderBy: { name: "asc" }
    });
}

export async function createProductCategory(name: string) {
    if (!name) throw new Error("Name is required");
    await prisma.productCategory.create({
        data: { name: name.trim() }
    });
    revalidatePath("/admin/inventory");
}

export async function updateProductCategory(id: number, name: string) {
    if (!name) throw new Error("Name is required");
    await prisma.productCategory.update({
        where: { id },
        data: { name: name.trim() }
    });
    revalidatePath("/admin/inventory");
}

export async function deleteProductCategory(id: number) {
    await prisma.productCategory.delete({
        where: { id }
    });
    revalidatePath("/admin/inventory");
}

export async function syncGlobalStock() {
    const products = await prisma.product.findMany({
        where: { isService: false, deletedAt: null },
        include: { stocks: true }
    });

    const operations = products
        .filter(p => p.stocks.length > 0) // HANYA sinkronkan jika ada data gudang
        .map(p => {
            const totalWarehouseStock = p.stocks.reduce((sum, s) => sum + s.stock, 0);
            return prisma.product.update({
                where: { id: p.id },
                data: { stock: totalWarehouseStock }
            });
        });

    if (operations.length === 0) {
        return { success: false, message: "Tidak ada data stok gudang untuk disinkronkan." };
    }

    await prisma.$transaction(operations);
    revalidatePath("/admin/inventory");
    return { success: true, count: operations.length };
}
