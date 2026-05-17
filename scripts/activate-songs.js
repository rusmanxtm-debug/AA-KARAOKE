// Script to activate all songs
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    // Check inactive songs
    const inactiveSongs = await prisma.song.findMany({
        where: { active: false }
    });

    console.log(`Found ${inactiveSongs.length} inactive songs`);

    if (inactiveSongs.length > 0) {
        console.log('Inactive songs:');
        inactiveSongs.forEach(s => console.log(`  - ${s.id}: ${s.artist} - ${s.title}`));

        // Activate all songs
        const result = await prisma.song.updateMany({
            where: { active: false },
            data: { active: true }
        });

        console.log(`\nActivated ${result.count} songs`);
    }

    // Show total song count
    const total = await prisma.song.count();
    const activeCount = await prisma.song.count({ where: { active: true } });
    console.log(`\nTotal songs: ${total}, Active: ${activeCount}`);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
