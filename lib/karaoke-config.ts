export const KARAOKE_CONFIG = {
    // Media URLs — Use local files for offline performance
    // Replace with CDN URL for cloud deployment: "https://videos.pexels.com/video-files/3163534/3163534-hd_1920_1080_30fps.mp4"
    promoVideoUrl: "/promo.mp4",
    // Fallback if local promo video doesn't exist
    promoVideoFallback: "https://videos.pexels.com/video-files/3163534/3163534-hd_1920_1080_30fps.mp4",
    
    // SFX Sources — Local files for offline KTV performance
    // Place your professional audio files in public/sfx/ to replace these placeholders
    sfx: {
        applause: "/sfx/applause.wav",
        cheer: "/sfx/cheer.wav",
        boo: "/sfx/boo.wav",
        drumroll: "/sfx/drumroll.wav",
        score: "/sfx/score.wav"
    },
    
    // Timing Configurations (in ms)
    timings: {
        scoringDuration: 6000,   // How long the score is shown
        autoHideOverlay: 8000,   // How long before UI auto-hides
    },
    
    // Scoring
    scoring: {
        enabled: false,
        minRandomScore: 80,
        maxRandomScore: 100
    },

    // Lyrics
    lyrics: {
        enabled: false,              // Enable LRC lyrics fetching & display
        fetchFromApi: true,         // Try fetching from lrclib.net if local LRC not found
        localLrcPath: "/lrc/",      // Path to local .lrc files in public/
    }
};
