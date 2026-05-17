const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("=== PEMULIHAN STOK DARI DATA TRANSAKSI ===\n");

    // 1. Ambil semua order item yang TIDAK dibatalkan
    const items = await prisma.orderItem.findMany({
        where: {
            order: { status: { notIn: ['CANCELLED'] } }
        },
        include: {
            product: { select: { id: true, name: true, isService: true, deletedAt: true } }
        }
    });

    // 2. Hitung total terjual per produk
    const grouped = {};
    for (const item of items) {
        if (item.product.isService || item.product.deletedAt) continue;
        const key = item.productId;
        if (!grouped[key]) grouped[key] = { name: item.product.name, totalSold: 0 };
        grouped[key].totalSold += item.qty;
    }

    // 3. Ambil semua produk aktif (non-service, non-deleted)
    const allProducts = await prisma.product.findMany({
        where: { deletedAt: null, isService: false },
        select: { id: true, name: true, stock: true }
    });

    // 4. Set stok = negatif dari total terjual
    //    Ini menunjukkan berapa banyak yang sudah keluar.
    //    Admin bisa kemudian restock via UI untuk menambahkan stok awal.
    const updates = [];
    for (const p of allProducts) {
        const sold = grouped[p.id]?.totalSold || 0;
        updates.push(
            prisma.product.update({
                where: { id: p.id },
                data: { stock: -sold }
            })
        );
    }

    await prisma.$transaction(updates);

    // 5. Tampilkan hasil
    const results = await prisma.product.findMany({
        where: { deletedAt: null, isService: false },
        select: { id: true, name: true, stock: true },
        orderBy: { name: 'asc' }
    });

    console.log("Nama Produk".padEnd(25) + "| Terjual | Stok Sekarang");
    console.log("-".repeat(55));
    for (const p of results) {
        const sold = grouped[p.id]?.totalSold || 0;
        console.log(
            p.name.padEnd(25) + "| " +
            String(sold).padStart(7) + " | " +
            String(p.stock).padStart(5)
        );
    }

    console.log("\nTotal produk diupdate:", updates.length);
    console.log("\n*** CATATAN: Stok sekarang bernilai negatif karena menghitung barang keluar. ***");
    console.log("*** Silakan lakukan RESTOCK di menu Inventory untuk menambahkan stok fisik. ***");

    await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
