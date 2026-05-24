"use server";

import crypto from "crypto";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { verifyAdminPin as verifyAdminPinLib } from "@/lib/auth-verify";
import { printOrderToKitchen } from "@/app/actions/printing";
import { getActiveShift, recordTransactionInShift } from "@/app/actions/shift";
import { getSettings, getRates, getEffectiveProductPrice } from "@/lib/settings";
import { calculateItemTax } from "@/lib/tax-calculator";
import { decrementStock, decrementRecipeStock } from "@/lib/stock";
import { getCurrentUser } from "@/lib/session-helper";
import logger from "@/lib/logger";

export async function getCashierData() {
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const floorWhere: any = branchId ? { branchId } : {};
    const roomWhere: any = branchId ? { floor: { branchId } } : {};
    const promoWhere: any = {
        active: true,
        ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {})
    };
    const pricingWhere: any = branchId
        ? { OR: [{ branchId: null }, { branchId }] }
        : {};

    // Run all 9 queries in parallel — dramatically reduces page load time
    const [
        rooms,
        products,
        promos,
        pricing,
        floors,
        roomTypes,
        mapObjects,
        settingsMap,
        pemandu,
        pemanduCategories
    ] = await Promise.all([
        prisma.room.findMany({
            where: roomWhere,
            orderBy: { id: "asc" },
            include: {
                sessions: {
                    where: { endTime: null },
                    take: 1,
                    include: {
                        member: true,
                        pemanduAssignments: {
                            include: {
                                pemandu: {
                                    include: { category: { include: { relatedProduct: true } } }
                                }
                            }
                        },
                        orders: {
                            include: { items: { include: { product: true } } }
                        }
                    } as any
                }
            }
        }),
        prisma.product.findMany({
            where: { showInCashier: true, deletedAt: null },
            orderBy: { category: "asc" }
        }),
        prisma.promo.findMany({ where: promoWhere }),
        prisma.roomTypePricing.findMany({
            where: pricingWhere,
            orderBy: [{ roomType: "asc" }, { startTime: "asc" }]
        }),
        prisma.floor.findMany({ where: floorWhere, orderBy: { level: "asc" } }),
        prisma.roomType.findMany({ include: { relatedProduct: true } }),
        prisma.mapObject.findMany({ where: floorWhere }),
        getSettings(),
        (prisma as any).pemanduLagu.findMany({
            where: { status: "ACTIVE" },
            include: {
                category: true,
                sessionAssignments: {
                    where: { session: { endTime: null }, finishedAt: null },
                    include: { session: { include: { room: true } } }
                }
            }
        }),
        prisma.pemanduCategory.findMany({ orderBy: { sortOrder: "asc" } })
    ]);

    return { rooms, products, promos, pricing, floors, roomTypes, settings: settingsMap, mapObjects, pemandu, pemanduCategories, currentUser: user };
}

// --- SESSION ACTIONS ---

export async function startSession(roomId: string, guestName: string, durationHours: number, memberId?: string, promoId?: number, initialPackageChoices?: { productId: number, qty: number }[]) {
    // 0. Check Active Shift
    const activeShift = await getActiveShift();
    if (!activeShift) {
        throw new Error("Shift belum dibuka. Harap buka shift terlebih dahulu di menu Shift & Kas.");
    }

    // 1. Check if room is available
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room || room.status === "OCCUPIED") {
        throw new Error("Room is not available");
    }

    // 1.5 Handle Promo/Package Logic
    let promoName = undefined;
    let initialOrderItems: any[] = [];
    let initialPromoPrice = 0;

    if (promoId) {
        const promo = await prisma.promo.findUnique({ where: { id: promoId } });
        if (promo) {
            promoName = promo.name;
            initialPromoPrice = promo.value || 0;

            if (promo.type === 'PACKAGE' || promo.type === 'FREEBIE') {
                if (promo.packageItems) {
                    try {
                        const items = JSON.parse(promo.packageItems);
                        // Batch-fetch all products at once instead of N+1 individual queries
                        const productIds = items.map((p: any) => typeof p === 'number' ? p : p.id);
                        const products = await prisma.product.findMany({
                            where: { id: { in: productIds } }
                        });
                        const productMap = new Map(products.map(p => [p.id, p]));

                        for (const pItem of items) {
                            const productId = typeof pItem === 'number' ? pItem : pItem.id;
                            const qty = typeof pItem === 'number' ? 1 : (pItem.qty || 1);
                            if (productMap.has(productId)) {
                                initialOrderItems.push({ productId, qty, price: 0 });
                            }
                        }
                    } catch (e) {
                        console.error("Failed to parse package items", e);
                    }
                }

                // Add manual choices if any
                if (initialPackageChoices && initialPackageChoices.length > 0) {
                    initialOrderItems.push(...initialPackageChoices.map(c => ({
                        productId: c.productId,
                        qty: c.qty,
                        price: 0
                    })));
                }
            }
        }
    }

    // 2. Create Session
    const session = await prisma.roomSession.create({
        data: {
            roomId,
            guestName,
            status: "ACTIVE",
            duration: durationHours,
            memberId: memberId || undefined,
            promoId: promoId as any,
            promoName: promoName,
            totalAmount: initialOrderItems.length > 0 ? (initialPromoPrice || 0) : 0
        }
    });

    // 2.5 Create Initial Order if Package Items exist
    if (initialOrderItems.length > 0) {
        const orderItemsData = initialOrderItems.map(item => ({
            productId: item.productId,
            qty: item.qty,
            price: 0 // Explicitly 0
        }));

        // Determine order type and total price — use promoName already fetched above
        let orderType = "ROOM";
        let orderTotal = 0;

        if (promoName) {
            orderType = `PACKAGE: ${promoName}`;
            orderTotal = initialPromoPrice;
        }

        const newOrder = await prisma.order.create({
            data: {
                sessionId: session.id,
                status: "PENDING",
                total: orderTotal,
                type: orderType,
                items: {
                    create: orderItemsData
                }
            }
        });

        // Decrement Stock for these items
        const user = await getCurrentUser();
        let warehouseId = user.warehouseId;

        // Fallback: If user has no warehouse assigned but has a branch, use the first warehouse of that branch
        if (!warehouseId && user.branchId) {
            const branchWh = await prisma.warehouse.findFirst({
                where: { branchId: user.branchId },
                select: { id: true }
            });
            if (branchWh) warehouseId = branchWh.id;
        }

        for (const item of initialOrderItems) {
            const product = await prisma.product.findUnique({ 
                where: { id: item.productId },
                include: { recipeItems: true }
            });
            if (product) {
                await decrementRecipeStock(product, item.qty, warehouseId, newOrder.id);
            }
        }

        // Print Order
        const { printOrderToKitchen } = await import("@/app/actions/printing");
        try { await printOrderToKitchen(newOrder.id); } catch (e) { }
    }

    // 3. Update Room Status & Rotate Token
    const newToken = crypto.randomUUID();

    await prisma.room.update({
        where: { id: roomId },
        data: {
            status: "OCCUPIED",
            token: newToken
        }
    });

    revalidatePath("/kasir");

    // Push real-time update to TV display & Cashier
    try {
        const { broadcast } = await import("@/lib/socket");
        await broadcast("room-update", { roomId }); // Notifies Cashier
        await broadcast("session-start", { roomId }); // For TV/Display
    } catch (e) {
        console.error("[Cashier] Socket trigger failed:", e);
    }
}

export async function endSession(sessionId: string, roomId: string, paymentMethod?: string, paymentRef?: string, discount: number = 0, promoName?: string, qrisFee: number = 0, isPiutang: boolean = false, payments?: { method: string, amount: number, reference?: string }[]) {
    // ── 1. Pre-fetch all data BEFORE transaction ──────────────────────────────
    const session = await prisma.roomSession.findUnique({
        where: { id: sessionId },
        include: { room: true }
    });
    if (!session) throw new Error("Session not found");

    const activeShift = await getActiveShift();
    const user = await getCurrentUser();
    const userBranchId = user.branchId;
    const room = session.room;

    // ── 2. Calculate Room Billing ─────────────────────────────────────────────
    let additionalRoomCharge = 0;
    let billedHours = 0;
    let hourlyRate = room.pricePerHour || 0;

    if (session.startTime) {
        const endTime = new Date();
        const durationMs = endTime.getTime() - new Date(session.startTime).getTime();
        const durationHours = durationMs / (1000 * 60 * 60);
        billedHours = Math.ceil(Math.max(1, durationHours));

        // Apply overtime cap
        const overtimeSettings = await getSettings('maxOvertimeHours');
        const maxOvertimeHours = overtimeSettings.maxOvertimeHours ? parseFloat(overtimeSettings.maxOvertimeHours) : 0;
        if (maxOvertimeHours > 0) {
            billedHours = Math.min(billedHours, (session.duration || 1) + maxOvertimeHours);
        }

        // Dynamic pricing
        const pricingWhere: { OR?: { branchId: null | number }[] } = {};
        if (userBranchId) {
            pricingWhere.OR = [{ branchId: null }, { branchId: userBranchId }];
        }
        const pricing = await prisma.roomTypePricing.findMany({ where: pricingWhere });
        if (pricing.length > 0) {
            const sessionStartDate = new Date(session.startTime);
            const startTimeStr = `${sessionStartDate.getHours().toString().padStart(2, '0')}:${sessionStartDate.getMinutes().toString().padStart(2, '0')}`;
            const matchRule = (p: typeof pricing[0]) => {
                if (p.roomType !== room.type) return false;
                if (p.startTime === p.endTime) return true;
                return p.startTime < p.endTime
                    ? startTimeStr >= p.startTime && startTimeStr <= p.endTime
                    : startTimeStr >= p.startTime || startTimeStr <= p.endTime;
            };
            const branchRule = pricing.find(p => p.branchId != null && matchRule(p));
            const globalRule = pricing.find(p => matchRule(p));
            const finalRule = branchRule || globalRule;
            if (finalRule) hourlyRate = finalRule.price;
        }

        // Multi-package room charge logic
        const packageOrders = await prisma.order.findMany({
            where: { sessionId: session.id, status: { not: "CANCELLED" }, type: { startsWith: "PACKAGE: " } },
            orderBy: { createdAt: 'asc' }
        });

        if (packageOrders.length === 0) {
            additionalRoomCharge = billedHours * hourlyRate;
        } else {
            let totalFreeDuration = 0;
            for (const pkgOrder of packageOrders) {
                const promoNamePkg = pkgOrder.type.replace('PACKAGE: ', '');
                const promo = await prisma.promo.findFirst({ where: { name: promoNamePkg } });
                if (promo?.packageDuration) totalFreeDuration += promo.packageDuration;
            }
            const firstPkgTime = new Date(packageOrders[0].createdAt).getTime();
            const timeBeforeMs = Math.max(0, firstPkgTime - new Date(session.startTime).getTime());
            const hoursBefore = timeBeforeMs > 60000 ? Math.ceil(timeBeforeMs / 3600000) : 0;
            const timeAfterMs = Math.max(0, Date.now() - firstPkgTime);
            const billableOvertime = Math.ceil(Math.max(0, (timeAfterMs / 3600000) - totalFreeDuration));
            additionalRoomCharge = (hoursBefore + billableOvertime) * hourlyRate;
        }
    }

    // ── 3. Tax & Service Calculation ─────────────────────────────────────────
    const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(userBranchId);
    const roomTypeRecord = await prisma.roomType.findUnique({
        where: { name: room.type },
        include: { relatedProduct: true }
    });
    const relatedProduct = roomTypeRecord?.relatedProduct;
    const roomHasService = relatedProduct ? relatedProduct.hasService : true;
    const roomHasTax = relatedProduct ? relatedProduct.hasTax : true;
    const roomTaxResult = calculateItemTax(additionalRoomCharge, 1, roomHasService, roomHasTax, SERVICE_RATE, TAX_RATE);
    const totalRoomCharge = roomTaxResult.total;

    // ── 4. Build list of orders to create (Pemandu Lagu charges) ─────────────
    let newTotalAmount = session.totalAmount || 0;
    newTotalAmount += Math.round(totalRoomCharge);

    // PL free quota from packages
    let totalFreePLQuota = 0;
    const sessionPackages = await prisma.order.findMany({
        where: { sessionId: session.id, status: { not: "CANCELLED" }, type: { startsWith: "PACKAGE: " } }
    });
    for (const pkg of sessionPackages) {
        const pkgPromo = await prisma.promo.findFirst({ where: { name: pkg.type.replace('PACKAGE: ', '') } });
        if (pkgPromo?.numPLIncluded) totalFreePLQuota += pkgPromo.numPLIncluded;
    }

    const pemanduAssignments = await prisma.sessionPemandu.findMany({
        where: { sessionId },
        include: { pemandu: { include: { category: true } } },
        orderBy: { assignedAt: 'asc' }
    });

    type PendingPlOrder = {
        sessionId: string;
        shiftId?: string;
        businessDate?: Date;
        status: string;
        paymentMethod?: string;
        paymentRef?: string;
        total: number;
        productId: number;
        qty: number;
        price: number;
    };
    const pendingPlOrders: PendingPlOrder[] = [];

    for (let i = 0; i < pemanduAssignments.length; i++) {
        const a = pemanduAssignments[i];
        const isActuallyFree = i < totalFreePLQuota || a.isFree;
        if (isActuallyFree) continue;

        const category = a.pemandu?.category;
        if (category?.relatedProductId) {
            const product = await prisma.product.findUnique({ where: { id: category.relatedProductId } });
            if (product) {
                const effectivePrice = await getEffectiveProductPrice(product.id, product.price, userBranchId);
                const qty = category.billingType === 'PER_SESSION' ? 1 : billedHours;
                const plTotal = Math.round(calculateItemTax(effectivePrice, qty, product.hasService, product.hasTax, SERVICE_RATE, TAX_RATE).total);
                pendingPlOrders.push({
                    sessionId,
                    shiftId: activeShift?.id,
                    businessDate: activeShift?.businessDate ?? undefined,
                    status: "COMPLETED",
                    paymentMethod,
                    paymentRef,
                    total: plTotal,
                    productId: product.id,
                    qty,
                    price: effectivePrice,
                });
                newTotalAmount += plTotal;
            }
        }
    }

    if (qrisFee > 0) newTotalAmount += Math.round(qrisFee);

    // ── 5. Calculate Payment Status ───────────────────────────────────────────
    const actualDuration = Math.ceil((Date.now() - new Date(session.startTime).getTime()) / 3600000);
    const netTotal = Math.max(0, newTotalAmount - discount);

    let totalPaid = 0;
    if (payments && payments.length === 1 && !isPiutang && payments[0].method !== 'PIUTANG') {
        payments[0].amount = netTotal;
        totalPaid = netTotal;
    } else if (payments && payments.length > 0) {
        const nonPiutang = payments.filter(p => p.method !== 'PIUTANG');
        const currentSum = nonPiutang.reduce((s, p) => s + p.amount, 0);
        if (!isPiutang && currentSum > 0 && currentSum !== netTotal && nonPiutang.length > 0) {
            nonPiutang[0].amount += netTotal - currentSum;
            totalPaid = netTotal;
        } else {
            totalPaid = currentSum;
        }
    } else if (!isPiutang && paymentMethod) {
        totalPaid = netTotal;
    }

    const paymentStatus = totalPaid < netTotal ? "PARTIAL" : "PAID";
    const finalSessionStatus = isPiutang || paymentStatus === "PARTIAL" ? "PIUTANG" : "COMPLETED";

    // ── 6. ATOMIC TRANSACTION — All writes or none ────────────────────────────
    await prisma.$transaction(async (tx) => {
        // 6a. Create PL billing orders
        for (const plOrder of pendingPlOrders) {
            await tx.order.create({
                data: {
                    sessionId: plOrder.sessionId,
                    shiftId: plOrder.shiftId,
                    businessDate: plOrder.businessDate,
                    status: plOrder.status,
                    paymentMethod: plOrder.paymentMethod,
                    paymentRef: plOrder.paymentRef,
                    total: plOrder.total,
                    items: {
                        create: [{ productId: plOrder.productId, qty: plOrder.qty, price: plOrder.price }]
                    }
                }
            });
        }

        // 6b. Update Session
        await tx.roomSession.update({
            where: { id: sessionId },
            data: {
                endTime: new Date(),
                duration: actualDuration,
                status: finalSessionStatus,
                paymentStatus,
                totalPaid,
                paymentMethod: finalSessionStatus === "PIUTANG" ? "PIUTANG" : paymentMethod,
                paymentRef,
                discount,
                promoName,
                totalAmount: netTotal,
                businessDate: activeShift?.businessDate
            }
        });

        // 6c. Insert Payment Transactions
        if (payments && payments.length > 0) {
            const validPayments = payments.filter(p => p.method !== 'PIUTANG' && p.amount > 0);
            if (validPayments.length > 0) {
                await tx.paymentTransaction.createMany({
                    data: validPayments.map(p => ({
                        sessionId,
                        amount: p.amount,
                        method: p.method,
                        reference: p.reference,
                        shiftId: activeShift?.id,
                        businessDate: activeShift?.businessDate
                    }))
                });
            }
        } else if (!isPiutang && paymentMethod && totalPaid > 0) {
            await tx.paymentTransaction.create({
                data: { sessionId, amount: totalPaid, method: paymentMethod, reference: paymentRef, shiftId: activeShift?.id, businessDate: activeShift?.businessDate }
            });
        }

        // 6d. Close all PL assignments
        await tx.sessionPemandu.updateMany({
            where: { sessionId, finishedAt: null },
            data: { finishedAt: new Date() }
        });

        // 6e. Update all Orders for this session
        await tx.order.updateMany({
            where: { sessionId },
            data: {
                paymentMethod: finalSessionStatus === "PIUTANG" ? "PIUTANG" : paymentMethod,
                paymentRef,
                status: finalSessionStatus === "PIUTANG" ? "PIUTANG" : "COMPLETED",
                paymentStatus,
                totalPaid
            }
        });

        // 6f. Update Room Status
        await tx.room.update({
            where: { id: roomId },
            data: { status: "CLEANING" }
        });
    });

    // ── 7. Post-Transaction (non-critical, can fail independently) ────────────
    if (activeShift) {
        await recordTransactionInShift(activeShift.id, totalPaid);
    }

    revalidatePath("/kasir");

    try {
        const { triggerSocketEvent } = await import("@/lib/notifications");
        await triggerSocketEvent('session-end', { roomId });
    } catch (_) { /* Non-critical: socket notification failure should not break checkout */ }

    return { sessionId };
}


export async function settlePiutang(
    sessionId: string, 
    paymentMethod: string, 
    paymentRef?: string, 
    amount?: number,
    isAdmin: boolean = false
) {
    const session = await prisma.roomSession.findUnique({
        where: { id: sessionId }
    });


    if (!session || (session.status !== "PIUTANG" && session.paymentStatus !== "PARTIAL")) {
        throw new Error("Nota piutang tidak ditemukan atau sudah lunas");
    }

    const activeShift = await getActiveShift();
    if (!isAdmin && !activeShift) {
        throw new Error("Shift belum dibuka. Harap buka shift terlebih dahulu.");
    }

    const netTotal = Math.max(0, session.totalAmount);
    // Correct legacy bugged rows where totalPaid was mistakenly saved as totalAmount for pure Piutang checkouts
    const previouslyPaid = session.totalPaid && session.totalPaid >= session.totalAmount - 0.01 ? 0 : (session.totalPaid || 0);
    const remainingDebt = netTotal - previouslyPaid;
    
    // If no specific amount is provided, assume full settlement
    const paymentAmount = amount && amount > 0 ? amount : remainingDebt;
    
    if (paymentAmount > remainingDebt) {
        throw new Error("Nominal pembayaran melebihi sisa hutang!");
    }

    const newTotalPaid = previouslyPaid + paymentAmount;
    const isFullyPaid = newTotalPaid >= netTotal;
    const newStatus = isFullyPaid ? "COMPLETED" : "PIUTANG";
    const newPaymentStatus = isFullyPaid ? "PAID" : "PARTIAL";

    // Build the business date for transactions without shift
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const transBusinessDate = isAdmin 
        ? (activeShift?.businessDate || today) 
        : activeShift!.businessDate;

    const operations: any[] = [
        // 1. Create Payment Transaction record
        prisma.paymentTransaction.create({
            data: {
                sessionId: sessionId,
                amount: paymentAmount,
                method: paymentMethod,
                reference: paymentRef,
                shiftId: isAdmin ? null : activeShift!.id,
                businessDate: transBusinessDate
            }
        }),
        // 2. Update Session status
        prisma.roomSession.update({
            where: { id: sessionId },
            data: {
                status: newStatus,
                paymentStatus: newPaymentStatus,
                totalPaid: newTotalPaid,
                paymentMethod: isFullyPaid ? paymentMethod : "PIUTANG",
                paymentRef: isFullyPaid ? paymentRef : session.paymentRef
            }
        }),
        // 3. Update all associated orders
        prisma.order.updateMany({
            where: { sessionId: sessionId },
            data: {
                status: newStatus,
                paymentStatus: newPaymentStatus,
                totalPaid: newTotalPaid,
                paymentMethod: isFullyPaid ? paymentMethod : "PIUTANG",
                paymentRef: isFullyPaid ? paymentRef : session.paymentRef
            }
        })
    ];

    // 4. Record in CURRENT SHIFT (Only if not admin settlement and activeShift exists)
    if (!isAdmin && activeShift) {
        operations.push(
            prisma.shift.update({
                where: { id: activeShift.id },
                data: {
                    transactions: { increment: 1 },
                    // We record the partial amount in this shift so it matches cash expected
                    totalSales: { increment: paymentAmount } 
                }
            })
        );
    }

    await prisma.$transaction(operations);

    revalidatePath("/kasir");
    return { success: true };
}

export async function getPiutangSessions() {
    const user = await getCurrentUser();
    const branchId = user.branchId;

    const where: any = { status: "PIUTANG" };
    if (branchId) {
        where.room = { floor: { branchId } };
    }

    const sessions = await prisma.roomSession.findMany({
        where,
        include: { room: true },
        orderBy: { endTime: "desc" }
    });

    // Treat sessions with status PIUTANG where totalPaid >= totalAmount as unpaid (correcting the legacy check-out bug)
    return sessions.map(s => {
        if (s.totalPaid && s.totalPaid >= s.totalAmount - 0.01) {
            return { ...s, totalPaid: 0 };
        }
        return s;
    }).filter(s => (s.totalAmount - (s.totalPaid || 0)) > 0.01);
}

export async function updateRoomStatus(roomId: string, status: string) {
    await prisma.room.update({
        where: { id: roomId },
        data: { status }
    });
    revalidatePath("/kasir");

    // Broadcast update
    try {
        const { broadcast } = await import("@/lib/socket");
        await broadcast("room-update", { roomId, status });
    } catch (e) {}
}

export async function extendSession(sessionId: string, additionalHours: number) {
    const session = await prisma.roomSession.update({
        where: { id: sessionId },
        data: {
            duration: { increment: additionalHours }
        }
    });

    const { triggerSocketEvent } = await import("@/lib/notifications");
    await triggerSocketEvent("session-updated", { roomId: session.roomId });

    revalidatePath("/kasir");
}

export async function transferRoom(sessionId: string, newRoomId: string) {
    const session = await prisma.roomSession.findUnique({
        where: { id: sessionId },
        include: { room: true }
    });

    if (!session || !session.roomId) {
        throw new Error("Session tidak valid atau tidak memiliki room terkait");
    }

    const oldRoomId = session.roomId;
    if (oldRoomId === newRoomId) {
        throw new Error("Room tujuan tidak boleh sama dengan room saat ini");
    }

    const newRoom = await prisma.room.findUnique({ where: { id: newRoomId }});
    if (!newRoom || newRoom.status !== "AVAILABLE") {
        throw new Error("Room tujuan tidak tersedia atau sedang digunakan");
    }

    const newToken = crypto.randomUUID();

    await prisma.$transaction([
        // 1. Pindahkan sesi ke room baru
        prisma.roomSession.update({
            where: { id: sessionId },
            data: { roomId: newRoomId }
        }),
        // 2. Kosongkan room lama
        prisma.room.update({
            where: { id: oldRoomId },
            data: { status: "AVAILABLE", token: crypto.randomUUID() }
        }),
        // 3. Occupy room baru (dengan token baru misal dibutuhkan utk hal lain)
        prisma.room.update({
            where: { id: newRoomId },
            data: { status: "OCCUPIED", token: newToken }
        })
    ]);

    const { triggerSocketEvent } = await import("@/lib/notifications");
    // Beri tahu klien bahwa room lama & room baru telah diupdate statusnya
    await triggerSocketEvent("room_updated", oldRoomId);
    await triggerSocketEvent("room_updated", newRoomId);

    revalidatePath("/kasir");
}

// --- ORDER ACTIONS ---

export async function createOrder(sessionId: string, items: { productId: number, qty: number }[]) {
    // 1. Calculate Total & Create Items data
    let total = 0;
    const orderItemsData = [];

    // Get user context for branch-aware operations
    const user = await getCurrentUser();
    // Fetch Rates — branch-aware
    const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(user.branchId);

    // Get warehouse from current user
    let warehouseId = user.warehouseId;

    // Fallback: If user has no warehouse assigned but has a branch, use the first warehouse of that branch
    if (!warehouseId && user.branchId) {
        const branchWh = await prisma.warehouse.findFirst({
            where: { branchId: user.branchId },
            select: { id: true }
        });
        if (branchWh) warehouseId = branchWh.id;
    }

    for (const item of items) {
        const product = await prisma.product.findUnique({
            where: { id: item.productId },
            include: { recipeItems: true }
        });
        if (!product) continue;

        // Calculate Price — use branch-specific price if available
        const effectivePrice = await getEffectiveProductPrice(product.id, product.price, user.branchId);
        const taxResult = calculateItemTax(effectivePrice, item.qty, product.hasService, product.hasTax, SERVICE_RATE, TAX_RATE);
        total += taxResult.total;

        orderItemsData.push({
            productId: item.productId,
            qty: item.qty,
            price: effectivePrice // Snapshot effective price (may be branch-specific)
        });

        // 2. Decrement Stock (Recipe Aware)
        await decrementRecipeStock(product, item.qty, warehouseId, sessionId);
    }

    // 3. Create Order
    logger.info("Cashier", `Creating order for session ${sessionId}`, { total });

    const activeShift = await getActiveShift();

    let newOrder;
    try {
        newOrder = await prisma.order.create({
            data: {
                sessionId,
                shiftId: activeShift?.id, // Link to Shift
                businessDate: activeShift?.businessDate,
                status: "PENDING",
                total: Math.round(total), // Round to nearest integer
                items: {
                    create: orderItemsData
                }
            }
        });
        logger.info("Cashier", `Order created: ${newOrder.id}`);
    } catch (e) {
        console.error(`[Cashier] Error creating order:`, e);
        throw e;
    }

    // 4. Update Session Total (Optional, but good for fast read)
    await prisma.roomSession.update({
        where: { id: sessionId },
        data: {
            totalAmount: { increment: total }
        }
    });

    // 5. Trigger Printing (Async, don't block UI)
    try {
        await printOrderToKitchen(newOrder.id);
    } catch (e) {
        console.error("[Cashier] Printing failed:", e);
    }

    revalidatePath("/kasir");
    // Broadcast
    const { broadcast } = await import("@/lib/socket");
    await broadcast("new-order", { sessionId });

    revalidatePath("/kasir");
    revalidatePath("/dapur");


}

export async function createDirectOrder(
    items: { productId: number, qty: number }[],
    packages: { promoId: number, qty: number, selections?: any[] }[] = [],
    paymentMethod?: string,
    paymentRef?: string,
    discount: number = 0,
    qrisFee: number = 0
) {
    // 0. Check Active Shift
    const activeShift = await getActiveShift();
    if (!activeShift) {
        throw new Error("Shift belum dibuka. Harap buka shift terlebih dahulu.");
    }

    // 1. Calculate Total & Create Items data
    let total = 0;
    const orderItemsData: any[] = [];

    const user = await getCurrentUser();
    const warehouseId = user.warehouseId;

    // Fetch Rates — branch-aware
    const { taxRate: TAX_RATE, serviceRate: SERVICE_RATE } = await getRates(user.branchId);

    // Process Regular Products
    for (const item of items) {
        const product = await prisma.product.findUnique({
            where: { id: item.productId },
            include: { recipeItems: true }
        });
        if (!product) continue;

        // Calculate Price — use branch-specific price if available
        const effectivePrice = await getEffectiveProductPrice(product.id, product.price, user.branchId);
        const taxResult = calculateItemTax(effectivePrice, item.qty, product.hasService, product.hasTax, SERVICE_RATE, TAX_RATE);
        total += taxResult.total;

        orderItemsData.push({
            productId: item.productId,
            qty: item.qty,
            price: effectivePrice // Snapshot effective price
        });

        // Decrement Stock (Recipe Aware)
        await decrementRecipeStock(product, item.qty, warehouseId);
    }

    // Process Packages
    for (const pkg of packages) {
        const promo = await prisma.promo.findUnique({ where: { id: pkg.promoId } });
        if (!promo) continue;

        total += (promo.value || 0) * pkg.qty;

        if (promo.packageItems) {
            try {
                const pItems = JSON.parse(promo.packageItems as string);
                if (Array.isArray(pItems)) {
                    for (const pItem of pItems) {
                        const pId = typeof pItem === 'number' ? pItem : pItem.productId || pItem.id;
                        const qty = typeof pItem === 'number' ? 1 : (pItem.qty || 1);
                        
                        const product = await prisma.product.findUnique({ where: { id: pId }, include: { recipeItems: true } });
                        if (product) {
                            orderItemsData.push({
                                productId: product.id,
                                qty: qty * pkg.qty,
                                price: 0
                            });
                            await decrementRecipeStock(product, qty * pkg.qty, warehouseId);
                        }
                    }
                }
            } catch (e) {
                console.error("Failed to parse packageItems", e);
            }
        }

        if (pkg.selections && Array.isArray(pkg.selections)) {
            for (const sel of pkg.selections) {
                if (!sel.productId) continue;
                const product = await prisma.product.findUnique({ where: { id: sel.productId }, include: { recipeItems: true } });
                if (product) {
                    orderItemsData.push({
                        productId: product.id,
                        qty: (sel.qty || 1) * pkg.qty,
                        price: 0
                    });
                    await decrementRecipeStock(product, (sel.qty || 1) * pkg.qty, warehouseId);
                }
            }
        }
    }


    // 3. Create Order (include QRIS fee in total for records)
    const newOrder = await prisma.order.create({
        data: {
            type: "DIRECT",
            shiftId: activeShift.id, // Direct orders must have a shift (checked above)
            businessDate: activeShift.businessDate,
            status: "PENDING", // PENDING so kitchen sees it
            total: Math.round(total + qrisFee - discount), // Fully reflect discounted total
            discount: discount,
            paymentMethod,
            paymentRef,
            items: {
                create: orderItemsData
            }
        }
    });

    // 4. Update Shift (Record Revenue including QRIS fee)
    if (activeShift) {
        const netTotal = Math.max(0, total - discount + qrisFee); // QRIS fee adds to revenue
        await recordTransactionInShift(activeShift.id, netTotal);

        // Create PaymentTransaction for Direct Order to record in shift report
        await prisma.paymentTransaction.create({
            data: {
                orderId: newOrder.id,
                amount: Math.round(netTotal),
                method: paymentMethod || "CASH",
                reference: paymentRef,
                shiftId: activeShift.id,
                businessDate: activeShift.businessDate
            }
        });
    }
    // 5. Trigger Printing
    try {
        await printOrderToKitchen(newOrder.id);
    } catch (e) {
        console.error("[Cashier] Printing failed for Direct Order:", e);
    }

    // 6. Broadcast
    const { broadcast } = await import("@/lib/socket");
    await broadcast("new-order", { type: "DIRECT" });

    revalidatePath("/kasir");
    revalidatePath("/dapur");

    return newOrder;
}

export async function verifyAdminPin(pinOrPass: string) {
    return await verifyAdminPinLib(pinOrPass);
}

export async function getFloors() {
    const user = await getCurrentUser();
    const branchId = user.branchId;
    const where: any = {};
    if (branchId) where.branchId = branchId;
    return prisma.floor.findMany({
        where,
        orderBy: { level: 'asc' }
    });
}

export async function applyPromoToSession(sessionId: string, promoId: number, selections: { productId: number, qty: number }[] = []) {
    const session = await prisma.roomSession.findUnique({
        where: { id: sessionId },
        include: { room: true }
    });

    if (!session || session.endTime) {
        throw new Error("Session is not active");
    }

    const promo = await prisma.promo.findUnique({ where: { id: promoId } });
    if (!promo) {
        throw new Error("Promo not found");
    }

    const activeShift = await getActiveShift();

    // 1. Accumulate Duration (Only for PACKAGE type, not FREEBIE)
    if (promo.type === 'PACKAGE' && promo.packageDuration && promo.packageDuration > 0) {
        await prisma.roomSession.update({
            where: { id: sessionId },
            data: {
                duration: {
                    increment: promo.packageDuration
                }
            }
        });
    }

    // 2. Add Package Order (Multiple Packages Support)
    if (promo.type === 'PACKAGE' || promo.type === 'FREEBIE') {
        const orderItemsData: any[] = [];

        // Fixed Items from package
        if (promo.packageItems) {
            try {
                const items = JSON.parse(promo.packageItems as string);
                if (Array.isArray(items)) {
                    for (const pItem of items) {
                        const pId = typeof pItem === 'number' ? pItem : pItem.productId || pItem.id;
                        const qty = typeof pItem === 'number' ? 1 : (pItem.qty || 1);
                        
                        const product = await prisma.product.findUnique({ where: { id: pId } });
                        if (product) {
                            orderItemsData.push({
                                productId: product.id,
                                qty: qty,
                                price: 0 // Freebies
                            });
                        }
                    }
                }
            } catch (e) {
                console.error("Failed to parse packageItems", e);
            }
        }

        // Selected Items (choices)
        for (const sel of selections) {
            if (!sel.productId) continue;
            const product = await prisma.product.findUnique({ where: { id: sel.productId } });
            if (product) {
                orderItemsData.push({
                    productId: product.id,
                    qty: sel.qty,
                    price: 0
                });
            }
        }

        // Final Filter: Ensure no invalid items reach prisma
        const validOrderItems = orderItemsData.filter(item => item.productId && item.qty > 0);
        if (validOrderItems.length === 0 && (promo.type === 'PACKAGE' || promo.type === 'FREEBIE') && !promo.packageDuration) {
            // If it's a package with NO items and NO duration, we might still want to create an order for the price
            // But usually packages have at least one of these. 
        }

        // Create the Order representing the package
        // We store the package name in 'type' with a prefix for easy grouping
        const newOrder = await prisma.order.create({
            data: {
                sessionId,
                shiftId: activeShift?.id,
                businessDate: activeShift?.businessDate,
                status: "PENDING",
                total: promo.value || 0, // THE PACKAGE PRICE
                type: `PACKAGE: ${promo.name}`, 
                items: {
                    create: validOrderItems
                }
            }
        });

        // Decrement Stock logic
        const user = await getCurrentUser();
        const warehouseId = user.warehouseId;
        for (const item of validOrderItems) {
            const product = await prisma.product.findUnique({ 
                where: { id: item.productId },
                include: { recipeItems: true }
            });
            if (product) {
                await decrementRecipeStock(product, item.qty, warehouseId, newOrder.id);
            }
        }

        // Print to kitchen
        try {
            const { printOrderToKitchen } = await import("@/app/actions/printing");
            await printOrderToKitchen(newOrder.id);
        } catch (e) {}
        
        // 4. Update Session Total (CRITICAL FIX)
        await prisma.roomSession.update({
            where: { id: sessionId },
            data: {
                totalAmount: { increment: promo.value || 0 }
            }
        });
    }

    revalidatePath("/kasir");
    revalidatePath("/station");
    revalidatePath(`/mobile/${session.roomId}`);

    // Broadcast real-time update to Cashier
    try {
        const { broadcast } = await import("@/lib/socket");
        await broadcast("new-order", { sessionId, roomId: session.roomId, type: 'PACKAGE' });
    } catch (e) {
        console.error("[Cashier] Failed to broadcast package order:", e);
    }
}
