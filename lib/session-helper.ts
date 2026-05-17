import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * Session/Auth Helper
 * Sentralisasi extract user data dari NextAuth session
 */

export async function getCurrentUser() {
    const session = await getServerSession(authOptions);
    const user = session?.user as any;
    return {
        id: user?.id,
        name: user?.name,
        role: user?.role,
        branchId: user?.branchId ? Number(user.branchId) : undefined,
        warehouseId: user?.warehouseId ? Number(user.warehouseId) : undefined,
    };
}
