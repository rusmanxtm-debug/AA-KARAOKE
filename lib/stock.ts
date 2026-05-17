import prisma from "@/lib/prisma";

/**
 * Stock Management
 * Sentralisasi logika decrement/restore stok: Global → Warehouse → Movement
 */

export async function decrementStock(
    productId: number,
    qty: number,
    warehouseId?: number | string,
    referenceId?: string,
    notes: string = "Sale"
) {
    const whId = warehouseId ? Number(warehouseId) : undefined;

    // 1. Global stock
    await prisma.product.update({
        where: { id: productId },
        data: { stock: { decrement: qty } }
    });

    // 2. Warehouse stock + Movement
    if (whId) {
        await prisma.productStock.upsert({
            where: { productId_warehouseId: { productId, warehouseId: whId } },
            create: { productId, warehouseId: whId, stock: -qty },
            update: { stock: { decrement: qty } }
        });
        await prisma.stockMovement.create({
            data: {
                productId,
                warehouseId: whId,
                type: "SALE",
                quantity: -qty,
                referenceId,
                notes
            }
        });
    }
}

export async function decrementRecipeStock(
    product: any,
    qty: number,
    warehouseId?: number | string,
    referenceId?: string
) {
    if (product.recipeItems && product.recipeItems.length > 0) {
        for (const recipe of product.recipeItems) {
            await decrementStock(
                recipe.ingredientId,
                recipe.quantity * qty,
                warehouseId,
                referenceId,
                "Ingredient Usage"
            );
        }
    } else if (!product.isService) {
        await decrementStock(product.id, qty, warehouseId, referenceId, "Direct Product Sale");
    }
}

export async function restoreStock(
    product: any,
    qty: number,
    warehouseId?: number | string,
    referenceId?: string,
    notes: string = "Cancelled Order"
) {
    const whId = warehouseId ? Number(warehouseId) : undefined;

    if (product.recipeItems && product.recipeItems.length > 0) {
        for (const recipe of product.recipeItems) {
            // 1. Global stock
            await prisma.product.update({
                where: { id: recipe.ingredientId },
                data: { stock: { increment: recipe.quantity * qty } }
            });

            // 2. Warehouse stock + Movement
            if (whId) {
                await prisma.productStock.upsert({
                    where: { productId_warehouseId: { productId: recipe.ingredientId, warehouseId: whId } },
                    create: { productId: recipe.ingredientId, warehouseId: whId, stock: recipe.quantity * qty },
                    update: { stock: { increment: recipe.quantity * qty } }
                });
                await prisma.stockMovement.create({
                    data: {
                        productId: recipe.ingredientId,
                        warehouseId: whId,
                        type: "RESTORE",
                        quantity: recipe.quantity * qty,
                        referenceId,
                        notes
                    }
                });
            }
        }
    } else if (!product.isService) {
        // 1. Global stock
        await prisma.product.update({
            where: { id: product.id },
            data: { stock: { increment: qty } }
        });

        // 2. Warehouse stock + Movement
        if (whId) {
            await prisma.productStock.upsert({
                where: { productId_warehouseId: { productId: product.id, warehouseId: whId } },
                create: { productId: product.id, warehouseId: whId, stock: qty },
                update: { stock: { increment: qty } }
            });
            await prisma.stockMovement.create({
                data: {
                    productId: product.id,
                    warehouseId: whId,
                    type: "RESTORE",
                    quantity: qty,
                    referenceId,
                    notes
                }
            });
        }
    }
}
