const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Setting PIN for admin user...");
    const user = await prisma.user.update({
        where: { username: 'admin' },
        data: { pin: '123456' } // Simple PIN for testing
    });
    console.log(`PIN set for ${user.username}: 123456`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
