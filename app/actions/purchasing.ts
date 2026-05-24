"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session-helper";

// --- Supplier Actions ---

export async function getSuppliers() {
    return await prisma.supplier.findMany({
        orderBy: { name: "asc" }
    });
}

export async function createSupplier(data: { name: string; contact?: string; category?: string }) {
    await prisma.supplier.create({
        data: {
            name: data.name,
            contact: data.contact,
            category: data.category
        }
    });
    revalidatePath("/admin/purchasing");
}

// --- Purchase Order Actions ---

export async function getPurchaseOrders() {
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const where: any = {};
    if (branchId) {
        where.branchId = branchId;
    }

    return await prisma.purchaseOrder.findMany({
        where,
        include: {
            supplier: true,
            items: true,
            payments: {
                orderBy: { date: "desc" }
            }
        },
        orderBy: { date: "desc" }
    });
}

// ... existing createPurchaseOrder and updatePOStatus functions ...

export async function createPurchaseOrder(data: {
    supplierId: number;
    items: { name: string; qty: number; price: number; productId?: number }[];
    expectedDate?: Date;
    notes?: string;
    type?: string;
    deliveryNote?: string;
}) {
    const user = await getCurrentUser();
    const branchId = user.branchId;
    let warehouseId = user.warehouseId;

    if (!warehouseId) {
        const defaultWarehouse = await prisma.warehouse.findFirst({ orderBy: { id: 'asc' } });
        if (defaultWarehouse) {
            warehouseId = defaultWarehouse.id;
        }
    }

    const totalAmount = data.items.reduce((sum, item) => sum + (item.qty * item.price), 0);
    const isDirect = data.type === "DIRECT_INVOICE";

    const po = await prisma.purchaseOrder.create({
        data: {
            supplierId: Number(data.supplierId),
            deliveryDate: data.expectedDate,
            notes: data.notes,
            status: isDirect ? "DELIVERED" : "PENDING",
            deliveryNote: isDirect ? data.deliveryNote : null,
            receivedAt: isDirect ? new Date() : null,
            paymentStatus: "UNPAID",
            isPaid: false,
            totalPaid: 0,
            totalAmount,
            branchId,
            warehouseId,
            items: {
                create: data.items.map(item => ({
                    itemName: item.name,
                    quantity: Number(item.qty),
                    price: Number(item.price),
                    productId: item.productId ? Number(item.productId) : undefined
                }))
            }
        },
        include: { items: true }
    });

    if (isDirect) {
        for (const item of po.items) {
            if (item.productId) {
                await prisma.product.update({
                    where: { id: item.productId },
                    data: {
                        stock: { increment: item.quantity }
                    }
                });
                await recalculateAverageCost(item.productId);

                if (warehouseId) {
                    await prisma.productStock.upsert({
                        where: {
                            productId_warehouseId: {
                                productId: item.productId,
                                warehouseId: warehouseId
                            }
                        },
                        create: {
                            productId: item.productId,
                            warehouseId: warehouseId,
                            stock: item.quantity
                        },
                        update: {
                            stock: { increment: item.quantity }
                        }
                    });
                    await prisma.stockMovement.create({
                        data: {
                            productId: item.productId,
                            warehouseId: warehouseId,
                            type: "DIRECT_RECEIPT",
                            quantity: item.quantity,
                            referenceId: po.id,
                            notes: `Direct Invoice/Receipt ${po.id.slice(-6)} (Ref: ${data.deliveryNote || '-'})`
                        }
                    });
                }
            }
        }
        revalidatePath("/admin/inventory");
    }

    revalidatePath("/admin/purchasing");
}

export async function updatePOStatus(id: string, status: string, deliveryNote?: string, receivedDate?: Date) {
    if (status === "DELIVERED") {
        const order = await prisma.purchaseOrder.findUnique({
            where: { id },
            include: { items: true }
        });

        if (order && order.status !== "DELIVERED") {
            let targetWarehouseId = order.warehouseId;
            if (!targetWarehouseId) {
                const defaultWarehouse = await prisma.warehouse.findFirst({ orderBy: { id: 'asc' } });
                if (defaultWarehouse) {
                    targetWarehouseId = defaultWarehouse.id;
                    await prisma.purchaseOrder.update({
                        where: { id: order.id },
                        data: { warehouseId: targetWarehouseId }
                    });
                }
            }

            for (const item of order.items) {
                if (item.productId) {
                    await prisma.product.update({
                        where: { id: item.productId },
                        data: {
                            stock: { increment: item.quantity }
                        }
                    });
                    await recalculateAverageCost(item.productId);

                    if (targetWarehouseId) {
                        await prisma.productStock.upsert({
                            where: {
                                productId_warehouseId: {
                                    productId: item.productId,
                                    warehouseId: targetWarehouseId
                                }
                            },
                            create: {
                                productId: item.productId,
                                warehouseId: targetWarehouseId,
                                stock: item.quantity
                            },
                            update: {
                                stock: { increment: item.quantity }
                            }
                        });
                        await prisma.stockMovement.create({
                            data: {
                                productId: item.productId,
                                warehouseId: targetWarehouseId,
                                type: "PO_RECEIPT",
                                quantity: item.quantity,
                                referenceId: order.id,
                                notes: `Received from PO ${order.id.slice(-6)} (DN: ${deliveryNote || '-'})`
                            }
                        });
                    }
                }
            }
        }
    }

    await prisma.purchaseOrder.update({
        where: { id },
        data: {
            status,
            deliveryNote,
            receivedAt: receivedDate
        }
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin/purchasing");
}

export async function deletePurchaseOrder(id: string) {
    const po = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { items: true }
    });

    if (!po) return;

    const productIdsToRecalculate = po.items
        .filter(item => item.productId !== null)
        .map(item => item.productId as number);

    if (po.status === "DELIVERED") {
        const warehouseId = po.warehouseId;
        for (const item of po.items) {
            if (item.productId) {
                await prisma.product.update({
                    where: { id: item.productId },
                    data: { stock: { decrement: item.quantity } }
                });

                if (warehouseId) {
                    await prisma.productStock.updateMany({
                        where: { productId: item.productId, warehouseId: warehouseId },
                        data: { stock: { decrement: item.quantity } }
                    });
                    await prisma.stockMovement.create({
                        data: {
                            productId: item.productId,
                            warehouseId: warehouseId,
                            type: "PO_DELETE",
                            quantity: -item.quantity,
                            referenceId: po.id,
                            notes: `Reversal from deleted PO/Invoice ${po.id.slice(-6)}`
                        }
                    });
                }
            }
        }
        revalidatePath("/admin/inventory");
    }

    await prisma.purchaseOrderItem.deleteMany({ where: { poId: id } });
    await prisma.purchasePayment.deleteMany({ where: { poId: id } });
    await prisma.purchaseOrder.delete({ where: { id } });

    for (const pid of productIdsToRecalculate) {
        await recalculateAverageCost(pid);
    }

    revalidatePath("/admin/purchasing");
}

export async function updatePurchaseOrder(id: string, data: {
    supplierId: number;
    items: { name: string; qty: number; price: number; productId?: number }[];
    expectedDate?: Date;
    notes?: string;
    deliveryNote?: string;
}) {
    const oldPo = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { items: true }
    });

    if (!oldPo) throw new Error("PO not found");

    const productIdsToRecalculate = new Set<number>();
    oldPo.items.forEach(i => { if (i.productId) productIdsToRecalculate.add(i.productId); });

    const totalAmount = data.items.reduce((sum, item) => sum + (item.qty * item.price), 0);
    const isDelivered = oldPo.status === "DELIVERED";
    let warehouseId = oldPo.warehouseId;

    if (isDelivered) {
        for (const item of oldPo.items) {
            if (item.productId) {
                await prisma.product.update({
                    where: { id: item.productId },
                    data: { stock: { decrement: item.quantity } }
                });

                if (warehouseId) {
                    await prisma.productStock.updateMany({
                        where: { productId: item.productId, warehouseId: warehouseId },
                        data: { stock: { decrement: item.quantity } }
                    });
                }
            }
        }
    }

    await prisma.purchaseOrderItem.deleteMany({ where: { poId: id } });

    const updatedPo = await prisma.purchaseOrder.update({
        where: { id },
        data: {
            supplierId: Number(data.supplierId),
            deliveryDate: data.expectedDate,
            notes: data.notes,
            deliveryNote: data.deliveryNote || oldPo.deliveryNote,
            totalAmount,
            paymentStatus: oldPo.totalPaid >= totalAmount ? "PAID" : (oldPo.totalPaid > 0 ? "PARTIAL" : "UNPAID"),
            isPaid: oldPo.totalPaid >= totalAmount && totalAmount > 0,
            items: {
                create: data.items.map(item => ({
                    itemName: item.name,
                    quantity: Number(item.qty),
                    price: Number(item.price),
                    productId: item.productId ? Number(item.productId) : undefined
                }))
            }
        },
        include: { items: true }
    });

    if (isDelivered) {
        if (!warehouseId) {
            const defaultWarehouse = await prisma.warehouse.findFirst({ orderBy: { id: 'asc' } });
            if (defaultWarehouse) warehouseId = defaultWarehouse.id;
        }

        for (const item of updatedPo.items) {
            if (item.productId) {
                productIdsToRecalculate.add(item.productId);
                await prisma.product.update({
                    where: { id: item.productId },
                    data: {
                        stock: { increment: item.quantity }
                    }
                });

                if (warehouseId) {
                    await prisma.productStock.upsert({
                        where: {
                            productId_warehouseId: {
                                productId: item.productId,
                                warehouseId: warehouseId
                            }
                        },
                        create: {
                            productId: item.productId,
                            warehouseId: warehouseId,
                            stock: item.quantity
                        },
                        update: {
                            stock: { increment: item.quantity }
                        }
                    });
                }
            }
        }
        revalidatePath("/admin/inventory");
    }

    for (const pid of productIdsToRecalculate) {
        await recalculateAverageCost(pid);
    }

    revalidatePath("/admin/purchasing");
}

export async function recordPOPayment(data: {
    poId: string;
    amount: number;
    method: string;
    notes?: string;
    date: Date;
}) {
    const user = await getCurrentUser();
    const po = await prisma.purchaseOrder.findUnique({
        where: { id: data.poId },
        include: { supplier: true }
    });

    if (!po) throw new Error("PO not found");

    const newTotalPaid = po.totalPaid + data.amount;
    let newPaymentStatus = "PARTIAL";
    let newIsPaid = false;

    if (newTotalPaid >= po.totalAmount) {
        newPaymentStatus = "PAID";
        newIsPaid = true;
    } else if (newTotalPaid <= 0) {
        newPaymentStatus = "UNPAID";
        newIsPaid = false;
    }

    // 1. Create Expense (Link to Cash / Kas Utama)
    const expense = await prisma.expense.create({
        data: {
            amount: data.amount,
            category: "PURCHASING",
            description: `Payment for PO ${po.id.slice(-6)} - ${po.supplier.name}. ${data.notes || ""}`,
            date: data.date,
            branchId: po.branchId,
            userId: user.id
        }
    });

    // 2. Create Payment Record
    await prisma.purchasePayment.create({
        data: {
            poId: data.poId,
            amount: data.amount,
            method: data.method,
            notes: data.notes,
            date: data.date,
            expenseId: expense.id
        }
    });

    // 3. Update PO
    await prisma.purchaseOrder.update({
        where: { id: data.poId },
        data: {
            totalPaid: newTotalPaid,
            paymentStatus: newPaymentStatus,
            isPaid: newIsPaid
        }
    });

    revalidatePath("/admin/purchasing");
    revalidatePath("/admin/reports");
    revalidatePath("/admin/mobile/reports");

    return { success: true };
}

export async function approvePurchaseOrder(id: string) {
    const user = await getCurrentUser();
    
    await prisma.purchaseOrder.update({
        where: { id },
        data: {
            status: "ORDERED",
            approvedBy: user.id,
            approvedAt: new Date()
        }
    });
    
    revalidatePath("/admin/purchasing");
    revalidatePath("/admin/mobile/approvals");
}

export async function receivePurchaseOrder(data: {
    poId: string;
    deliveryNote: string;
    receivedDate: Date;
    items: { id: string; productId?: number; actualQty: number }[];
}) {
    const order = await prisma.purchaseOrder.findUnique({
        where: { id: data.poId },
        include: { items: true }
    });

    if (!order) throw new Error("PO not found");

    if (order.status !== "PENDING" && order.status !== "ORDERED") {
        throw new Error("PO status cannot be received again");
    }

    let targetWarehouseId = order.warehouseId;
    if (!targetWarehouseId) {
        const defaultWarehouse = await prisma.warehouse.findFirst({ orderBy: { id: 'asc' } });
        if (defaultWarehouse) {
            targetWarehouseId = defaultWarehouse.id;
            await prisma.purchaseOrder.update({
                where: { id: order.id },
                data: { warehouseId: targetWarehouseId }
            });
        }
    }

    let isPartial = false;
    let totalAmount = 0;

    for (const itemInput of data.items) {
        const itemObj = order.items.find(i => i.id === itemInput.id);
        if (itemObj) {
            const actualQty = Number(itemInput.actualQty);
            if (actualQty < itemObj.quantity) {
                isPartial = true;
            }
            
            await prisma.purchaseOrderItem.update({
                where: { id: itemObj.id },
                data: { quantity: actualQty }
            });

            totalAmount += (actualQty * itemObj.price);

            if (actualQty > 0 && itemObj.productId) {
                await prisma.product.update({
                    where: { id: itemObj.productId },
                    data: {
                        stock: { increment: actualQty }
                    }
                });
                await recalculateAverageCost(itemObj.productId);

                if (targetWarehouseId) {
                    await prisma.productStock.upsert({
                        where: {
                            productId_warehouseId: {
                                productId: itemObj.productId,
                                warehouseId: targetWarehouseId
                            }
                        },
                        create: {
                            productId: itemObj.productId,
                            warehouseId: targetWarehouseId,
                            stock: actualQty
                        },
                        update: {
                            stock: { increment: actualQty }
                        }
                    });
                    await prisma.stockMovement.create({
                        data: {
                            productId: itemObj.productId,
                            warehouseId: targetWarehouseId,
                            type: "PO_RECEIPT",
                            quantity: actualQty,
                            referenceId: order.id,
                            notes: `Penerimaan Barang PO ${order.id.slice(-6)} (DN: ${data.deliveryNote || '-'})`
                        }
                    });
                }
            }
        }
    }

    const newStatus = isPartial ? "PARTIAL_RECEIVED" : "RECEIVED";

    await prisma.purchaseOrder.update({
        where: { id: data.poId },
        data: {
            status: newStatus,
            deliveryNote: data.deliveryNote,
            receivedAt: data.receivedDate,
            totalAmount: totalAmount
        }
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin/purchasing");
    return { success: true };
}

export async function createInvoiceFromPO(data: {
    poId: string;
    invoiceNumber: string;
    invoiceDate: Date;
    notes?: string;
}) {
    const order = await prisma.purchaseOrder.findUnique({
        where: { id: data.poId },
        include: { items: true }
    });

    if (!order) throw new Error("PO not found");

    const isAlreadyReceived = order.status === "RECEIVED" || order.status === "PARTIAL_RECEIVED";
    let targetWarehouseId = order.warehouseId;

    if (!isAlreadyReceived) {
        if (!targetWarehouseId) {
            const defaultWarehouse = await prisma.warehouse.findFirst({ orderBy: { id: 'asc' } });
            if (defaultWarehouse) targetWarehouseId = defaultWarehouse.id;
        }

        for (const item of order.items) {
            if (item.productId && item.quantity > 0) {
                await prisma.product.update({
                    where: { id: item.productId },
                    data: {
                        stock: { increment: item.quantity }
                    }
                });
                await recalculateAverageCost(item.productId);

                if (targetWarehouseId) {
                    await prisma.productStock.upsert({
                        where: {
                            productId_warehouseId: {
                                productId: item.productId,
                                warehouseId: targetWarehouseId
                            }
                        },
                        create: {
                            productId: item.productId,
                            warehouseId: targetWarehouseId,
                            stock: item.quantity
                        },
                        update: {
                            stock: { increment: item.quantity }
                        }
                    });
                    await prisma.stockMovement.create({
                        data: {
                            productId: item.productId,
                            warehouseId: targetWarehouseId,
                            type: "PO_RECEIPT",
                            quantity: item.quantity,
                            referenceId: order.id,
                            notes: `Direct PO Invoice ${order.id.slice(-6)} (Inv: ${data.invoiceNumber})`
                        }
                    });
                }
            }
        }
    }

    await prisma.purchaseOrder.update({
        where: { id: data.poId },
        data: {
            status: "DELIVERED",
            deliveryNote: data.invoiceNumber || order.deliveryNote,
            notes: data.notes ? `${order.notes || ''}\nInvoice Notes: ${data.notes}` : order.notes,
            receivedAt: data.invoiceDate
        }
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin/purchasing");
    return { success: true };
}

// --- Helper Rekalkulasi Moving Average Cost ---
export async function recalculateAverageCost(productId: number) {
    const poItems = await prisma.purchaseOrderItem.findMany({
        where: {
            productId,
            po: {
                status: { in: ["RECEIVED", "PARTIAL_RECEIVED", "DELIVERED"] }
            }
        },
        include: {
            po: {
                select: {
                    receivedAt: true,
                    date: true
                }
            }
        }
    });

    if (poItems.length === 0) return 0;

    // Urutkan secara kronologis berdasarkan tanggal penerimaan barang
    poItems.sort((a, b) => {
        const dateA = a.po.receivedAt || a.po.date;
        const dateB = b.po.receivedAt || b.po.date;
        return new Date(dateA).getTime() - new Date(dateB).getTime();
    });

    let currentStock = 0;
    let averageCost = 0;

    for (const item of poItems) {
        const qtyIn = item.quantity;
        const priceIn = item.price;
        if (qtyIn <= 0) continue;

        if (currentStock <= 0) {
            averageCost = priceIn;
            currentStock = qtyIn;
        } else {
            averageCost = Math.round(((currentStock * averageCost) + (qtyIn * priceIn)) / (currentStock + qtyIn));
            currentStock += qtyIn;
        }
    }

    await prisma.product.update({
        where: { id: productId },
        data: { cost: averageCost }
    });

    return averageCost;
}
