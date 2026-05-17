/**
 * Queue Manager — In-Memory + Persistent Queue for Karaoke Rooms
 *
 * Stores the current playing song and upcoming queue per room.
 * Persists to disk so queue survives server restarts.
 */

const fs = require('fs');
const path = require('path');

const PERSIST_FILE = path.join(__dirname, '..', 'data.queue.json');
const DEBOUNCE_MS  = 1000; // Wait 1s after last change before writing to disk

// ── In-Memory State ──────────────────────────────────────────────────────────

/** @type {Record<string, any[]>} */
const roomQueues = {};

/** @type {Record<string, any | null>} */
const roomCurrentSong = {};

// ── Persistence ──────────────────────────────────────────────────────────────

let saveTimeout = null;

function scheduleSave() {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
        try {
            const state = { roomQueues, roomCurrentSong, savedAt: new Date().toISOString() };
            fs.writeFileSync(PERSIST_FILE, JSON.stringify(state, null, 2), 'utf-8');
        } catch (e) {
            console.error('[QueueManager] Failed to persist queue:', e.message);
        }
    }, DEBOUNCE_MS);
}

function loadPersistedQueue() {
    try {
        if (!fs.existsSync(PERSIST_FILE)) return;
        const raw   = fs.readFileSync(PERSIST_FILE, 'utf-8');
        const state = JSON.parse(raw);

        if (state.roomQueues) {
            Object.assign(roomQueues, state.roomQueues);
        }
        if (state.roomCurrentSong) {
            Object.assign(roomCurrentSong, state.roomCurrentSong);
        }
        console.log(`[QueueManager] Restored queue from ${state.savedAt || 'disk'}`);
    } catch (e) {
        console.warn('[QueueManager] Could not restore queue (starting fresh):', e.message);
    }
}

// Load on startup
loadPersistedQueue();

// ── Queue Operations ─────────────────────────────────────────────────────────

function getQueue(roomId) {
    return roomQueues[roomId] || [];
}

function getCurrentSong(roomId) {
    return roomCurrentSong[roomId] || null;
}

/**
 * Add a song to the room queue.
 * If nothing is playing, it becomes the current song immediately.
 */
function enqueueSong(roomId, song) {
    if (!roomQueues[roomId]) roomQueues[roomId] = [];

    if (!roomCurrentSong[roomId] && roomQueues[roomId].length === 0) {
        roomCurrentSong[roomId] = song;
    } else {
        roomQueues[roomId].push(song);
    }
    scheduleSave();
}

/**
 * Advance to the next song (called when current song ends or is skipped).
 * Returns the new current song (or null if queue is empty).
 */
function nextSong(roomId) {
    const q = roomQueues[roomId] || [];
    if (q.length > 0) {
        roomCurrentSong[roomId] = q.shift();
    } else {
        roomCurrentSong[roomId] = null;
    }
    scheduleSave();
    return roomCurrentSong[roomId];
}

/**
 * Remove a song from the queue by index.
 */
function removeSong(roomId, index) {
    if (!roomQueues[roomId]) return;
    roomQueues[roomId].splice(index, 1);
    scheduleSave();
}

/**
 * Move a song up or down in the queue.
 */
function moveSong(roomId, index, direction) {
    const q = roomQueues[roomId];
    if (!q) return;

    if (direction === 'up' && index > 0) {
        [q[index], q[index - 1]] = [q[index - 1], q[index]];
    } else if (direction === 'down' && index < q.length - 1) {
        [q[index], q[index + 1]] = [q[index + 1], q[index]];
    }
    scheduleSave();
}

/**
 * Merge an incoming queue update with server state (preserves fileUrls).
 */
function mergeQueueUpdate(roomId, incomingQueue, incomingCurrentSong) {
    const serverQueue = roomQueues[roomId] || [];

    const mergedQueue = incomingQueue.map(incomingSong => {
        const serverSong = serverQueue.find(s => s.id === incomingSong.id);
        if (serverSong?.fileUrl && !incomingSong.fileUrl) {
            return { ...incomingSong, fileUrl: serverSong.fileUrl };
        }
        return incomingSong;
    });

    roomQueues[roomId] = mergedQueue;

    if (incomingCurrentSong !== undefined) {
        if (incomingCurrentSong === null) {
            roomCurrentSong[roomId] = null;
        } else {
            const serverCurrent = serverQueue.find(s => s.id === incomingCurrentSong?.id);
            if (serverCurrent?.fileUrl && !incomingCurrentSong.fileUrl) {
                roomCurrentSong[roomId] = { ...incomingCurrentSong, fileUrl: serverCurrent.fileUrl };
            } else {
                roomCurrentSong[roomId] = incomingCurrentSong;
            }
        }
    }

    scheduleSave();
    return { queue: mergedQueue, currentSong: roomCurrentSong[roomId] || null };
}

/**
 * Clear the queue for a room (e.g. when session ends).
 */
function clearRoom(roomId) {
    delete roomQueues[roomId];
    delete roomCurrentSong[roomId];
    scheduleSave();
}

/**
 * Get a snapshot of all room queues (for debugging).
 */
function getSnapshot() {
    return { roomQueues, roomCurrentSong };
}

module.exports = {
    getQueue,
    getCurrentSong,
    enqueueSong,
    nextSong,
    removeSong,
    moveSong,
    mergeQueueUpdate,
    clearRoom,
    getSnapshot,
};
