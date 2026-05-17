"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { hash } from "bcryptjs";
import { logActivity } from "./audit";

export async function getUsers() {
    return await prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            name: true,
            username: true,
            role: true,
            roleId: true,
            pin: true,
            branchId: true,
            warehouseId: true,
        }
    });
}

export async function createUser(data: any) {
    const password = await hash(data.password, 12);

    await prisma.user.create({
        data: {
            name: data.name,
            username: data.username,
            password: password,
            role: data.role,
            roleId: data.roleId ? Number(data.roleId) : null,
            pin: data.pin || null,
            branchId: data.branchId ? Number(data.branchId) : null,
            warehouseId: data.warehouseId ? Number(data.warehouseId) : null,
        }
    });

    await logActivity("CREATE_USER", `Created new user: ${data.username}`, { name: data.name, roleId: data.roleId });
    revalidatePath("/admin/users");
}

export async function updateUser(id: string, data: any) {
    const updateData: any = {
        name: data.name,
        username: data.username,
        role: data.role,
        roleId: data.roleId ? Number(data.roleId) : null,
        pin: data.pin || null,
        branchId: data.branchId ? Number(data.branchId) : null,
        warehouseId: data.warehouseId ? Number(data.warehouseId) : null,
    };

    if (data.password) {
        updateData.password = await hash(data.password, 12);
    }

    await prisma.user.update({
        where: { id },
        data: updateData
    });

    await logActivity("UPDATE_USER", `Updated user: ${data.username}`, { userId: id, changes: Object.keys(updateData) });
    revalidatePath("/admin/users");
}

export async function deleteUser(id: string) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (user) {
        await prisma.user.delete({ where: { id } });
        await logActivity("DELETE_USER", `Deleted user: ${user.username}`, { userId: id, name: user.name });
    }
    revalidatePath("/admin/users");
}
