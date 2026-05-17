const { PrismaClient } = require('@prisma/client')
const { hash } = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
    // 1. Create Admin User
    const password = await hash('admin123', 12)
    const admin = await prisma.user.upsert({
        where: { username: 'admin' },
        update: {},
        create: {
            username: 'admin',
            name: 'Super Admin',
            password,
            role: 'SUPER_ADMIN',
        },
    })
    console.log({ admin })

    // 2. Create Rooms
    const roomsData = [
        { id: '101', name: 'Standard 101', type: 'STANDARD', capacity: 4, status: 'AVAILABLE', pricePerHour: 50000 },
        { id: '102', name: 'Standard 102', type: 'STANDARD', capacity: 4, status: 'AVAILABLE', pricePerHour: 50000 },
        { id: 'VIP-1', name: 'VIP Lounge', type: 'VIP', capacity: 8, status: 'AVAILABLE', pricePerHour: 100000 },
        { id: 'VVIP-1', name: 'Royal Suite', type: 'VVIP', capacity: 15, status: 'AVAILABLE', pricePerHour: 200000 },
    ]

    for (const r of roomsData) {
        await prisma.room.upsert({
            where: { id: r.id },
            update: {},
            create: r,
        })
    }
    console.log('Rooms seeded')

    // 3. Create Inventory / Products
    const products = [
        { name: 'French Fries', category: 'FOOD', price: 25000, stock: 50 },
        { name: 'Fried Rice', category: 'FOOD', price: 35000, stock: 30 },
        { name: 'Coke Pitcher', category: 'BEVERAGE', price: 45000, stock: 20 },
        { name: 'Mineral Water', category: 'BEVERAGE', price: 10000, stock: 100 },
        { name: 'Snack Platter', category: 'SNACK', price: 55000, stock: 15 },
        { name: 'Extra Mic', category: 'OTHER', price: 20000, stock: 999, isService: true },
    ]

    for (const p of products) {
        await prisma.product.create({
            data: p,
        })
    }
    console.log('Products seeded')
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
