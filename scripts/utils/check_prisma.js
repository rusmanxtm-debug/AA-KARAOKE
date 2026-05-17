const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log("Checking Prisma Client...");
    if (prisma.role) {
        console.log("SUCCESS: prisma.role is defined.");
        const roles = await prisma.role.findMany();
        console.log(`Found ${roles.length} roles.`);
    } else {
        console.log("FAILURE: prisma.role is UNDEFINED.");
        console.log("Available models:", Object.keys(prisma).filter(k => !k.startsWith('_') && !k.startsWith('$')));
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
