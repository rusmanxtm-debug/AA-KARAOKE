const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Seeding Default Roles...");

    const roles = [
        {
            name: "Super Admin",
            description: "Full System Access",
            color: "bg-red-100 text-red-700",
            icon: "Shield",
            accessAdmin: true,
            accessCashier: true,
            canManageUsers: true,
            canManageRoles: true,
            canManageInventory: true,
            canManageRooms: true,
            canViewReports: true,
            canManageSettings: true
        },
        {
            name: "Admin",
            description: "Operational Administrator",
            color: "bg-violet-100 text-violet-700",
            icon: "Settings",
            accessAdmin: true,
            accessCashier: false, // Explicitly no cashier access per rule? Or allow? Let's say false.
            canManageUsers: true,
            canManageRoles: false, // Only Super Admin edits roles? Let's allow Admin for now or restricted. false is safer.
            canManageInventory: true,
            canManageRooms: true,
            canViewReports: true,
            canManageSettings: true
        },
        {
            name: "Cashier",
            description: "Point of Sale Operator",
            color: "bg-green-100 text-green-700",
            icon: "User",
            accessAdmin: false,
            accessCashier: true,
            canManageUsers: false,
            canManageRoles: false,
            canManageInventory: false,
            canManageRooms: false, // Maybe view status?
            canViewReports: false,
            canManageSettings: false
        }
    ];

    for (const r of roles) {
        const role = await prisma.role.upsert({
            where: { name: r.name },
            update: r,
            create: r
        });
        console.log(`Upserted Role: ${role.name}`);
    }

    console.log("Migrating Users to Roles...");
    // Auto-link existing users based on 'role' string
    const users = await prisma.user.findMany({ where: { roleId: null } });
    for (const u of users) {
        let matchingRoleName = "";
        if (u.role === "SUPER_ADMIN") matchingRoleName = "Super Admin";
        else if (u.role === "ADMIN") matchingRoleName = "Admin";
        else if (u.role === "CASHIER" || u.role === "KASIR") matchingRoleName = "Cashier";

        if (matchingRoleName) {
            const role = await prisma.role.findUnique({ where: { name: matchingRoleName } });
            if (role) {
                await prisma.user.update({
                    where: { id: u.id },
                    data: { roleId: role.id }
                });
                console.log(`Migrated User ${u.username} to Role ${matchingRoleName}`);
            }
        }
    }

    console.log("Done.");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
