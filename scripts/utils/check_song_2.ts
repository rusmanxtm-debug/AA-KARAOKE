
import prisma from "./lib/prisma";

async function main() {
    const song = await prisma.song.findUnique({ where: { id: 2 } });
    console.log("Song 2:", song);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
