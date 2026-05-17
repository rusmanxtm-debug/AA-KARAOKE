"use client";

import { useEffect, useState, useRef } from "react";
import { Star, Flame, Trophy } from "lucide-react";

export function ScoreOverlay({ score, onComplete }: { score: number, onComplete: () => void }) {
    const [displayScore, setDisplayScore] = useState(0);

    // Animate score from 0 to final
    useEffect(() => {
        let current = 0;
        const totalDuration = 2000;
        const interval = 50;
        const step = Math.max(1, (score / totalDuration) * interval);

        const timer = setInterval(() => {
            current += step;
            if (current >= score) {
                setDisplayScore(score);
                clearInterval(timer);
            } else {
                setDisplayScore(Math.floor(current));
            }
        }, interval);

        return () => clearInterval(timer);
    }, [score]);

    const onCompleteRef = useRef(onComplete);
    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    // Auto-unmount after delay (Score screen normally shows for 5-6 seconds)
    useEffect(() => {
        const timer = setTimeout(() => {
            onCompleteRef.current();
        }, 6000);
        return () => clearTimeout(timer);
    }, []);

    let message = "Good effort!";
    let Icon = Star;
    let color = "text-yellow-400";
    let glow = "shadow-yellow-400/50";

    if (score >= 95) {
        message = "PERFECT VOCAL!";
        Icon = Trophy;
        color = "text-fuchsia-400";
        glow = "shadow-fuchsia-400/50";
    } else if (score >= 85) {
        message = "EXCELLENT!";
        Icon = Flame;
        color = "text-orange-400";
        glow = "shadow-orange-400/50";
    }

    return (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/90 animate-in fade-in zoom-in duration-700">
            {/* Background elements */}
            <div className={`absolute w-96 h-96 rounded-full bg-gradient-to-tr from-violet-600/30 to-fuchsia-600/30 blur-3xl animate-pulse`}></div>
            
            <div className="relative z-10 flex flex-col items-center text-center">
                <Icon size={80} className={`${color} mb-6 animate-bounce`} />
                <h2 className="text-3xl font-bold tracking-widest text-gray-300 mb-2">FINAL SCORE</h2>
                
                <div className={`text-9xl font-black ${color} drop-shadow-[0_0_30px_currentColor] mb-6 font-mono`}>
                    {displayScore}
                </div>
                
                <div className={`text-5xl font-black bg-gradient-to-r ${score >= 90 ? 'from-fuchsia-400 to-violet-400' : 'from-yellow-400 to-orange-400'} bg-clip-text text-transparent uppercase tracking-wider`}>
                    {message}
                </div>
            </div>
        </div>
    );
}
