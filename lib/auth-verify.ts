import prisma from "@/lib/prisma";
import { compare } from "bcryptjs";

export async function verifyAdminPin(pinOrPass: string) {
    if (!pinOrPass) return { success: false, message: "PIN/Password Required" };

    // 1. Try PIN Check (Fast)
    const userByPin = await prisma.user.findFirst({
        where: {
            pin: pinOrPass,
            OR: [
                { role: "SUPER_ADMIN" },
                { role: "ADMIN" },
                {
                    userRole: {
                        OR: [
                            { canManageSettings: true },
                            { accessAdmin: true }
                        ]
                    }
                }
            ]
        },
        select: { id: true, name: true, role: true }
    });

    if (userByPin) {
        return { success: true, user: { name: userByPin.name, role: userByPin.role } };
    }

    // 2. Try Password Check (Slow)
    // Find all users with admin-level roles
    const admins = await prisma.user.findMany({
        where: {
            OR: [
                { role: "SUPER_ADMIN" },
                { role: "ADMIN" }
            ]
        },
        select: { name: true, role: true, password: true }
    });

    for (const admin of admins) {
        const isValid = await compare(pinOrPass, admin.password);
        if (isValid) {
            return { success: true, user: { name: admin.name, role: admin.role } };
        }
    }

    return { success: false, message: "PIN atau Password Admin tidak valid" };
}
