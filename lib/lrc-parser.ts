/**
 * LRC Lyrics Parser & Provider
 * 
 * Parses standard LRC format lyrics files and provides
 * time-synced lyrics data for the karaoke player.
 * 
 * LRC Format Example:
 * [00:12.00]Line 1 of lyrics
 * [00:17.20]Line 2 of lyrics
 * [ti:Song Title]
 * [ar:Artist Name]
 */

export interface LrcLine {
    time: number;   // Time in seconds
    text: string;   // Lyrics text
}

export interface LrcMetadata {
    title?: string;
    artist?: string;
    album?: string;
    by?: string;
    offset?: number; // ms offset
}

export interface ParsedLrc {
    metadata: LrcMetadata;
    lines: LrcLine[];
}

/**
 * Parse LRC format string into structured data.
 */
export function parseLrc(lrcContent: string): ParsedLrc {
    const lines = lrcContent.split('\n');
    const metadata: LrcMetadata = {};
    const lrcLines: LrcLine[] = [];

    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g;
    const metaRegex = /\[(\w+):(.+)\]/;

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        // Check for metadata tags
        const metaMatch = trimmed.match(metaRegex);
        if (metaMatch && !trimmed.match(timeRegex)) {
            const [, key, value] = metaMatch;
            switch (key.toLowerCase()) {
                case 'ti': metadata.title = value.trim(); break;
                case 'ar': metadata.artist = value.trim(); break;
                case 'al': metadata.album = value.trim(); break;
                case 'by': metadata.by = value.trim(); break;
                case 'offset': metadata.offset = parseInt(value.trim()); break;
            }
            continue;
        }

        // Parse time-stamped lines
        let match;
        const times: number[] = [];
        timeRegex.lastIndex = 0; // Reset regex

        while ((match = timeRegex.exec(trimmed)) !== null) {
            const minutes = parseInt(match[1]);
            const seconds = parseInt(match[2]);
            const ms = match[3].length === 2 
                ? parseInt(match[3]) * 10  // [00:12.34] → 340ms
                : parseInt(match[3]);       // [00:12.345] → 345ms
            times.push(minutes * 60 + seconds + ms / 1000);
        }

        // Get the text after all timestamps
        const text = trimmed.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, '').trim();

        // Create entries for each timestamp (some LRC lines have multiple timestamps)
        for (const time of times) {
            if (text) {
                lrcLines.push({ time, text });
            }
        }
    }

    // Sort by time
    lrcLines.sort((a, b) => a.time - b.time);

    return { metadata, lines: lrcLines };
}

/**
 * Get the currently active lyric line index based on current playback time.
 */
export function getActiveLyricIndex(lines: LrcLine[], currentTime: number): number {
    if (lines.length === 0) return -1;

    // Find the last line that has started
    for (let i = lines.length - 1; i >= 0; i--) {
        if (currentTime >= lines[i].time) {
            return i;
        }
    }

    return -1;
}

/**
 * Fetch LRC content for a song, either from local file or API.
 * Returns null if not found.
 */
export async function fetchLrc(songTitle: string, artist: string): Promise<string | null> {
    // Strategy 1: Check local LRC file in public/lrc/
    try {
        const sanitized = songTitle.replace(/[^a-zA-Z0-9\s]/g, '').trim().replace(/\s+/g, '_');
        const response = await fetch(`/lrc/${sanitized}.lrc`);
        if (response.ok) {
            return await response.text();
        }
    } catch (e) {
        // Ignore, try next strategy
    }

    // Strategy 2: Try lrclib.net free API (no auth required)
    try {
        const params = new URLSearchParams({
            track_name: songTitle,
            artist_name: artist
        });
        const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`);
        if (response.ok) {
            const results = await response.json();
            if (results.length > 0 && results[0].syncedLyrics) {
                return results[0].syncedLyrics;
            }
        }
    } catch (e) {
        console.warn("[LRC] Failed to fetch from API:", e);
    }

    return null;
}
