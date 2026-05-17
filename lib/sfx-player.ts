import { KARAOKE_CONFIG } from "./karaoke-config";

class SFXPlayerManager {
    private players: Map<string, HTMLAudioElement> = new Map();

    constructor() {
        // Preload sounds if in browser
        if (typeof window !== 'undefined') {
            Object.entries(KARAOKE_CONFIG.sfx).forEach(([key, url]) => {
                const audio = new Audio(url);
                audio.preload = "auto";
                this.players.set(key, audio);
            });
        }
    }

    play(name: keyof typeof KARAOKE_CONFIG.sfx) {
        if (typeof window === 'undefined') return;
        
        try {
            const player = this.players.get(name);
            if (player) {
                // Clone node for overlapping identical sounds
                const clone = player.cloneNode() as HTMLAudioElement;
                clone.volume = 0.8;
                clone.play().catch(e => console.warn("SFX block:", e));
            }
        } catch (e) {
            console.error("Failed to play SFX", e);
        }
    }
}

// Global Singleton
export const SFXPlayer = new SFXPlayerManager();
