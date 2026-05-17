"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getRoles() {
    return await prisma.role.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { users: true } } }
    });
}

export async function createRole(data: any) {
    await prisma.role.create({
        data: {
            name: data.name,
            description: data.description,
            color: data.color || "bg-gray-100 text-gray-700",
            icon: data.icon || "User",

            accessAdmin: data.accessAdmin === "on" || data.accessAdmin === true,
            accessCashier: data.accessCashier === "on" || data.accessCashier === true,

            canManageUsers: data.canManageUsers === "on" || data.canManageUsers === true,
            canManageRoles: data.canManageRoles === "on" || data.canManageRoles === true,
            canManageInventory: data.canManageInventory === "on" || data.canManageInventory === true,
            canManageRooms: data.canManageRooms === "on" || data.canManageRooms === true,
            canViewReports: data.canViewReports === "on" || data.canViewReports === true,
            canManageSettings: data.canManageSettings === "on" || data.canManageSettings === true,
        }
    });
    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
}

export async function updateRole(id: number, data: any) {
    await prisma.role.update({
        where: { id },
        data: {
            name: data.name,
            description: data.description,
            color: data.color,
            icon: data.icon,

            accessAdmin: data.accessAdmin === "on" || data.accessAdmin === true,
            accessCashier: data.accessCashier === "on" || data.accessCashier === true,

            canManageUsers: data.canManageUsers === "on" || data.canManageUsers === true,
            canManageRoles: data.canManageRoles === "on" || data.canManageRoles === true,
            canManageInventory: data.canManageInventory === "on" || data.canManageInventory === true,
            canManageRooms: data.canManageRooms === "on" || data.canManageRooms === true,
            canViewReports: data.canViewReports === "on" || data.canViewReports === true,
            canManageSettings: data.canManageSettings === "on" || data.canManageSettings === true,
        }
    });
    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
}

export async function deleteRole(id: number) {
    // Prevent deleting if users attached?
    const count = await prisma.user.count({ where: { roleId: id } });
    if (count > 0) {
        throw new Error("Cannot delete role assigned to users.");
    }

    await prisma.role.delete({ where: { id } });
    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
}
