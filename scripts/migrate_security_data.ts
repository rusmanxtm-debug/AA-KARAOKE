
import prisma from "../lib/prisma";

async function main() {
    console.log("Starting Security Data Migration...");

    // 1. Create Default Branch "Kantor Pusat"
    let mainBranch = await prisma.branch.findFirst({ where: { name: "Kantor Pusat" } });
    if (!mainBranch) {
        mainBranch = await prisma.branch.create({
            data: {
                name: "Kantor Pusat",
                location: "Main Location"
            }
        });
        console.log("Created Main Branch:", mainBranch.id);
    } else {
        console.log("Main Branch already exists:", mainBranch.id);
    }

    // 2. Create Default Warehouse "Gudang Utama"
    let mainWarehouse = await prisma.warehouse.findFirst({ where: { name: "Gudang Utama" } });
    if (!mainWarehouse) {
        mainWarehouse = await prisma.warehouse.create({
            data: {
                name: "Gudang Utama",
                branchId: mainBranch.id
            }
        });
        console.log("Created Main Warehouse:", mainWarehouse.id);
    } else {
        console.log("Main Warehouse already exists:", mainWarehouse.id);
    }

    // 3. Assign Users to Main Branch/Warehouse if null
    const users = await prisma.user.findMany({
        where: { OR: [{ branchId: null }, { warehouseId: null }] }
    });

    if (users.length > 0) {
        console.log(`Assigning ${users.length} users to Main Branch/Warehouse...`);
        await prisma.user.updateMany({
            where: { OR: [{ branchId: null }, { warehouseId: null }] },
            data: {
                branchId: mainBranch.id,
                warehouseId: mainWarehouse.id
            }
        });
    }

    // 4. Migrate Product Stock to ProductStock (Main Warehouse)
    const products = await prisma.product.findMany({});
    console.log(`Checking stock for ${products.length} products...`);

    for (const p of products) {
        const stockRecord = await prisma.productStock.findUnique({
            where: {
                productId_warehouseId: {
                    productId: p.id,
                    warehouseId: mainWarehouse.id
                }
            }
        });

        if (!stockRecord) {
            // Move 'stock' to ProductStock
            await prisma.productStock.create({
                data: {
                    productId: p.id,
                    warehouseId: mainWarehouse.id,
                    stock: p.stock
                }
            });
            // console.log(`Migrated stock for ${p.name}: ${p.stock}`);
        }
    }

    // 5. Update existing Shifts to Main Branch
    await prisma.shift.updateMany({
        where: { branchId: null },
        data: { branchId: mainBranch.id }
    });

    // 6. Update existing Floors to Main Branch
    await prisma.floor.updateMany({
        where: { branchId: null },
        data: { branchId: mainBranch.id }
    });

    console.log("Migration Completed!");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
