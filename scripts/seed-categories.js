
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const CATEGORIES = [
    { name: "Indonesian", code: "ID" },
    { name: "English", code: "EN" },
    { name: "Korean", code: "KR" },
    { name: "Japanese", code: "JP" },
    { name: "Chinese", code: "CN" },
];

async function main() {
    console.log('Seeding categories...');
    for (const cat of CATEGORIES) {
        await prisma.songCategory.upsert({
            where: { code: cat.code },
            update: {},
            create: cat,
        });
    }
    console.log('Done!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
