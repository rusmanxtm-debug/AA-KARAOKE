"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getMembers() {
    try {
        return await prisma.member.findMany({
            orderBy: { name: 'asc' }
        });
    } catch (e) {
        console.error("[Members] Error fetching members:", e);
        return [];
    }
}

export async function searchMembers(query: string) {
    if (!query || query.length < 2) return [];
    try {
        return await prisma.member.findMany({
            where: {
                OR: [
                    { name: { contains: query, mode: 'insensitive' } },
                    { phone: { contains: query } }
                ]
            },
            take: 10
        });
    } catch (e) {
        console.error("[Members] Error searching members:", e);
        return [];
    }
}

export async function createMember(data: { name: string; phone: string; email?: string }) {
    try {
        const newMember = await prisma.member.create({
            data: {
                ...data,
                tier: "Silver",
                points: 0
            }
        });
        revalidatePath("/kasir/members");
        return { success: true, member: newMember };
    } catch (e: any) {
        console.error("[Members] Error creating member:", e);
        if (e.code === 'P2002') {
            return { success: false, error: "Phone number already registered" };
        }
        return { success: false, error: "Failed to create member" };
    }
}

export async function updateMemberPoints(memberId: string, pointsToAdd: number) {
    try {
        const member = await prisma.member.update({
            where: { id: memberId },
            data: {
                points: { increment: pointsToAdd }
            }
        });

        // Simple tier logic
        let tier = member.tier;
        if (member.points >= 10000) tier = "Platinum";
        else if (member.points >= 5000) tier = "Gold";

        if (tier !== member.tier) {
            await prisma.member.update({
                where: { id: memberId },
                data: { tier }
            });
        }

        revalidatePath("/kasir/members");
        return { success: true };
    } catch (e) {
        console.error("[Members] Error updating points:", e);
        return { success: false };
    }
}
