
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const users = await prisma.user.findMany({
        select: { username: true, role: true }
    });
    console.log("Current Users and Roles:", users);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
