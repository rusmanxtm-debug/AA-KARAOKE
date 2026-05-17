"use client";

import { useState } from "react";
import { KARAOKE_CONFIG } from "@/lib/karaoke-config";

export function PromoVideo({ opacity = 0.3 }: { opacity?: number }) {
    const [useFallback, setUseFallback] = useState(false);

    const videoSrc = useFallback 
        ? KARAOKE_CONFIG.promoVideoFallback 
        : KARAOKE_CONFIG.promoVideoUrl;

    return (
        <video 
            src={videoSrc} 
            autoPlay 
            loop 
            muted 
            playsInline
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            style={{ opacity }}
            onError={() => {
                // If local file fails, try CDN fallback
                if (!useFallback) {
                    console.warn("[PromoVideo] Local file failed, switching to CDN fallback");
                    setUseFallback(true);
                }
            }}
        />
    );
}
