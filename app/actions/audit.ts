"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session-helper";

export async function logActivity(
    action: string,
    description: string,
    metadata?: any
) {
    try {
        const user = await getCurrentUser();
        const userId = user.id;
        const userName = user.name || "System";
        const userRole = user.role || "SYSTEM";

        // If no user session (e.g. system task), we can log as System or skip
        // For now, let's log everything. If userId is missing, it might be a system action or unauthorized (but server action shouldn't be reached if unauthorized usually)

        await prisma.auditLog.create({
            data: {
                userId: userId, // Can be null if system action
                userName: userName,
                userRole: userRole,
                action: action,
                description: description,
                metadata: metadata ? JSON.stringify(metadata) : null,
            }
        });
    } catch (error) {
        console.error("Failed to log activity:", error);
        // Don't throw error to avoid blocking the main action
    }
}

export async function getAuditLogs(limit = 50, offset = 0, filters?: {
    action?: string,
    userId?: string,
    search?: string
}) {
    const where: any = {};

    if (filters?.action && filters.action !== 'all') {
        where.action = filters.action;
    }

    if (filters?.userId && filters.userId !== 'all') {
        where.userId = filters.userId;
    }

    if (filters?.search) {
        where.OR = [
            { description: { contains: filters.search, mode: 'insensitive' } },
            { userName: { contains: filters.search, mode: 'insensitive' } }
        ];
    }

    const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: limit,
            skip: offset,
        }),
        prisma.auditLog.count({ where })
    ]);

    return { logs, total };
}

export async function getAuditUsers() {
    // Get unique users from logs for filter dropdown
    const logs = await prisma.auditLog.findMany({
        select: { userId: true, userName: true },
        distinct: ['userId']
    });
    return logs.map(l => ({ id: l.userId, name: l.userName }));
}
