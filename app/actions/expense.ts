"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function createExpense(data: {
    category: string;
    amount: number;
    description?: string;
    date?: Date;
    branchId?: number;
    userId?: string;
}) {
    try {
        const expense = await prisma.expense.create({
            data: {
                category: data.category,
                amount: data.amount,
                description: data.description,
                date: data.date || new Date(),
                branchId: data.branchId,
                userId: data.userId,
            },
        });
        revalidatePath("/admin/mobile/reports");
        revalidatePath("/admin/reports");
        return { success: true, expense };
    } catch (error) {
        console.error("Error creating expense:", error);
        return { success: false, error: "Failed to create expense" };
    }
}

export async function getExpenses(branchId?: number) {
    try {
        return await prisma.expense.findMany({
            where: {
                ...(branchId ? { branchId } : {}),
                category: { notIn: ["PURCHASING", "STOK"] }
            },
            orderBy: { date: 'desc' },
            include: { user: { select: { name: true } } }
        });
    } catch (error) {
        console.error("Error fetching expenses:", error);
        return [];
    }
}

export async function deleteExpense(id: string) {
    try {
        await prisma.expense.delete({ where: { id } });
        revalidatePath("/admin/mobile/reports");
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (error) {
        console.error("Error deleting expense:", error);
        return { success: false, error: "Failed to delete expense" };
    }
}
