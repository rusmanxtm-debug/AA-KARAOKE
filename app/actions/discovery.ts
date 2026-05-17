"use server";

import { searchYouTube } from "./youtube";

export async function getTrendingKaraoke() {
    // We search for common trending karaoke terms
    const queries = [
        "karaoke terbaru indonesia 2024",
        "karaoke hits indonesia",
        "karaoke dangdut terbaru",
        "karaoke pop indonesia terbaru"
    ];
    
    // Pick a random one or combine? Let's just search for the first one for now
    const query = queries[0];
    const res = await searchYouTube(query);
    
    if (res.success) {
        // Filter out results that are definitely NOT karaoke if needed
        // but searchYouTube already appends "karaoke"
        return { success: true, results: res.results.slice(0, 12) };
    }
    
    return { success: false, error: res.error };
}

export async function getNewKaraokeReleases() {
    // Search for specifically "uploaded this week" style results if possible
    // For now, just a specific query
    const res = await searchYouTube("karaoke terbaru minggu ini");
    
    if (res.success) {
        return { success: true, results: res.results.slice(0, 12) };
    }
    
    return { success: false, error: res.error };
}
