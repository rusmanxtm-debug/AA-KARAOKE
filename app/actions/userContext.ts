"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session-helper";
import { logActivity } from "./audit";

export async function switchUserBranch(branchId: number | null) {
    const user = await getCurrentUser();
    
    // Only Admin or Super Admin can switch context dynamically
    if (!user || (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN")) {
        throw new Error("Unauthorized to switch branch context");
    }

    let targetWarehouseId = null;

    if (branchId !== null) {
        // Try to automatically select the first warehouse of the target branch
        const firstWarehouse = await prisma.warehouse.findFirst({
            where: { branchId },
            orderBy: { id: "asc" }
        });
        if (firstWarehouse) {
            targetWarehouseId = firstWarehouse.id;
        }
    }

    await prisma.user.update({
        where: { id: user.id },
        data: {
            branchId: branchId,
            warehouseId: targetWarehouseId
        }
    });

    // Audit Log for security purposes
    const branchName = branchId ? `Branch ID ${branchId}` : "All Branches (Global)";
    await logActivity("SWITCH_BRANCH_CONTEXT", `User ${user.name} switched context to ${branchName}`, {
        userId: user.id,
        newBranchId: branchId,
        newWarehouseId: targetWarehouseId
    });

    return { success: true };
}
