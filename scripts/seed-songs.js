
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SONGS = [
    { title: "Bohemian Rhapsody", artist: "Queen", language: "EN", genre: "Rock" },
    { title: "Hotel California", artist: "Eagles", language: "EN", genre: "Rock" },
    { title: "Kangen", artist: "Dewa 19", language: "ID", genre: "Pop Rock" },
    { title: "Separuh Aku", artist: "Noah", language: "ID", genre: "Pop" },
    { title: "Yesterday", artist: "The Beatles", language: "EN", genre: "Pop" },
    { title: "Bintang di Surga", artist: "Peterpan", language: "ID", genre: "Pop Rock" },
    { title: "Sweet Child O' Mine", artist: "Guns N' Roses", language: "EN", genre: "Rock" },
    { title: "Takkan Berpaling", artist: "Kla Project", language: "ID", genre: "Pop" },
    { title: "Someone Like You", artist: "Adele", language: "EN", genre: "Pop" },
    { title: "Pupus", artist: "Dewa 19", language: "ID", genre: "Pop Rock" },
    { title: "Fix You", artist: "Coldplay", language: "EN", genre: "Alternative" },
    { title: "Sempurna", artist: "Andra and The Backbone", language: "ID", genre: "Pop Rock" },
];

async function main() {
    console.log('Seeding songs...');
    for (const song of SONGS) {
        await prisma.song.create({
            data: song,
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
