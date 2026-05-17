const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Starting Transaction Clean Up...");

    try {
        // 1. Delete Order Items first (FK dependency)
        const deletedItems = await prisma.orderItem.deleteMany({});
        console.log(`Deleted ${deletedItems.count} OrderItems`);

        // 2. Delete Orders
        const deletedOrders = await prisma.order.deleteMany({});
        console.log(`Deleted ${deletedOrders.count} Orders`);

        // 3. Delete Room Sessions
        const deletedSessions = await prisma.roomSession.deleteMany({});
        console.log(`Deleted ${deletedSessions.count} RoomSessions`);

        // 4. Delete Shifts
        const deletedShifts = await prisma.shift.deleteMany({});
        console.log(`Deleted ${deletedShifts.count} Shifts`);

        // 5. Reset Room Statuses to AVAILABLE
        await prisma.room.updateMany({
            data: { status: 'AVAILABLE' }
        });
        console.log("Reset all Rooms to AVAILABLE");

        console.log("Clean up finished successfully.");
    } catch (e) {
        console.error("Error clearing transactions:", e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
