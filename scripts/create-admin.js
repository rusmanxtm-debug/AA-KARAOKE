
const { PrismaClient } = require('@prisma/client');
const { hash } = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('Creating admin user...');
    
    const password = await hash('admin123', 12);
    
    const user = await prisma.user.upsert({
        where: { username: 'admin' },
        update: {},
        create: {
            username: 'admin',
            name: 'Super Admin',
            password: password,
            role: 'SUPER_ADMIN'
        }
    });
    
    console.log('Admin user created/verified:');
    console.log('Username: admin');
    console.log('Password: admin123');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
