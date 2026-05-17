const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function sync() {
    console.log('--- Syncing Songs to Meilisearch ---');
    
    const MEILI_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
    const MEILI_KEY = process.env.MEILISEARCH_KEY || '';
    
    const songs = await prisma.song.findMany();
    console.log(`Found ${songs.length} songs in database.`);

    const headers = { 'Content-Type': 'application/json' };
    if (MEILI_KEY) headers['Authorization'] = `Bearer ${MEILI_KEY}`;

    // 1. Create Index Settings
    console.log('Configuring index settings...');
    await fetch(`${MEILI_HOST}/indexes/songs/settings`, {
        method: 'PATCH',
        headers: headers,
        body: JSON.stringify({
            searchableAttributes: ['title', 'artist', 'genre'],
            filterableAttributes: ['language', 'genre', 'active'],
            sortableAttributes: ['createdAt', 'playCount']
        })
    });

    // 2. Upload Documents in chunks
    const chunkSize = 1000;
    for (let i = 0; i < songs.length; i += chunkSize) {
        const chunk = songs.slice(i, i + chunkSize);
        console.log(`Uploading chunk ${Math.floor(i/chunkSize) + 1}...`);
        
        const res = await fetch(`${MEILI_HOST}/indexes/songs/documents`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(chunk)
        });

        if (!res.ok) {
            console.error(`Failed to upload chunk: ${res.statusText}`);
        }
    }

    console.log('--- Sync Complete ---');
    console.log('Meilisearch is now processing the documents.');
}

sync().catch(console.error).finally(() => prisma.$disconnect());
