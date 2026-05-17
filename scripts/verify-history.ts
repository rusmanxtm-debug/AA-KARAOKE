
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Manually defining query structure to mimic Server Action
async function getStockMovements(filters: any) {
    const where: any = {};
    if (filters?.type) where.type = filters.type;
    return await prisma.stockMovement.findMany({
        where,
        include: { product: true }
    });
}

async function main() {
    console.log('--- Starting History Verification ---');

    // 1. Create Test Data
    console.log('1. Setting up test data...');
    const product = await prisma.product.create({
        data: { name: 'History Test Product', category: 'TEST', price: 1000, stock: 0 }
    });

    await prisma.stockMovement.createMany({
        data: [
            { productId: product.id, type: 'PO_RECEIPT', quantity: 100, notes: 'Ref Receipt' },
            { productId: product.id, type: 'SALE', quantity: -5, notes: 'Ref Sale' },
            { productId: product.id, type: 'ADJUSTMENT', quantity: -2, notes: 'Ref Adj' }
        ]
    });

    // 2. Test Fetching All
    console.log('2. Fetching all history for product...');
    const moves = await prisma.stockMovement.findMany({
        where: { productId: product.id },
        include: { product: true }
    });
    console.log(`Found ${moves.length} records. (Expected 3)`);
    if (moves.length !== 3) console.error('FAIL: Count mismatch');

    // 3. Test Filtering Logic (Simulation)
    console.log('3. Simulating Server Action Filtering (Type=SALE)...');
    const sales = await getStockMovements({ type: 'SALE' });
    // Note: this fetches ALL sales in DB, so we check if our specific one exists
    const mySale = sales.find((s: any) => s.productId === product.id);

    if (mySale) console.log('PASS: Found SALE record via filter.');
    else console.error('FAIL: Filter returned no matching record.');

    // Cleanup
    console.log('Cleaning up...');
    await prisma.stockMovement.deleteMany({ where: { productId: product.id } });
    await prisma.product.delete({ where: { id: product.id } });
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
