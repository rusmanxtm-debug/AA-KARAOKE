
import prisma from "../lib/prisma";

async function verify() {
    console.log("--- Security Implementation Verification ---");

    // 1. Verify Core Models
    const branches = await prisma.branch.findMany({ include: { warehouses: true } });
    console.log(`\n[+] Branches found: ${branches.length}`);
    branches.forEach(b => {
        console.log(`    - ${b.name} (ID: ${b.id}) has ${b.warehouses.length} warehouses`);
    });

    if (branches.length === 0) console.error("    [!] FAIL: No branches found. Migration might have failed.");
    else console.log("    [OK] Branches exist.");

    // 2. Verify Security Data Coverage
    const users = await prisma.user.findMany();
    const usersWithBranch = users.filter(u => u.branchId);
    console.log(`\n[+] Users found: ${users.length}`);
    console.log(`    - Assigned to Branch: ${usersWithBranch.length}`);
    console.log(`    - Unassigned: ${users.length - usersWithBranch.length}`);

    if (usersWithBranch.length < users.length) console.warn("    [!] WARN: Some users are unassigned. They may default to global view or fail access.");

    const products = await prisma.product.findMany();
    const productStocks = await prisma.productStock.findMany();

    console.log(`\n[+] Stock Coverage:`);
    console.log(`    - Products: ${products.length}`);
    console.log(`    - Warehouse Stock Records: ${productStocks.length}`);

    if (productStocks.length >= products.length) console.log("    [OK] Stock migration seems to have covered products.");
    else console.warn("    [!] WARN: Not all products have warehouse stock records yet needs sync?");

    // 3. Verify Floor/Room Assignment
    const floors = await prisma.floor.findMany();
    const floorsWithBranch = floors.filter(f => f.branchId);
    console.log(`\n[+] Floors found: ${floors.length}`);
    console.log(`    - Assigned to Branch: ${floorsWithBranch.length}`);

    if (floorsWithBranch.length < floors.length) console.warn("    [!] FAIL: Some floors are unassigned to branches!");
    else console.log("    [OK] All floors assigned.");

    console.log("\n--- Manual Verification Steps ---");
    console.log("1. Login as Admin. Verify you see data for your assigned Branch.");
    console.log("2. Create Purchase Order. Verify it updates stock in your Warehouse (check ProductStock table).");
    console.log("3. Open Cashier. Start Session. Verify Rooms are visible.");
    console.log("4. Make Order. Verify stock decrement happens in your Warehouse.");
    console.log("5. Check Reports. Verify Daily Sales only shows data for your branch.");

    console.log("\n[+] Verification Complete.");
}

verify()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
