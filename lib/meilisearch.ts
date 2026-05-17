/**
 * Meilisearch Client Wrapper
 * Provides instant search for 27,000+ songs
 */

const MEILI_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
const MEILI_KEY = process.env.MEILISEARCH_KEY || '';
const SONGS_INDEX = 'songs';

interface MeiliSong {
    id: number;
    title: string;
    artist: string;
    language: string;
    fileUrl: string;
    filePath: string | null;
    locationId: number | null;
    active: boolean;
}

interface MeiliSearchResult {
    hits: MeiliSong[];
    estimatedTotalHits: number;
    processingTimeMs: number;
}

async function meiliRequest(path: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (MEILI_KEY) headers['Authorization'] = `Bearer ${MEILI_KEY}`;

    const res = await fetch(`${MEILI_HOST}${path}`, {
        ...options,
        headers: { ...headers, ...options.headers as Record<string, string> },
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Meilisearch error ${res.status}: ${text}`);
    }
    return res.json();
}

/**
 * Search songs with instant results (< 10ms for 27K+ songs)
 */
export async function searchSongs(query: string, limit = 20, offset = 0, filters?: string): Promise<MeiliSearchResult> {
    const body: any = {
        q: query,
        limit,
        offset,
        attributesToRetrieve: ['id', 'title', 'artist', 'language', 'fileUrl', 'active'],
    };
    if (filters) body.filter = filters;

    return meiliRequest(`/indexes/${SONGS_INDEX}/search`, {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

/**
 * Get popular/random songs (when no query)
 */
export async function getPopularSongs(limit = 20): Promise<MeiliSearchResult> {
    return meiliRequest(`/indexes/${SONGS_INDEX}/search`, {
        method: 'POST',
        body: JSON.stringify({
            q: '',
            limit,
            attributesToRetrieve: ['id', 'title', 'artist', 'language', 'fileUrl', 'active'],
            filter: 'active = true',
        }),
    });
}

/**
 * Index a batch of songs into Meilisearch
 */
export async function indexSongs(songs: MeiliSong[]) {
    return meiliRequest(`/indexes/${SONGS_INDEX}/documents`, {
        method: 'POST',
        body: JSON.stringify(songs),
    });
}

/**
 * Delete a batch of songs from Meilisearch
 */
export async function deleteFromIndex(songIds: number[]) {
    return meiliRequest(`/indexes/${SONGS_INDEX}/documents/delete-batch`, {
        method: 'POST',
        body: JSON.stringify(songIds),
    });
}

/**
 * Setup index with proper searchable/filterable attributes
 */
export async function setupIndex() {
    // Create or update index
    try {
        await meiliRequest(`/indexes`, {
            method: 'POST',
            body: JSON.stringify({ uid: SONGS_INDEX, primaryKey: 'id' }),
        });
    } catch (e) {
        // Index might already exist
    }

    // Set searchable attributes (title and artist are most important)
    await meiliRequest(`/indexes/${SONGS_INDEX}/settings/searchable-attributes`, {
        method: 'PUT',
        body: JSON.stringify(['title', 'artist', 'language']),
    });

    // Set filterable attributes
    await meiliRequest(`/indexes/${SONGS_INDEX}/settings/filterable-attributes`, {
        method: 'PUT',
        body: JSON.stringify(['language', 'active', 'locationId']),
    });

    // Set sortable attributes
    await meiliRequest(`/indexes/${SONGS_INDEX}/settings/sortable-attributes`, {
        method: 'PUT',
        body: JSON.stringify(['title', 'artist']),
    });

    // Typo tolerance for karaoke search (users often misspell)
    await meiliRequest(`/indexes/${SONGS_INDEX}/settings/typo-tolerance`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: true, minWordSizeForTypos: { oneTypo: 3, twoTypos: 6 } }),
    });

    console.log('[Meilisearch] Index configured successfully');
}

/**
 * Check if Meilisearch is available
 */
export async function isMeilisearchAvailable(): Promise<boolean> {
    try {
        await meiliRequest('/health');
        return true;
    } catch (e) {
        return false;
    }
}
