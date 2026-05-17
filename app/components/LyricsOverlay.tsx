"use client";

import { useEffect, useState, useRef } from "react";
import { LrcLine, parseLrc, getActiveLyricIndex, fetchLrc } from "@/lib/lrc-parser";

interface LyricsOverlayProps {
    songTitle: string;
    artist: string;
    videoRef: React.RefObject<HTMLVideoElement | null>;
    enabled: boolean;
}

export function LyricsOverlay({ songTitle, artist, videoRef, enabled }: LyricsOverlayProps) {
    const [lines, setLines] = useState<LrcLine[]>([]);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [loaded, setLoaded] = useState(false);
    const animFrameRef = useRef<number>(0);

    // Fetch lyrics when song changes
    useEffect(() => {
        if (!enabled || !songTitle) {
            setLines([]);
            setLoaded(false);
            return;
        }

        let cancelled = false;

        const loadLyrics = async () => {
            const lrcContent = await fetchLrc(songTitle, artist);
            if (cancelled) return;

            if (lrcContent) {
                const parsed = parseLrc(lrcContent);
                setLines(parsed.lines);
                setLoaded(true);
            } else {
                setLines([]);
                setLoaded(false);
            }
        };

        loadLyrics();
        return () => { cancelled = true; };
    }, [songTitle, artist, enabled]);

    // Sync lyrics with video time
    useEffect(() => {
        if (!enabled || lines.length === 0 || !videoRef.current) return;

        const updateLyrics = () => {
            if (videoRef.current) {
                const currentTime = videoRef.current.currentTime;
                const idx = getActiveLyricIndex(lines, currentTime);
                setActiveIndex(idx);
            }
            // Throttled for TV performance (~10fps for lyrics check is enough)
            setTimeout(() => {
                animFrameRef.current = requestAnimationFrame(updateLyrics);
            }, 100);
        };

        animFrameRef.current = requestAnimationFrame(updateLyrics);
        return () => cancelAnimationFrame(animFrameRef.current);
    }, [lines, enabled, videoRef]);

    if (!enabled || !loaded || lines.length === 0) return null;

    // Show 3 lines: previous, current, next
    const prevLine = activeIndex > 0 ? lines[activeIndex - 1] : null;
    const currentLine = activeIndex >= 0 ? lines[activeIndex] : null;
    const nextLine = activeIndex < lines.length - 1 ? lines[activeIndex + 1] : null;

    return (
        <div className="absolute bottom-20 left-0 right-0 z-30 flex flex-col items-center pointer-events-none select-none">
            {/* Lyrics Container with solid background for TV performance */}
            <div className="bg-black/80 rounded-2xl px-8 py-5 max-w-4xl mx-auto text-center space-y-2">
                {/* Previous line - faded */}
                {prevLine && (
                    <p className="text-xl text-gray-500/60 font-medium transition-all duration-300 leading-relaxed">
                        {prevLine.text}
                    </p>
                )}

                {/* Current line - highlighted */}
                {currentLine && (
                    <p className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-yellow-400 to-amber-400 drop-shadow-[0_0_20px_rgba(250,204,21,0.4)] transition-all duration-300 leading-relaxed animate-in fade-in zoom-in-95 duration-500">
                        {currentLine.text}
                    </p>
                )}

                {/* Next line - dimmed */}
                {nextLine && (
                    <p className="text-xl text-gray-400/50 font-medium transition-all duration-300 leading-relaxed">
                        {nextLine.text}
                    </p>
                )}

                {/* No active line yet */}
                {!currentLine && (
                    <p className="text-2xl text-gray-500/40 font-medium animate-pulse">
                        ♫ ♫ ♫
                    </p>
                )}
            </div>
        </div>
    );
}
