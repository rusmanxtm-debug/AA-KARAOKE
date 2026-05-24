const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const WhatsAppService = require('./server/whatsapp-service');
const EmailService = require('./server/email-service');
const { Client } = require('node-osc');
const { logToFile } = require('./server/logger');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');

// ─── Queue Manager (Persistent) ───────────────────────────────────────────────
const queueManager = require('./server/queue-manager');

if (ffmpegPath) {
    ffmpeg.setFfmpegPath(ffmpegPath);
}

// ─── Global Tipping Requests (in-memory only, ephemeral by design) ────────────
const globalTippingRequests = new Map();

async function enrichSongWithFileUrl(song) {
    // Jika fileUrl sudah berupa path absolut, langsung pakai
    if (song.fileUrl && (song.fileUrl.includes(':\\') || song.fileUrl.includes(':/'))) {
        return song;
    }
    // Jika hanya punya ID, cari fileUrl dari database
    if (song.id) {
        try {
            const dbSong = await prisma.song.findUnique({
                where: { id: song.id },
                select: { fileUrl: true }
            });
            if (dbSong && dbSong.fileUrl) {
                return { ...song, fileUrl: dbSong.fileUrl };
            }
        } catch (e) {
            console.error('[Socket Server] enrichSong error:', e.message);
        }
    }
    return song;
}

function serveStaticVideo(filePath, req, res) {
    if (!filePath || !fsSync.existsSync(filePath)) {
        console.error(`[Socket Server] File NOT FOUND: ${filePath}`);
        const fallbackPath = path.join(__dirname, 'test_download.mp4');
        if (fsSync.existsSync(fallbackPath)) {
            console.log(`[Socket Server] Serving fallback video: ${fallbackPath}`);
            filePath = fallbackPath;
        } else {
            res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
            res.end('Not Found');
            return;
        }
    }
    const stat = fsSync.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filePath).toLowerCase();

    // Check if transcoding is needed (Legacy formats)
    const isLegacy = ['.mpg', '.mpeg', '.dat', '.avi', '.mkv', '.vob', '.ts', '.webm'].includes(ext);

    if (isLegacy) {
        console.log(`[Socket Server] Transcoding legacy format: ${ext} for ${filePath}`);
        res.writeHead(200, {
            'Content-Type': 'video/mp4',
            'Accept-Ranges': 'bytes',
            'X-Content-Type-Options': 'nosniff',
            'Access-Control-Allow-Origin': '*'
        });

        const ffmpegCommand = ffmpeg(filePath)
            .format('mp4')
            .videoCodec('libx264')
            .audioCodec('aac')
            .outputOptions([
                '-movflags frag_keyframe+empty_moov+default_base_moof',
                '-preset ultrafast',
                '-crf 28',
                '-pix_fmt yuv420p',
                '-r 30',
                '-profile:v baseline',
                '-level 3.0',
                '-tune zerolatency'
            ])
            .on('error', (err) => {
                console.error('[Socket Server] FFmpeg error:', err.message);
                if (!res.writableEnded) res.end();
            })
            .on('end', () => {
                console.log('[Socket Server] Transcoding finished');
            });

        ffmpegCommand.pipe(res, { end: true });

        res.on('close', () => {
            try { ffmpegCommand.kill('SIGKILL'); } catch (e) {}
        });
        return;
    }

    // Direct Stream for MP4/MP3
    const range = req.headers.range;
    const contentType = ext === '.mp3' ? 'audio/mpeg' : 'video/mp4';

    // Standard headers for all responses
    const baseHeaders = {
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff'
    };

    if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        let end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (end >= fileSize) end = fileSize - 1;

        if (start >= fileSize) {
            res.writeHead(416, { 
                ...baseHeaders,
                'Content-Range': `bytes */${fileSize}`, 
                'Content-Type': contentType 
            });
            res.end();
            return;
        }

        const chunksize = (end - start) + 1;
        const file = fsSync.createReadStream(filePath, { start, end });
        
        res.writeHead(206, {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Content-Length': chunksize,
            'Content-Type': contentType
        });
        
        file.on('error', (err) => {
            console.error('[Socket Server] Stream error:', err.message);
            if (!res.writableEnded) res.end();
        });

        res.on('close', () => {
            if (!file.destroyed) file.destroy();
        });

        file.pipe(res);
    } else {
        res.writeHead(200, {
            ...baseHeaders,
            'Content-Length': fileSize,
            'Content-Type': contentType
        });
        
        const file = fsSync.createReadStream(filePath);
        
        file.on('error', (err) => {
            console.error('[Socket Server] File read error:', err.message);
            if (!res.writableEnded) res.end();
        });

        res.on('close', () => {
            if (!file.destroyed) file.destroy();
        });

        file.pipe(res);
    }
}

function serveStaticFile(filePath, res) {
    if (!fsSync.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.wav': 'audio/wav',
        '.mp4': 'video/mp4',
        '.woff': 'application/font-woff',
        '.woff2': 'font/woff2',
        '.ttf': 'application/font-ttf',
        '.eot': 'application/vnd.ms-fontobject',
        '.otf': 'application/font-otf',
        '.wasm': 'application/wasm'
    };
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 
        'Content-Type': contentType, 
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    const stream = fsSync.createReadStream(filePath);
    stream.pipe(res);
}

function readJsonBody(req) {
    if (req.bodyPromise) {
        return req.bodyPromise;
    }
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            try {
                resolve(JSON.parse(body));
            } catch (e) {
                resolve({});
            }
        });
    });
}

const httpServer = http.createServer((req, res) => {
    // Enable CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '86400'
        });
        res.end();
        return;
    }

    // Immediately start buffering request body synchronously for POST/PUT requests
    if (req.method === 'POST' || req.method === 'PUT') {
        let bodyResolve;
        req.bodyPromise = new Promise((resolve) => { bodyResolve = resolve; });
        let bodyData = '';
        req.on('data', chunk => { bodyData += chunk.toString(); });
        req.on('end', () => {
            try {
                bodyResolve(JSON.parse(bodyData));
            } catch (e) {
                bodyResolve({});
            }
        });
    }

    handleRequestAsync(req, res).catch(err => {
        console.error("Unhandled async request error:", err);
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: 'Internal Server Error' }));
        }
    });
});

async function handleRequestAsync(req, res) {
    // Enable CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '86400'
        });
        res.end();
        return;
    }

    // Handle Static Files for /tv/ and /sfx/
    if (req.method === 'GET' && req.url.startsWith('/tv/')) {
        const safeUrl = decodeURIComponent(req.url).split('?')[0].replace(/\.\./g, '');
        const filePath = path.join(__dirname, 'public', safeUrl);
        return serveStaticFile(filePath, res);
    }

    if (req.method === 'GET' && req.url.startsWith('/sfx/')) {
        const safeUrl = decodeURIComponent(req.url).split('?')[0].replace(/\.\./g, '');
        const filePath = path.join(__dirname, 'public', safeUrl);
        return serveStaticFile(filePath, res);
    }

    // ── API: Get All Active Rooms ───────────────────────────────────────────
    if (req.method === 'GET' && req.url === '/api/tv/rooms') {
        try {
            const rooms = await prisma.room.findMany({
                orderBy: { id: "asc" }
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify(rooms));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Room Session Details ───────────────────────────────────────────
    if (req.method === 'GET' && req.url.startsWith('/api/tv/room-session')) {
        try {
            const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
            const roomId = urlObj.searchParams.get('roomId');
            if (!roomId) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Missing roomId' }));
                return;
            }

            const room = await prisma.room.findUnique({
                where: { id: roomId },
                include: {
                    sessions: {
                        where: { endTime: null },
                        orderBy: { startTime: 'desc' },
                        take: 1,
                        include: {
                            orders: {
                                include: {
                                    items: {
                                        include: {
                                            product: true
                                        }
                                    }
                                }
                            },
                            pemanduAssignments: {
                                include: {
                                    pemandu: {
                                        include: {
                                            category: {
                                                include: {
                                                    relatedProduct: true
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            if (!room) {
                res.writeHead(404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Room not found' }));
                return;
            }

            const activeSession = room.sessions[0] || null;
            delete room.sessions; // avoid redundancy

            const pricing = await prisma.roomTypePricing.findMany();
            const roomTypes = await prisma.roomType.findMany();
            const activePromos = await prisma.promo.findMany({ where: { active: true } });
            
            const settingsDb = await prisma.systemSetting.findMany();
            const settings = {};
            settingsDb.forEach(s => { settings[s.key] = s.value; });

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ room, session: activeSession, pricing, roomTypes, activePromos, settings }));
        } catch (err) {
            console.error('[Socket Server] room-session API Error:', err);
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Get FNB Menu ───────────────────────────────────────────────────
    if (req.method === 'GET' && req.url === '/api/tv/menu') {
        try {
            const menu = await prisma.product.findMany({
                where: {
                    showInCustomer: true,
                    deletedAt: null
                },
                orderBy: { category: "asc" }
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify(menu));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Search Songs ───────────────────────────────────────────────────
    if (req.method === 'GET' && req.url.startsWith('/api/tv/songs')) {
        try {
            const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
            const query = urlObj.searchParams.get('query') || '';
            const limit = parseInt(urlObj.searchParams.get('limit')) || 20;
            const offset = parseInt(urlObj.searchParams.get('offset')) || 0;

            let songs = [];
            let fetchedFromMeili = false;
            if (query) {
                const MEILI_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
                const MEILI_KEY = process.env.MEILISEARCH_KEY || '';
                try {
                    const headers = { 'Content-Type': 'application/json' };
                    if (MEILI_KEY) headers['Authorization'] = `Bearer ${MEILI_KEY}`;
                    
                    const meiliRes = await fetch(`${MEILI_HOST}/indexes/songs/search`, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            q: query,
                            limit,
                            offset,
                            attributesToRetrieve: ['id', 'title', 'artist', 'language', 'fileUrl', 'active']
                        })
                    });
                    if (meiliRes.ok) {
                        const data = await meiliRes.json();
                        songs = data.hits || [];
                        fetchedFromMeili = true;
                    }
                } catch (e) {
                    console.warn('[Socket Server API] Meilisearch fetch failed, using fallback:', e.message);
                }
            }

            if (!fetchedFromMeili) {
                const where = query ? {
                    active: true,
                    OR: [
                        { title: { contains: query, mode: 'insensitive' } },
                        { artist: { contains: query, mode: 'insensitive' } },
                    ]
                } : { active: true };

                songs = await prisma.song.findMany({
                    where,
                    take: limit,
                    skip: offset,
                    orderBy: { title: 'asc' }
                });
            }

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify(songs));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Place Order ────────────────────────────────────────────────────
    if (req.method === 'POST' && req.url === '/api/tv/place-order') {
        try {
            const body = await readJsonBody(req);
            const { sessionId, items } = body;

            if (!sessionId || !items || !items.length) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Missing parameters' }));
                return;
            }

            let total = 0;
            const orderItemsData = [];

            for (const item of items) {
                const product = await prisma.product.findUnique({ where: { id: item.productId } });
                if (!product) continue;

                total += product.price * item.qty;
                orderItemsData.push({
                    productId: item.productId,
                    qty: item.qty,
                    price: product.price
                });

                if (!product.isService) {
                    await prisma.product.update({
                        where: { id: item.productId },
                        data: { stock: { decrement: item.qty } }
                    });
                }
            }

            const activeShift = await prisma.shift.findFirst({
                where: { status: "OPEN" },
                orderBy: { createdAt: "desc" }
            });

            const newOrder = await prisma.order.create({
                data: {
                    sessionId,
                    shiftId: activeShift ? activeShift.id : null,
                    status: "PENDING_KITCHEN",
                    total,
                    items: { create: orderItemsData }
                }
            });

            await prisma.roomSession.update({
                where: { id: sessionId },
                data: { totalAmount: { increment: total } }
            });

            io.emit("order-update", { sessionId });
            io.emit("new-order", { sessionId });

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true, orderId: newOrder.id }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Toggle Call Staff ──────────────────────────────────────────────
    if (req.method === 'POST' && req.url === '/api/tv/toggle-staff') {
        try {
            const body = await readJsonBody(req);
            const { roomId, calling } = body;

            if (!roomId) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Missing roomId' }));
                return;
            }

            await prisma.room.update({
                where: { id: roomId },
                data: { callingStaff: !!calling }
            });

            io.emit("call-staff", { roomId, calling: !!calling });

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Queue Local Song ───────────────────────────────────────────────
    if (req.method === 'POST' && req.url === '/api/tv/queue-song') {
        try {
            const body = await readJsonBody(req);
            const { roomId, songId } = body;
            if (!roomId || !songId) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Missing parameters' }));
                return;
            }

            const song = await prisma.song.findUnique({ where: { id: parseInt(songId, 10) } });
            if (!song) {
                res.writeHead(404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Song not found' }));
                return;
            }

            const enrichedSong = {
                id: song.id,
                title: song.title,
                artist: song.artist,
                src: `/api/stream/${song.id}`,
                fileUrl: song.fileUrl
            };

            queueManager.enqueueSong(roomId, enrichedSong);

            io.emit('queue-update', { 
                roomId, 
                queue: queueManager.getQueue(roomId), 
                currentSong: queueManager.getCurrentSong(roomId) 
            });

            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Queue YouTube Video ────────────────────────────────────────────
    if (req.method === 'POST' && req.url === '/api/tv/queue-youtube') {
        try {
            const body = await readJsonBody(req);
            const { roomId, videoId, title, artist } = body;

            if (!roomId || !videoId) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ error: 'Missing parameters' }));
                return;
            }

            // Proxy down to Next.js background downloader route
            const nextRes = await fetch('http://127.0.0.1:3000/api/internal/queue-youtube', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId, videoId, title, artist })
            });

            if (!nextRes.ok) {
                const text = await nextRes.text();
                throw new Error(`Next.js internal error: ${text}`);
            }

            const data = await nextRes.json();
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true, data }));
        } catch (err) {
            console.error('[Socket Server] Queue YouTube failed:', err);
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ── API: Search YouTube Videos ──────────────────────────────────────────
    if (req.method === 'GET' && req.url.startsWith('/api/tv/search-youtube')) {
        try {
            const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
            const query = parsedUrl.searchParams.get('query') || '';

            // Proxy down to Next.js background search route
            const nextRes = await fetch(`http://127.0.0.1:3000/api/internal/search-youtube?query=${encodeURIComponent(query)}`);

            if (!nextRes.ok) {
                const text = await nextRes.text();
                throw new Error(`Next.js internal error: ${text}`);
            }

            const data = await nextRes.json();
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify(data));
        } catch (err) {
            console.error('[Socket Server] Search YouTube failed:', err);
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // Handle Universal Streaming (Supports absolute paths from other drives)
    if (req.method === 'GET' && req.url.startsWith('/stream')) {
        try {
            const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
            const fileParam = urlObj.searchParams.get('file');
            if (!fileParam) {
                res.writeHead(400, { 'Access-Control-Allow-Origin': '*' });
                res.end('Missing file parameter');
                return;
            }
            
            // Log for deep debugging
            console.log(`[Socket Server] Stream Request: "${fileParam}"`);
            return serveStaticVideo(fileParam, req, res);
        } catch (e) {
            console.error('[Socket Server] Stream URL Parse Error:', e.message);
            res.writeHead(500, { 'Access-Control-Allow-Origin': '*' });
            res.end('Internal Error');
            return;
        }
    }

    // Handle Legacy /songs/ paths (Relative to public folder)
    if (req.method === 'GET' && req.url.startsWith('/songs/')) {
        console.log(`[Socket Server] HTTP GET: ${req.url}`);
        const safeUrl = decodeURIComponent(req.url).replace(/\.\./g, '');
        const filePath = path.join(__dirname, 'public', safeUrl);
        return serveStaticVideo(filePath, req, res);
    }



    // Handle Standalone Stream API (so TV doesn't need Port 3000 for video)
    if (req.method === 'GET' && req.url.startsWith('/api/stream/')) {
        const parts = req.url.split('/');
        const songIdStr = parts[parts.length - 1];
        const songId = parseInt(songIdStr, 10);

        if (isNaN(songId)) {
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Invalid song id' }));
            return;
        }

        prisma.song.findUnique({
            where: { id: songId },
            select: { fileUrl: true, id: true }
        }).then(song => {
            let finalPath = song ? song.fileUrl : null;
            if (!finalPath) {
                console.warn(`[Socket Server] Standalone Stream: Song ${songId} has no fileUrl, using fallback video`);
                finalPath = path.join(__dirname, 'test_download.mp4');
            } else if (!finalPath.includes(':\\') && !finalPath.includes(':/')) {
                // Remove leading slash if present to avoid absolute path resolution at root drive in Windows
                const relativePath = finalPath.startsWith('/') ? finalPath.substring(1) : finalPath;
                finalPath = path.join(__dirname, 'public', relativePath);
            }

            console.log(`[Socket Server] Standalone Stream resolved: ${finalPath}`);
            return serveStaticVideo(finalPath, req, res);
        }).catch(err => {
            console.error(`[Socket Server] Standalone Stream Error for ID ${songId}:`, err.message);
            res.writeHead(500, { 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        });
        return;
    }

    // Handle Trigger Endpoint
    if (req.method === 'POST' && req.url === '/trigger') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', async () => {
            try {
                const { event, data } = JSON.parse(body);
                logToFile(`[Socket Server] RECV: ${event}`);

                if (event === 'queue-song') {
                    const song = data?.song;
                    const enrichedSong = await enrichSongWithFileUrl(song);
                    const enrichedData = { ...data, song: enrichedSong };
                    const roomId = data?.roomId;

                    if (roomId) {
                        queueManager.enqueueSong(roomId, enrichedSong);
                        io.emit('queue-update', { 
                            roomId, 
                            queue: queueManager.getQueue(roomId), 
                            currentSong: queueManager.getCurrentSong(roomId) 
                        });
                    }
                    io.emit(event, enrichedData);
                }
                else if (event === 'manage-queue') {
                    const roomId = data?.roomId;
                    if (roomId) {
                        const action = data.action;
                        const index = data.index;
                        if (action === 'remove') {
                            queueManager.removeSong(roomId, index);
                        } else if (action === 'move') {
                            queueManager.moveSong(roomId, index, data.direction);
                        }
                        io.emit('queue-update', { roomId, queue: queueManager.getQueue(roomId), currentSong: queueManager.getCurrentSong(roomId) });
                    }
                }
                else if (event === 'system-send-wa') {
                    const { number, message } = data;
                    logToFile(`[Socket Server] Enqueuing WA to ${number}`);
                    waService.sendMessage(number, message)
                        .then(() => logToFile(`[Socket Server] Message sent to ${number}`))
                        .catch(e => logToFile(`[Socket Server] WA Send Error: ${e.message}`));
                }
                else if (event === 'system-send-wa-pdf') {
                    const { number, reportData } = data;
                    logToFile(`[Socket Server] Enqueuing WA PDF to ${number}`);

                    waitForReady()
                        .then(() => waService.sendPdfReport(number, reportData))
                        .then(() => logToFile(`[Socket Server] PDF sent to ${number}`))
                        .catch(e => logToFile(`[Socket Server] PDF Send Error: ${e.message}`));
                }
                else if (event === 'system-send-email-report') { // New Event
                    const { email, reportData, smtpConfig } = data;
                    logToFile(`[Socket Server] Enqueuing Email to ${email}`);

                    // Apply config if provided (Stateless approach)
                    if (smtpConfig) {
                        await emailService.updateConfig(smtpConfig);
                    }

                    emailService.sendPdfReport(email, reportData)
                        .then(() => logToFile(`[Socket Server] Email sent to ${email}`))
                        .catch(e => logToFile(`[Socket Server] Email Send Error: ${e.message}`));
                }
                else if (event === 'system-send-wa-pdf-multicast') {
                    const { numbers, reportData } = data;
                    logToFile(`[Socket Server] Enqueuing PDF Broadcast to ${numbers.length} numbers`);

                    waitForReady()
                        .then(() => waService.sendPdfReportBroadcast(numbers, reportData))
                        .then((count) => logToFile(`[Socket Server] PDF Broadcast sent to ${count} numbers`))
                        .catch(e => logToFile(`[Socket Server] PDF Broadcast Error: ${e.message}`));
                }
                else {
                    // For queue-update: merge with server queue to preserve fileUrls
                    if (event === 'queue-update' && data?.roomId) {
                        const { queue: mergedQueue, currentSong } = queueManager.mergeQueueUpdate(
                            data.roomId,
                            data.queue || [],
                            data.currentSong
                        );
                        data.queue = mergedQueue;
                        data.currentSong = currentSong;
                        io.emit(event, data);
                    } else {
                        io.emit(event, data);
                    }
                }

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
            } catch (e) {
                logToFile(`[Socket Server] Error parsing body: ${e.message}`);
                console.error(`[Socket Server] /trigger parsing error:`, e);
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid JSON', details: e.message }));
            }
        });
    } else if (req.method === 'GET' && req.url === '/api/tv/videotron-config') {
        let minTips = {
            RUNNING_TEXT: 50000,
            VIDEOTRON_TEXT: 100000,
            IMAGE: 150000,
            VIDEO: 300000
        };
        let templates = [
            "Selamat Ulang Tahun, makin sukses, sehat, dan berkah selalu! 🎉",
            "Selamat menikmati kehangatan dan keseruan malam akhir pekan bersama kami! 🥂",
            "Happy Anniversary! Semoga langgeng, romantis, dan bahagia terus! ❤️"
        ];
        let operatorTemplates = [
            "🚗 Parkir Mobil: Panggilan kepada pemilik kendaraan untuk merapat ke area parkir.",
            "✨ Sambutan Malam: Selamat menikmati hidangan dan hiburan malam eksklusif bersama kami.",
            "🎶 Live Performance: Sesi Live DJ / Special Performance akan segera dimulai sesaat lagi!",
            "🚫 Aturan Makanan: PERHATIAN Dilarang keras membawa makanan atau minuman dari luar area.",
            "🎂 Ulang Tahun VIP: Selamat Ulang Tahun kepada tamu VIP yang merayakan malam ini. Sukses selalu!"
        ];
        
        try {
            const settings = await prisma.systemSetting.findMany({
                where: { key: { startsWith: 'videotron_' } }
            });
            const map = {};
            settings.forEach(s => { map[s.key] = s.value; });

            if (map['videotron_min_tip_running']) minTips.RUNNING_TEXT = parseInt(map['videotron_min_tip_running'], 10) || 50000;
            if (map['videotron_min_tip_text']) minTips.VIDEOTRON_TEXT = parseInt(map['videotron_min_tip_text'], 10) || 100000;
            if (map['videotron_min_tip_image']) minTips.IMAGE = parseInt(map['videotron_min_tip_image'], 10) || 150000;
            if (map['videotron_min_tip_video']) minTips.VIDEO = parseInt(map['videotron_min_tip_video'], 10) || 300000;

            if (map['videotron_msg_templates']) {
                try { templates = JSON.parse(map['videotron_msg_templates']); } catch(e){}
            }
            if (map['videotron_operator_templates']) {
                try { operatorTemplates = JSON.parse(map['videotron_operator_templates']); } catch(e){}
            }
        } catch (e) {}

        try {
            const rooms = await prisma.room.findMany({
                orderBy: { id: "asc" }
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ minTips, templates, operatorTemplates, activeRooms: rooms }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    } else if (req.method === 'GET' && req.url === '/api/tv/tipping-queue') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(Array.from(globalTippingRequests.values())));
        return;
    } else if (req.method === 'GET' && req.url === '/status') {
        // Dashboard Pemantau (Port 3001)
        const logPath = path.join(__dirname, 'public', 'tv', 'optimize-status.json');
        let data = { processed: 0, totalFound: 0, success: 0, failed: 0, currentFiles: [] };
        try {
            if (fsSync.existsSync(logPath)) {
                data = JSON.parse(fsSync.readFileSync(logPath, 'utf-8'));
            }
        } catch (e) {}

        const percent = Math.round((data.processed / data.totalFound) * 100) || 0;
        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Optimizer Monitor</title>
                <meta http-equiv="refresh" content="5">
                <style>
                    body { font-family: sans-serif; background: #0f172a; color: #f8fafc; padding: 2rem; }
                    .card { background: #1e293b; padding: 2rem; border-radius: 1rem; max-width: 600px; margin: 0 auto; }
                    h1 { color: #8b5cf6; }
                    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1rem 0; }
                    .stat-item { background: #0f172a; padding: 1rem; border-radius: 0.5rem; text-align: center; }
                    .progress-bar { background: #0f172a; height: 1.5rem; border-radius: 1rem; overflow: hidden; margin: 1rem 0; }
                    .fill { background: linear-gradient(90deg, #8b5cf6, #d946ef); height: 100%; width: ${percent}%; }
                </style>
            </head>
            <body>
                <div class="card">
                    <h1>Optimizer Monitor</h1>
                    <div class="stat-grid">
                        <div class="stat-item"><b>Processed</b><br>${data.processed} / ${data.totalFound}</div>
                        <div class="stat-item"><b>Success</b><br>${data.success}</div>
                    </div>
                    <div class="progress-bar"><div class="fill"></div></div>
                    <div style="text-align:right">${percent}% Complete</div>
                    <div style="margin-top:2rem"><b>Processing:</b><br>${data.currentFiles.map(f => `<div>> ${f}</div>`).join('')}</div>
                </div>
            </body>
            </html>
        `;
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
    } else {
        res.writeHead(404);
        res.end();
    }
}

// Helper: Wait for WA to be ready (max 30s)
const waitForReady = async () => {
    if (waService.status === 'CONNECTED') return true;
    if (waService.status === 'DISCONNECTED') throw new Error("WA Client is DISCONNECTED");

    logToFile(`[Socket Server] Waiting for WA Client to be ready...`);

    let attempts = 0;
    while (attempts < 30) { // 30 seconds max
        await new Promise(r => setTimeout(r, 1000));
        if (waService.status === 'CONNECTED') return true;
        attempts++;
        if (attempts % 5 === 0) logToFile(`[Socket Server] Still waiting for WA... (${attempts}s)`);
    }

    throw new Error("Timeout waiting for WA Client to be ready");
};

const io = new Server(httpServer, {
    // CORS: hanya izinkan origin yang valid
    cors: {
        origin: process.env.ALLOWED_ORIGINS
            ? process.env.ALLOWED_ORIGINS.split(',')
            : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://192.168.1.99:3000', 'http://192.168.1.99'],
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Initialize Services
const waService = new WhatsAppService(io, logToFile);
const emailService = new EmailService(logToFile); // Init Email Service


io.on('connection', (socket) => {
    console.log(`[Socket Server] Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
        console.log(`[Socket Server] Client disconnected: ${socket.id}`);
    });

    // Handle Direct Client Actions (Low Latency)
    socket.on('client-action', (payload) => {
        try {
            const { event, data } = payload;
            console.log(`[Socket Server] DIRECT: ${event} | Room: ${data?.roomId || 'N/A'}`);
            
            const roomId = data?.roomId;

            if (event === 'request-queue' && roomId) {
                socket.emit('queue-update', { 
                    roomId, 
                    queue:       queueManager.getQueue(roomId), 
                    currentSong: queueManager.getCurrentSong(roomId) 
                });
                return;
            }

            if (event === 'playback-next' && roomId) {
                queueManager.nextSong(roomId);
                io.emit('queue-update', { 
                    roomId, 
                    queue:       queueManager.getQueue(roomId), 
                    currentSong: queueManager.getCurrentSong(roomId) 
                });
                return;
            }

            if (event === 'manage-queue' && roomId) {
                const action = data.action;
                const index  = data.index;
                if (action === 'remove') {
                    queueManager.removeSong(roomId, index);
                } else if (action === 'move') {
                    queueManager.moveSong(roomId, index, data.direction);
                }
                io.emit('queue-update', { roomId, queue: queueManager.getQueue(roomId), currentSong: queueManager.getCurrentSong(roomId) });
                return;
            }

            if (event === 'queue-update' && data?.roomId) {
                const { queue: mergedQueue, currentSong } = queueManager.mergeQueueUpdate(
                    data.roomId,
                    data.queue || [],
                    data.currentSong
                );
                data.queue       = mergedQueue;
                data.currentSong = currentSong;
            }

            io.emit(event, data);
        } catch (e) {
            console.error('[Socket Server] Error handling client-action:', e);
        }
    });

    // Handle Admin WA Actions
    socket.on('admin-action', async (payload) => {
        const { action } = payload;
        console.log(`[Socket Server] Admin Action: ${action}`);

        if (action === 'get-wa-status') {
            socket.emit('admin-wa-status', waService.status);
            if (waService.qrCode && waService.status === 'SCAN_QR') {
                socket.emit('admin-wa-qr', waService.qrCode);
            }
        }
        else if (action === 'wa-logout') {
            await waService.logout();
            waService.initialize(); // Restart
        }
        else if (action === 'wa-restart') {
            await waService.fullyDestroy();
            waService.initialize();
        }
        else if (action === 'wa-hard-reset') {
            console.log('[Socket Server] HARD RESET REQUESTED');
            await waService.fullyDestroy();

            // Clean auth
            try {
                await fs.rm(path.join(__dirname, '.wwebjs_auth'), { recursive: true, force: true });
                await fs.rm(path.join(__dirname, '.wwebjs_cache'), { recursive: true, force: true });
                console.log('[Socket Server] Auth/Cache cleared.');
            } catch (e) { console.error(e); }

            waService.initialize(0, `admin-bot-${Date.now()}`);
        }
        else if (action === 'update-email-config') {
            const { config } = payload;
            console.log('[Socket Server] Updating Email Config');
            await emailService.updateConfig(config);
        }
        else if (action === 'test-email-config') {
            const { config } = payload;
            console.log('[Socket Server] Testing Email Connection...');
            const result = await emailService.verifyConnection(config);
            socket.emit('admin-email-test-result', result); // Send result back to requesting socket
        }
    });

    // ── FUNGSI PENYIARAN OUTPUT VIDEOTRON TERPUSAT ─────────────────────────────
    async function siarkanKeVideotron(broadcastData, io) {
        try {
            // Baca pengaturan aktif dari database
            const settingsRows = await prisma.systemSetting.findMany({
                where: { key: { startsWith: 'videotron_' } }
            });
            const config = {};
            settingsRows.forEach(s => { config[s.key] = s.value; });

            const modeKoneksi = config['videotron_connection_type'] || 'WEBPAGE';

            if (modeKoneksi === 'OSC') {
                const oscHost = config['videotron_osc_host'] || '127.0.0.1';
                const oscPort = parseInt(config['videotron_osc_port'], 10) || 7000;
                const oscClient = new Client(oscHost, oscPort);

                const nominal = parseInt(broadcastData.tipAmount, 10) || 0;
                const infoNominal = nominal > 0 ? ` Rp ${nominal.toLocaleString('id-ID')}` : '';
                const teksTayang = `DARI ${broadcastData.guestName || 'Tamu'}${infoNominal}\n${broadcastData.message || ''}`;

                try {
                    oscClient.send('/composition/layers/3/clips/1/video/source/blocktextgenerator/text', teksTayang);
                    oscClient.send('/composition/layers/3/clips/1/connect', 1);
                    console.log(`[Videotron] Siaran (OSC) sukses dikirim ke target ${oscHost}:${oscPort}`);
                } catch (err) {
                    console.error('[Videotron] Gagal mengirim string UDP OSC:', err.message);
                } finally {
                    oscClient.close();
                }
            } else {
                // Jalur Default: Web Page Overlay
                io.emit('CMD_VIDEOTRON_BROADCAST', broadcastData);
                console.log('[Videotron] Siaran (Webpage Overlay) sukses mengudara.');
            }
        } catch (err) {
            console.error('[Videotron] Kesalahan dalam mendistribusikan siaran:', err);
        }
    }

    socket.on('SUBMIT_VIDEOTRON_REQUEST', async (data) => {
        const { roomId, roomToken } = data;
        
        try {
            const room = await prisma.room.findUnique({
                where: { id: roomId },
                select: { token: true }
            });
            
            if (!room) {
                socket.emit('VIDEOTRON_REQUEST_ERROR', { error: 'Akses Ditolak: Ruangan tidak ditemukan.' });
                return;
            }
            
            if (room.token && room.token !== roomToken) {
                console.warn(`[Socket Server] Blocked unauthorized request for Room: ${roomId} with invalid token: ${roomToken}`);
                socket.emit('VIDEOTRON_REQUEST_ERROR', { error: 'Akses Ditolak: Kode QR sudah kedaluwarsa atau tidak valid. Silakan scan ulang Kode QR terbaru di meja Anda.' });
                return;
            }
            
            const requestId = `REQ_${Date.now()}_${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
            const requestPayload = {
                ...data,
                id: requestId,
                status: 'PENDING_APPROVAL',
                createdAt: new Date().toISOString()
            };
            globalTippingRequests.set(requestId, requestPayload);
            console.log(`[Socket Server] Tipping Request Submitted: ${requestId} by ${data.guestName}`);
            
            io.emit('NEW_TIPPING_QUEUE', requestPayload);
            socket.emit('VIDEOTRON_REQUEST_QUEUED', { id: requestId, status: 'PENDING_APPROVAL' });
        } catch (err) {
            console.error('[Socket Server] Error validating tipping request:', err);
            socket.emit('VIDEOTRON_REQUEST_ERROR', { error: 'Gagal memproses autentikasi ruangan: ' + err.message });
        }
    });

    socket.on('APPROVE_VIDEOTRON_REQUEST', async (payload) => {
        const { requestId } = payload;
        const requestData = globalTippingRequests.get(requestId);
        if (!requestData) {
            socket.emit('VIDEOTRON_APPROVE_ERROR', { error: 'Request tidak ditemukan di antrean aktif.' });
            return;
        }

        try {
            console.log(`[Socket Server] Approving Tipping Request ${requestId}...`);
            const room = await prisma.room.findUnique({
                where: { id: requestData.roomId },
                include: {
                    sessions: {
                        where: { endTime: null },
                        orderBy: { startTime: 'desc' },
                        take: 1
                    }
                }
            });

            const activeSession = room?.sessions?.[0];
            const tipAmount = parseInt(requestData.tipAmount, 10) || 0;

            if (activeSession && tipAmount > 0) {
                let saweranProduct = await prisma.product.findFirst({
                    where: { name: { contains: "Saweran", mode: "insensitive" } }
                });
                if (!saweranProduct) {
                    saweranProduct = await prisma.product.create({
                        data: {
                            name: "Saweran Videotron",
                            price: 0,
                            category: "Lain-lain",
                            isService: true,
                            showInCustomer: true
                        }
                    });
                }

                const activeShift = await prisma.shift.findFirst({
                    where: { status: "OPEN" },
                    orderBy: { createdAt: "desc" }
                });

                await prisma.order.create({
                    data: {
                        sessionId: activeSession.id,
                        shiftId: activeShift ? activeShift.id : null,
                        status: "COMPLETED",
                        total: tipAmount,
                        items: {
                            create: [{
                                productId: saweranProduct.id,
                                qty: 1,
                                price: tipAmount
                            }]
                        }
                    }
                });

                await prisma.roomSession.update({
                    where: { id: activeSession.id },
                    data: { totalAmount: { increment: tipAmount } }
                });

                console.log(`[Socket Server] Tipping Rp ${tipAmount} injected into Session ${activeSession.id}`);
                io.emit("order-update", { sessionId: activeSession.id });
            } else {
                console.warn(`[Socket Server] Room ${requestData.roomId} has no active session or zero tip. Displaying broadcast directly.`);
            }

            requestData.status = 'APPROVED';
            globalTippingRequests.delete(requestId);
            
            // Broadcast instruksi tayang via fungsi terpusat
            await siarkanKeVideotron(requestData, io);
            
            io.emit('TIPPING_QUEUE_UPDATED', Array.from(globalTippingRequests.values()));
            socket.emit('VIDEOTRON_APPROVE_SUCCESS', { id: requestId });
        } catch (err) {
            console.error('[Socket Server] Error injecting Tipping Order:', err);
            socket.emit('VIDEOTRON_APPROVE_ERROR', { error: err.message });
        }
    });

    socket.on('REJECT_VIDEOTRON_REQUEST', (payload) => {
        const { requestId } = payload;
        if (globalTippingRequests.has(requestId)) {
            const requestData = globalTippingRequests.get(requestId);
            requestData.status = 'REJECTED';
            globalTippingRequests.delete(requestId);
            console.log(`[Socket Server] Tipping Request Rejected: ${requestId}`);
            
            io.emit('VIDEOTRON_REQUEST_REJECTED', { id: requestId });
            io.emit('TIPPING_QUEUE_UPDATED', Array.from(globalTippingRequests.values()));
            socket.emit('VIDEOTRON_REJECT_SUCCESS', { id: requestId });
        }
    });

    socket.on('OPERATOR_DIRECT_BROADCAST', async (payload) => {
        console.log('[Socket Server] Operator Direct Broadcast Triggered:', payload);
        const broadcastData = {
            ...payload,
            id: `DIRECT_${Date.now()}`,
            status: 'DIRECT_BROADCAST',
            guestName: payload.guestName || 'OPERATOR / VJ',
            tipAmount: 0 // Tanpa biaya / saweran
        };
        await siarkanKeVideotron(broadcastData, io);
    });

    socket.on('ADD_OPERATOR_TEMPLATE', async (payload) => {
        const { templateText } = payload;
        if (!templateText) return;
        try {
            let existing = [];
            const row = await prisma.systemSetting.findFirst({ where: { key: 'videotron_operator_templates' } });
            if (row && row.value) {
                try { existing = JSON.parse(row.value); } catch(e){}
            }
            existing.push(templateText);
            await prisma.systemSetting.upsert({
                where: { key: 'videotron_operator_templates' },
                update: { value: JSON.stringify(existing) },
                create: { key: 'videotron_operator_templates', value: JSON.stringify(existing) }
            });
            io.emit('OPERATOR_TEMPLATES_UPDATED', existing);
        } catch(e){}
    });

    socket.on('DELETE_OPERATOR_TEMPLATE', async (payload) => {
        const { index } = payload;
        try {
            let existing = [];
            const row = await prisma.systemSetting.findFirst({ where: { key: 'videotron_operator_templates' } });
            if (row && row.value) {
                try { existing = JSON.parse(row.value); } catch(e){}
            }
            existing.splice(index, 1);
            await prisma.systemSetting.upsert({
                where: { key: 'videotron_operator_templates' },
                update: { value: JSON.stringify(existing) },
                create: { key: 'videotron_operator_templates', value: JSON.stringify(existing) }
            });
            io.emit('OPERATOR_TEMPLATES_UPDATED', existing);
        } catch(e){}
    });

    // Send initial status on connection
    socket.emit('admin-wa-status', waService.status);
    if (waService.qrCode && waService.status === 'SCAN_QR') socket.emit('admin-wa-qr', waService.qrCode);
});

// Start WA on server start
waService.initialize();

// Graceful Shutdown
const shutdown = async () => {
    console.log('[Socket Server] Shutting down...');
    await waService.fullyDestroy();
    process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

const PORT = 3001;
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Socket Server] Running on http://0.0.0.0:${PORT}`);
});
