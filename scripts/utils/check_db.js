const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Checking recent Completed Sessions...");
    const sessions = await prisma.roomSession.findMany({
        where: { status: 'COMPLETED' },
        take: 5,
        orderBy: { endTime: 'desc' },
        include: { room: true }
    });
    console.log('Recent Completed Sessions:', JSON.stringify(sessions, null, 2));

    console.log("\nChecking active/last shifts...");
    const shifts = await prisma.shift.findMany({
        take: 2,
        orderBy: { createdAt: 'desc' }
    });
    console.log('Shifts:', JSON.stringify(shifts, null, 2));

    console.log("\nChecking Room Pricing...");
    const prices = await prisma.roomTypePricing.findMany();
    console.log('RoomTypePricing:', JSON.stringify(prices, null, 2));

    const rooms = await prisma.room.findMany({ select: { name: true, pricePerHour: true, type: true } });
    console.log('Rooms Base Price:', JSON.stringify(rooms, null, 2));
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
