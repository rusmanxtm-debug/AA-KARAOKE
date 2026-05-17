
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
    console.log('--- Starting Schema Verification ---');

    // 1. Create Product
    console.log('1. Creating Test Product...');
    const product = await prisma.product.create({
        data: {
            name: 'Schema Test Product',
            category: 'TEST',
            price: 1000,
            stock: 0
        }
    });
    console.log('PASS: Created Product', product.id);

    // 2. Create StockMovement (Test Relation)
    console.log('2. Creating StockMovement...');
    const movement = await prisma.stockMovement.create({
        data: {
            productId: product.id,
            type: 'TEST_ADJUSTMENT',
            quantity: 50,
            notes: 'Testing schema relation'
        }
    });
    console.log('PASS: Created StockMovement', movement.id);

    // 3. Verify Relation
    console.log('3. Verifying Product->StockMovement Relation...');
    const prodWithMovements = await prisma.product.findUnique({
        where: { id: product.id },
        include: { stockMovements: true }
    });

    if (prodWithMovements.stockMovements.length > 0) {
        console.log('PASS: Relation verified. Count:', prodWithMovements.stockMovements.length);
    } else {
        console.error('FAIL: No stock movements found on product.');
    }

    // 4. Test PurchaseOrder new fields
    console.log('4. Testing PurchaseOrder deliveryNote field...');
    const supplier = await prisma.supplier.create({ data: { name: 'Test Supplier' } });
    const po = await prisma.purchaseOrder.create({
        data: {
            supplierId: supplier.id,
            deliveryNote: 'DN-TEST-123',
            receivedAt: new Date()
        }
    });

    if (po.deliveryNote === 'DN-TEST-123') {
        console.log('PASS: PurchaseOrder deliveryNote saved correctly.');
    } else {
        console.error('FAIL: deliveryNote mismatch.');
    }

    // Cleanup
    console.log('Cleaning up...');
    await prisma.stockMovement.deleteMany({ where: { productId: product.id } });
    await prisma.purchaseOrder.delete({ where: { id: po.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.supplier.delete({ where: { id: supplier.id } });
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
