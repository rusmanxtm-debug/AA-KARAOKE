"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { broadcast } from "@/lib/socket";
import { getCurrentUser } from "@/lib/session-helper";
import { getSettings } from "@/lib/settings";
import logger from "@/lib/logger";

const p = prisma as any;

// ==========================================
// === CATEGORY / CLASS CRUD ===
// ==========================================

export async function getPemanduCategories() {
    return p.pemanduCategory.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
            _count: { select: { pemanduLagu: true } },
            relatedProduct: { select: { id: true, name: true, price: true } }
        }
    });
}

export async function createPemanduCategory(data: {
    name: string;
    color?: string;
    commission?: number;
    sortOrder?: number;
    relatedProductId?: number | null;
}) {
    await p.pemanduCategory.create({
        data: {
            name: data.name,
            color: data.color || "#6b7280",
            commission: data.commission || 0,
            sortOrder: data.sortOrder || 0,
            relatedProductId: data.relatedProductId || null,
            billingType: (data as any).billingType || 'PER_HOUR',
        }
    });
    revalidatePath("/admin/pemandu-lagu");
}

export async function updatePemanduCategory(id: number, data: {
    name?: string;
    color?: string;
    commission?: number;
    sortOrder?: number;
    relatedProductId?: number | null;
}) {
    await p.pemanduCategory.update({
        where: { id },
        data: {
            ...(data.name !== undefined && { name: data.name }),
            ...(data.color !== undefined && { color: data.color }),
            ...(data.commission !== undefined && { commission: data.commission }),
            ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
            ...(data.relatedProductId !== undefined && { relatedProductId: data.relatedProductId }),
            ...((data as any).billingType !== undefined && { billingType: (data as any).billingType }),
        }
    });
    revalidatePath("/admin/pemandu-lagu");
}

export async function deletePemanduCategory(id: number) {
    // Unlink PL from this category first
    await p.pemanduLagu.updateMany({
        where: { categoryId: id },
        data: { categoryId: null }
    });
    await p.pemanduCategory.delete({ where: { id } });
    revalidatePath("/admin/pemandu-lagu");
}

// ==========================================
// === PEMANDU LAGU CRUD ===
// ==========================================

export async function getPemanduList(branchId?: number | null, categoryId?: number | null, status?: string) {
    const where: any = {};
    if (branchId) where.branchId = branchId;
    if (categoryId) where.categoryId = categoryId;
    if (status) where.status = status;

    return p.pemanduLagu.findMany({
        where,
        orderBy: [{ category: { sortOrder: "asc" } }, { namaAlias: "asc" }],
        include: {
            category: true,
            branch: { select: { id: true, name: true } },
            sessionAssignments: {
                where: {
                    session: { endTime: null },
                    finishedAt: null
                },
                include: {
                    session: {
                        select: {
                            id: true,
                            room: { select: { name: true } }
                        }
                    }
                }
            },
            _count: { select: { sessionAssignments: true } }
        }
    });
}

export async function createPemandu(data: {
    namaAsli: string;
    namaAlias: string;
    phone?: string;
    photo?: string;
    categoryId?: number;
    branchId?: number;
    notes?: string;
}) {
    await p.pemanduLagu.create({
        data: {
            namaAsli: data.namaAsli,
            namaAlias: data.namaAlias,
            phone: data.phone || null,
            photo: data.photo || null,
            categoryId: data.categoryId || null,
            branchId: data.branchId || null,
            notes: data.notes || null,
        }
    });
    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
}

export async function updatePemandu(id: number, data: {
    namaAsli?: string;
    namaAlias?: string;
    phone?: string;
    photo?: string;
    categoryId?: number | null;
    branchId?: number | null;
    notes?: string;
    status?: string;
}) {
    await p.pemanduLagu.update({
        where: { id },
        data: {
            ...(data.namaAsli !== undefined && { namaAsli: data.namaAsli }),
            ...(data.namaAlias !== undefined && { namaAlias: data.namaAlias }),
            ...(data.phone !== undefined && { phone: data.phone || null }),
            ...(data.photo !== undefined && { photo: data.photo }),
            ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
            ...(data.branchId !== undefined && { branchId: data.branchId }),
            ...(data.notes !== undefined && { notes: data.notes || null }),
            ...(data.status !== undefined && { status: data.status }),
        }
    });
    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
}

export async function togglePemanduStatus(id: number, newStatus: string) {
    await p.pemanduLagu.update({
        where: { id },
        data: { status: newStatus }
    });
    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
}

export async function deletePemandu(id: number) {
    // Check if PL has any assignments
    const count = await p.sessionPemandu.count({ where: { pemanduId: id } });
    if (count > 0) {
        throw new Error("Tidak dapat menghapus PL yang sudah pernah bertugas. Ubah status ke INACTIVE.");
    }
    await p.pemanduLagu.delete({ where: { id } });
    revalidatePath("/admin/pemandu-lagu");
}

// ==========================================
// === ASSIGNMENT PL KE SESSION ===
// ==========================================

export async function getOccupiedRooms() {
    return p.room.findMany({
        where: { status: "OCCUPIED" },
        include: {
            sessions: {
                where: { endTime: null },
                take: 1,
                select: {
                    id: true,
                    guestName: true,
                    startTime: true,
                    pemanduAssignments: {
                        where: { finishedAt: null },
                        select: {
                            id: true,
                            pemanduId: true,
                            pemandu: {
                                select: { id: true, namaAlias: true, photo: true, category: { select: { name: true, color: true } } }
                            }
                        }
                    }
                }
            }
        },
        orderBy: { id: "asc" }
    });
}

export async function assignPemanduToSession(sessionId: string, pemanduId: number) {
    // 1. Verify session exists and is active
    const session = await p.roomSession.findUnique({
        where: { id: sessionId },
        include: { room: true }
    });
    if (!session || session.endTime) {
        throw new Error("Sesi tidak aktif atau tidak ditemukan.");
    }

    // 2. Verify PL exists and is active
    const pemandu = await p.pemanduLagu.findUnique({
        where: { id: pemanduId },
        include: { category: true }
    });
    if (!pemandu || pemandu.status !== "ACTIVE") {
        throw new Error("Pemandu Lagu tidak tersedia.");
    }

    // 3. Check if already assigned to this session
    const existing = await p.sessionPemandu.findUnique({
        where: { sessionId_pemanduId: { sessionId, pemanduId } }
    });
    if (existing) {
        throw new Error("Pemandu Lagu sudah di-assign ke sesi ini.");
    }

    // 3.5 Check if already assigned to ANY OTHER active session
    const otherActive = await p.sessionPemandu.findFirst({
        where: {
            pemanduId,
            finishedAt: null,
            session: { endTime: null }
        },
        include: { session: { include: { room: true } } }
    });
    if (otherActive) {
        throw new Error(`Pemandu Lagu ini sedang bertugas di Room ${otherActive.session.room.name}`);
    }

    // 3.6 Determine if assignment is FREE (part of package quota)
    let isFree = false;
    if (session.promoId) {
        const promo = await p.promo.findUnique({ where: { id: session.promoId } });
        if (promo && promo.numPLIncluded && promo.numPLIncluded > 0) {
            const currentAssignmentsCount = await p.sessionPemandu.count({
                where: { sessionId, isFree: true }
            });
            if (currentAssignmentsCount < promo.numPLIncluded) {
                isFree = true;
            }
        }
    }

    // 4. Create assignment with commission snapshot
    const assignment = await p.sessionPemandu.create({
        data: {
            sessionId,
            pemanduId,
            commission: pemandu.category?.commission || 0,
            isFree: isFree
        },
        include: {
            pemandu: {
                select: {
                    namaAlias: true,
                    category: { select: { name: true, commission: true } }
                }
            },
            session: {
                select: {
                    guestName: true,
                    startTime: true,
                    room: { select: { name: true } }
                }
            }
        }
    });

    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
    revalidatePath("/kasir");
    
    // Trigger real-time update for cashier
    const room = await p.room.findFirst({ where: { sessions: { some: { id: sessionId } } } });
    if (room) await broadcast('room-update', { roomId: room.id });

    return {
        success: true,
        coupon: {
            id: assignment.id,
            couponCode: assignment.couponCode,
            commission: assignment.commission,
            pemandu: {
                namaAlias: assignment.pemandu.namaAlias,
                category: assignment.pemandu.category
            },
            assignedAt: assignment.assignedAt,
            session: {
                guestName: assignment.session.guestName,
                room: assignment.session.room
            }
        }
    };
}

export async function removePemanduFromSession(sessionId: string, pemanduId: number) {
    const assignment = await p.sessionPemandu.findUnique({
        where: { sessionId_pemanduId: { sessionId, pemanduId } }
    });
    if (!assignment) {
        throw new Error("Assignment tidak ditemukan.");
    }
    if (assignment.couponRedeemed) {
        throw new Error("Kupon sudah ditukar, tidak bisa dihapus.");
    }
    await p.sessionPemandu.delete({
        where: { id: assignment.id }
    });
    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
    revalidatePath("/kasir");
}

export async function finishPemanduAssignment(assignmentId: string) {
    const assignment = await p.sessionPemandu.findUnique({
        where: { id: assignmentId },
        include: { session: true }
    });
    
    if (!assignment) throw new Error("Assignment tidak ditemukan.");
    if (assignment.finishedAt) throw new Error("Assignment sudah selesai.");

    await p.sessionPemandu.update({
        where: { id: assignmentId },
        data: { finishedAt: new Date() }
    });

    revalidatePath("/admin/pemandu-lagu");
    revalidatePath("/admin/mobile/pemandu-lagu");
    revalidatePath("/kasir");
    revalidatePath("/station");

    // Trigger real-time update for cashier
    const room = await p.room.findFirst({ where: { sessions: { some: { id: assignment.sessionId } } } });
    if (room) await broadcast('room-update', { roomId: room.id });

    return { success: true };
}

export async function getSessionPemandu(sessionId: string) {
    return p.sessionPemandu.findMany({
        where: { sessionId },
        include: {
            pemandu: {
                select: {
                    id: true,
                    namaAlias: true,
                    photo: true,
                    category: { select: { name: true, color: true, commission: true } }
                }
            }
        },
        orderBy: { assignedAt: "asc" }
    });
}

// ==========================================
// === KUPON MANAGEMENT ===
// ==========================================

export async function getUnredeemedCoupons(filters?: {
    pemanduId?: number;
    dateFrom?: string;
    dateTo?: string;
    redeemed?: boolean;
}) {
    const where: any = {};

    if (filters?.redeemed !== undefined) {
        where.couponRedeemed = filters.redeemed;
    }
    if (filters?.pemanduId) {
        where.pemanduId = filters.pemanduId;
    }
    if (filters?.dateFrom || filters?.dateTo) {
        where.assignedAt = {};
        if (filters?.dateFrom) where.assignedAt.gte = new Date(filters.dateFrom);
        if (filters?.dateTo) {
            const endDate = new Date(filters.dateTo);
            endDate.setDate(endDate.getDate() + 1);
            where.assignedAt.lt = endDate;
        }
    }

    return p.sessionPemandu.findMany({
        where,
        include: {
            pemandu: {
                select: {
                    id: true,
                    namaAlias: true,
                    category: { select: { name: true, color: true } }
                }
            },
            session: {
                select: {
                    guestName: true,
                    room: { select: { name: true } },
                    startTime: true,
                }
            }
        },
        orderBy: { assignedAt: "desc" }
    });
}

export async function redeemCoupon(couponId: string) {
    const coupon = await p.sessionPemandu.findUnique({
        where: { id: couponId }
    });
    if (!coupon) throw new Error("Kupon tidak ditemukan.");
    if (coupon.couponRedeemed) throw new Error("Kupon sudah ditukar sebelumnya.");

    await p.sessionPemandu.update({
        where: { id: couponId },
        data: {
            couponRedeemed: true,
            redeemedAt: new Date(),
        }
    });
    revalidatePath("/admin/pemandu-lagu");
}

export async function getCouponStats(dateFrom?: string, dateTo?: string) {
    const where: any = {};
    if (dateFrom || dateTo) {
        where.assignedAt = {};
        if (dateFrom) where.assignedAt.gte = new Date(dateFrom);
        if (dateTo) {
            const endDate = new Date(dateTo);
            endDate.setDate(endDate.getDate() + 1);
            where.assignedAt.lt = endDate;
        }
    }

    const allCoupons = await p.sessionPemandu.findMany({
        where,
        select: { commission: true, couponRedeemed: true }
    });

    const totalIssued = allCoupons.length;
    const totalRedeemed = allCoupons.filter((c: any) => c.couponRedeemed).length;
    const totalOutstanding = totalIssued - totalRedeemed;
    const totalCommissionIssued = allCoupons.reduce((sum: number, c: any) => sum + c.commission, 0);
    const totalCommissionRedeemed = allCoupons.filter((c: any) => c.couponRedeemed).reduce((sum: number, c: any) => sum + c.commission, 0);
    const totalCommissionOutstanding = totalCommissionIssued - totalCommissionRedeemed;

    return {
        totalIssued,
        totalRedeemed,
        totalOutstanding,
        totalCommissionIssued,
        totalCommissionRedeemed,
        totalCommissionOutstanding,
    };
}

export async function getPemanduReport(dateFrom?: string, dateTo?: string) {
    const where: any = {};
    if (dateFrom || dateTo) {
        where.assignedAt = {};
        if (dateFrom) where.assignedAt.gte = new Date(dateFrom);
        if (dateTo) {
            const endDate = new Date(dateTo);
            endDate.setDate(endDate.getDate() + 1);
            where.assignedAt.lt = endDate;
        }
    }

    const assignments = await p.sessionPemandu.findMany({
        where,
        include: {
            pemandu: {
                select: { id: true, namaAlias: true, category: { select: { name: true, color: true } } }
            }
        }
    });

    // Group by Pemandu
    const report: Record<number, any> = {};
    assignments.forEach((a: any) => {
        if (!report[a.pemanduId]) {
            report[a.pemanduId] = {
                id: a.pemanduId,
                name: a.pemandu.namaAlias,
                category: a.pemandu.category?.name || '-',
                color: a.pemandu.category?.color || '#ccc',
                totalSessions: 0,
                totalCommission: 0,
                redeemedCommission: 0,
                outstandingCommission: 0
            };
        }
        
        report[a.pemanduId].totalSessions += 1;
        report[a.pemanduId].totalCommission += a.commission;
        if (a.couponRedeemed) {
            report[a.pemanduId].redeemedCommission += a.commission;
        } else {
            report[a.pemanduId].outstandingCommission += a.commission;
        }
    });

    return Object.values(report).sort((a, b) => b.totalCommission - a.totalCommission);
}

export async function getPemanduPrinterSettings() { return await getSettings('printer_type', 'printer_address', 'paper_size', 'auto_print', 'storeName'); }
