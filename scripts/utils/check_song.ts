
import prisma from "./lib/prisma";

async function main() {
    const song = await prisma.song.findUnique({ where: { id: 1 } });
    console.log("Song 1:", song);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
