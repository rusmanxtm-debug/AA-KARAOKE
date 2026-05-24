"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

// ═══════════════════════════════════════════════════════════════════════════
// VideoPlayer — TV-Grade Edition (v2 – Aggressive Autoplay)
// Designed for Smart TVs with 1GB RAM.
//
// Design Rules:
//   ✗ No backdrop-blur (GPU killer on low-end)
//   ✗ No animations or transitions (except buffering spinner)
//   ✗ No gradient overlays on top of video
//   ✗ No external dependencies beyond socket.io
//   ✗ No re-creating socket on state change
//   ✓ Single socket connection for entire lifecycle
//   ✓ Multi-layered autoplay: muted-first → unmute on success
//   ✓ Safety timer to detect stalled playback
//   ✓ Auto-retry with exponential backoff
//   ✓ Clean error recovery without page reload
//   ✓ Minimal DOM nodes
// ═══════════════════════════════════════════════════════════════════════════

interface VideoPlayerProps {
    roomId: string;
    onSessionUpdated?: () => void;
}

export default function VideoPlayer({ roomId, onSessionUpdated }: VideoPlayerProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const socketRef = useRef<Socket | null>(null);
    const retryTimerRef = useRef<any>(null);
    const playTimerRef = useRef<any>(null);
    const currentSongRef = useRef<any>(null);

    const [currentSong, setCurrentSong] = useState<any>(null);
    const [queue, setQueue] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [connected, setConnected] = useState(false);
    const [buffering, setBuffering] = useState(false);
    const [needsClick, setNeedsClick] = useState(false);
    
    // Feature states
    const [audioMode, setAudioMode] = useState<'stereo'|'left'|'right'>('stereo');
    const [pitch, setPitch] = useState(1.0);
    const [lyricsOff, setLyricsOff] = useState(false);

    const retryCount = useRef(0);
    const MAX_RETRIES = 4;
    
    // Web Audio API refs
    const audioCtxRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
    const splitterRef = useRef<ChannelSplitterNode | null>(null);
    const mergerRef = useRef<ChannelMergerNode | null>(null);
    const gainLLRef = useRef<GainNode | null>(null);
    const gainLRRef = useRef<GainNode | null>(null);
    const gainRLRef = useRef<GainNode | null>(null);
    const gainRRRef = useRef<GainNode | null>(null);

    // Keep ref in sync with state
    useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);
    
    // Clean up AudioContext strictly on component unmount to prevent driver lockups
    useEffect(() => {
        return () => {
            if (audioCtxRef.current) {
                try {
                    console.log('[AudioCtx] Cleaning up AudioContext on component unmount');
                    audioCtxRef.current.close();
                } catch (e) {}
            }
        };
    }, []);

    // Reset pitch and audioMode on every song change to prevent settings from carrying over
    useEffect(() => {
        if (currentSong) {
            setPitch(1.0);
            setAudioMode('stereo');
        }
    }, [currentSong]);
    
    // Apply routing using gain nodes and smooth ramping (20ms) to ensure clickless transitions
    const applyAudioRouting = useCallback((mode: string, immediate = false) => {
        if (!audioCtxRef.current || 
            !gainLLRef.current || !gainLRRef.current || 
            !gainRLRef.current || !gainRRRef.current) return;
            
        const ctx = audioCtxRef.current;
        const now = ctx.currentTime;
        const rampTime = immediate ? 0 : 0.02; // 20ms transition ramp

        let targetLL = 0;
        let targetLR = 0;
        let targetRL = 0;
        let targetRR = 0;

        if (mode === 'stereo') {
            targetLL = 1;
            targetRR = 1;
        } else if (mode === 'left') {
            targetLL = 1;
            targetLR = 1;
        } else if (mode === 'right') {
            targetRL = 1;
            targetRR = 1;
        }

        const setGain = (gainNodeRef: React.MutableRefObject<GainNode | null>, value: number) => {
            const gainNode = gainNodeRef.current;
            if (!gainNode) return;
            try {
                gainNode.gain.cancelScheduledValues(now);
                if (immediate) {
                    gainNode.gain.setValueAtTime(value, now);
                } else {
                    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
                    gainNode.gain.linearRampToValueAtTime(value, now + rampTime);
                }
            } catch (e) {
                console.error('[AudioCtx] Failed to set gain value', e);
                gainNode.gain.value = value;
            }
        };

        setGain(gainLLRef, targetLL);
        setGain(gainLRRef, targetLR);
        setGain(gainRLRef, targetRL);
        setGain(gainRRRef, targetRR);
    }, []);

    const initAudioContext = useCallback(() => {
        const video = videoRef.current;
        if (!video) return;
        
        try {
            // Recreate context only if it was closed
            if (audioCtxRef.current && audioCtxRef.current.state === 'closed') {
                console.log('[AudioCtx] Previous context was closed, resetting');
                audioCtxRef.current = null;
                sourceNodeRef.current = null;
                splitterRef.current = null;
                mergerRef.current = null;
                gainLLRef.current = null;
                gainLRRef.current = null;
                gainRLRef.current = null;
                gainRRRef.current = null;
            }
            
            if (!audioCtxRef.current) {
                console.log('[AudioCtx] Initializing static AudioContext and routing nodes');
                const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                const ctx = new AudioContextClass({ latencyHint: 'playback' });
                audioCtxRef.current = ctx;
                
                splitterRef.current = ctx.createChannelSplitter(2);
                mergerRef.current = ctx.createChannelMerger(2);
                
                // Create static gain nodes for fully pop-free, software routing grid
                gainLLRef.current = ctx.createGain();
                gainLRRef.current = ctx.createGain();
                gainRLRef.current = ctx.createGain();
                gainRRRef.current = ctx.createGain();
                
                // Connect Splitter L (0) to GainLL and GainLR
                if (splitterRef.current && mergerRef.current && 
                    gainLLRef.current && gainLRRef.current && 
                    gainRLRef.current && gainRRRef.current) {
                    
                    splitterRef.current.connect(gainLLRef.current, 0, 0);
                    splitterRef.current.connect(gainLRRef.current, 0, 0);
                    
                    // Connect Splitter R (1) to GainRL and GainRR
                    splitterRef.current.connect(gainRLRef.current, 1, 0);
                    splitterRef.current.connect(gainRRRef.current, 1, 0);
                    
                    // Connect Gain nodes to Merger inputs
                    gainLLRef.current.connect(mergerRef.current, 0, 0); // LL -> Merger L
                    gainRLRef.current.connect(mergerRef.current, 0, 0); // RL -> Merger L
                    gainLRRef.current.connect(mergerRef.current, 0, 1); // LR -> Merger R
                    gainRRRef.current.connect(mergerRef.current, 0, 1); // RR -> Merger R
                    
                    // Connect Merger to destination
                    mergerRef.current.connect(ctx.destination);
                }
            }

            // Always disconnect previous source node before binding a new video element
            if (sourceNodeRef.current) {
                try {
                    sourceNodeRef.current.disconnect();
                } catch (e) {}
                sourceNodeRef.current = null;
            }

            console.log('[AudioCtx] Binding MediaElementAudioSourceNode to video');
            sourceNodeRef.current = audioCtxRef.current.createMediaElementSource(video);
            if (splitterRef.current) {
                sourceNodeRef.current.connect(splitterRef.current);
            }
            
            // Establish initial connection immediately without ramp
            applyAudioRouting(audioMode, true);
            
            if (audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume().catch(() => {});
            }
        } catch (e) {
            console.error('[AudioCtx] Failed to init AudioContext:', e);
        }
    }, [audioMode, applyAudioRouting]);

    // Update routing when mode changes
    useEffect(() => {
        if (!audioCtxRef.current) {
            initAudioContext();
        } else {
            applyAudioRouting(audioMode);
        }
    }, [audioMode, applyAudioRouting, initAudioContext]);

    // Apply Pitch/Tempo
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = pitch;
            // Native pitch manipulation via playbackRate
            // Use preservesPitch = true at standard speed to exploit native hardware pipeline, otherwise false
            if (pitch === 1.0) {
                (videoRef.current as any).preservesPitch = true;
                (videoRef.current as any).mozPreservesPitch = true;
                (videoRef.current as any).webkitPreservesPitch = true;
            } else {
                (videoRef.current as any).preservesPitch = false;
                (videoRef.current as any).mozPreservesPitch = false;
                (videoRef.current as any).webkitPreservesPitch = false;
            }
        }
    }, [pitch, currentSong]);

    // ── Core play helper: try normal → muted fallback → needsClick ───────
    const tryPlay = useCallback(() => {
        const video = videoRef.current;
        if (!video || !currentSongRef.current) return;
        if (!video.paused) return; // already playing

        video.play().then(() => {
            // Autoplay succeeded with sound
            setNeedsClick(false);
            setError(null);
        }).catch(() => {
            // Browser blocked with sound → try muted
            video.muted = true;
            video.play().then(() => {
                // Muted autoplay worked → show tap-to-unmute instead
                setNeedsClick(true);
                setError(null);
            }).catch(() => {
                // Even muted failed → must require user gesture
                setNeedsClick(true);
            });
        });
    }, []);

    // ── Skip to next song (Server handles state) ───────────────
    const skipToNext = useCallback(() => {
        const socket = socketRef.current;
        if (!socket) return;
        socket.emit('client-action', { event: 'playback-next', data: { roomId } });

        setError(null);
        setBuffering(false);
        retryCount.current = 0;
        clearTimeout(retryTimerRef.current);
        clearTimeout(playTimerRef.current);
    }, [roomId]);

    // ── Aggressive autoplay on song change ───────────────────────────────
    useEffect(() => {
        if (!currentSong) return;
        clearTimeout(playTimerRef.current);

        // Try play after a short delay to let <video> mount & load
        playTimerRef.current = setTimeout(() => tryPlay(), 300);

        // Safety net: check again at 1s and 3s in case the first attempt was too early
        const t1 = setTimeout(() => tryPlay(), 1000);
        const t2 = setTimeout(() => tryPlay(), 3000);

        return () => {
            clearTimeout(playTimerRef.current);
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [currentSong, tryPlay]);

    // ── Socket: single connection, never recreated ───────────────────────
    useEffect(() => {
        const socketUrl = `http://${window.location.hostname}`;
        const socket = io(socketUrl, {
            transports: ['websocket', 'polling'],
            reconnectionAttempts: Infinity,
            reconnectionDelay: 3000,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            setConnected(true);
            setError(null);
            socket.emit('join-room', roomId);
            socket.emit('client-action', { event: 'request-queue', data: { roomId } });
        });

        socket.on('disconnect', () => setConnected(false));

        socket.on('queue-update', (data: any) => {
            if (data.roomId !== roomId) return;
            setQueue(data.queue || []);
            setCurrentSong(data.currentSong || null);
        });

        socket.on('control-playback', (data: any) => {
            if (data.roomId !== roomId) return;
            const video = videoRef.current;
            if (!video) return;
            const action = typeof data === 'string' ? data : data.action;
            switch (action) {
                case 'play':   video.play().catch(() => {}); break;
                case 'pause':  video.pause(); break;
                case 'next':   skipToNext(); break;
                case 'replay': video.currentTime = 0; video.play().catch(() => {}); break;
            }
        });

        socket.on('control-volume', (data: any) => {
            if (data.roomId !== roomId) return;
            const video = videoRef.current;
            if (!video) return;
            const action = typeof data === 'string' ? data : data.action;
            if (action === 'up')     video.volume = Math.min(1, video.volume + 0.1);
            if (action === 'down')   video.volume = Math.max(0, video.volume - 0.1);
            if (action === 'mute')   video.muted = true;
            if (action === 'unmute') video.muted = false;
        });

        socket.on('control-audio', (data: any) => {
            if (data.roomId !== roomId) return;
            setAudioMode(data.mode);
        });

        socket.on('control-pitch', (data: any) => {
            if (data.roomId !== roomId) return;
            if (data.action === 'up') setPitch(p => Math.min(2.0, p + 0.05));
            if (data.action === 'down') setPitch(p => Math.max(0.5, p - 0.05));
            if (data.action === 'reset') setPitch(1.0);
        });

        socket.on('control-sfx', (data: any) => {
            if (data.roomId !== roomId) return;
            const audio = new Audio(`/sfx/${data.sfxType}.mp3`);
            audio.play().catch(() => console.log('SFX play prevented'));
        });

        socket.on('control-lyrics', (data: any) => {
            if (data.roomId !== roomId) return;
            setLyricsOff(!data.enabled);
        });

        socket.on('session-updated', (data: any) => {
            if (data.roomId !== roomId) return;
            if (onSessionUpdated) onSessionUpdated();
        });

        return () => { socket.disconnect(); };
    }, [roomId, skipToNext, onSessionUpdated]);

    // ── Video error handler with retry ───────────────────────────────────
    const handleVideoError = useCallback(() => {
        const video = videoRef.current;
        if (!video || !currentSong) return;

        if (retryCount.current < MAX_RETRIES) {
            retryCount.current++;
            const delay = retryCount.current * 2000;
            setError(`Loading... retry ${retryCount.current}/${MAX_RETRIES}`);
            retryTimerRef.current = setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.load();
                    tryPlay();
                }
            }, delay);
        } else {
            setError('Cannot play this file. Skipping in 3s...');
            retryTimerRef.current = setTimeout(skipToNext, 3000);
        }
    }, [currentSong, skipToNext, tryPlay]);

    // ── Event: video has enough data to play ─────────────────────────────
    const handleCanPlay = useCallback(() => {
        setBuffering(false);
        tryPlay();
    }, [tryPlay]);

    // ── Event: metadata loaded (duration known) ──────────────────────────
    const handleLoadedData = useCallback(() => {
        setBuffering(false);
        tryPlay();
    }, [tryPlay]);

    // ── User clicks to unlock autoplay & unmute ──────────────────────────
    const handleUserClick = useCallback(() => {
        setNeedsClick(false);
        // DON'T create AudioContext here — it permanently captures audio via
        // createMediaElementSource() and breaks on song changes on low-end TVs.
        // Only resume if it already exists (user was using L/R channel mode).
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
        }
        const video = videoRef.current;
        if (video) {
            video.muted = false;
            video.play().catch(() => {});
        }
    }, []);

    // ── Build video source URL ───────────────────────────────────────────
    const videoSrc = currentSong
        ? `${currentSong.src}?roomId=${roomId}`
        : undefined;

    return (
        <div
            onClick={handleUserClick}
            style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                backgroundColor: '#000',
                overflow: 'hidden',
                cursor: needsClick ? 'pointer' : 'default',
            }}
        >
            {/* ── Video Element ─────────────────────────────────────── */}
            <video
                key={currentSong ? currentSong.id : 'idle'}
                ref={videoRef}
                src={videoSrc}
                autoPlay
                playsInline
                preload="auto"
                onEnded={skipToNext}
                onError={handleVideoError}
                onWaiting={() => setBuffering(true)}
                onPlaying={() => { 
                    setBuffering(false); 
                    setError(null); 
                    retryCount.current = 0;
                    // Always initialize AudioContext on play so the pipeline is pre-established!
                    initAudioContext();
                }}
                onCanPlay={handleCanPlay}
                onLoadedData={handleLoadedData}
                style={{
                    position: 'absolute',
                    top: 0, left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    zIndex: 1,
                    display: currentSong ? 'block' : 'none'
                }}
            />
            
            {/* ── Lyrics Masking Overlay ────────────────────────────── */}
            {lyricsOff && currentSong && (
                <div style={{
                    position: 'absolute',
                    bottom: 0, left: 0, right: 0,
                    height: '18%', // Cover bottom part where hardsubs usually are
                    backgroundColor: 'black',
                    zIndex: 5
                }} />
            )}

            {/* ── "Tap to Unmute" Overlay ────────────────────────────── */}
            {needsClick && (
                <div style={{
                    position: 'absolute',
                    top: 0, left: 0,
                    width: '100%', height: '100%',
                    zIndex: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    cursor: 'pointer',
                }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>🔇</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#fff', letterSpacing: 2 }}>
                        TAP TO UNMUTE
                    </div>
                    <div style={{ fontSize: 13, color: '#888', marginTop: 8 }}>
                        Video is playing muted — tap anywhere to enable sound
                    </div>
                </div>
            )}

            {/* ── Song Title (top-left, simple solid bg) ────────────── */}
            {currentSong && (
                <div style={{
                    position: 'absolute',
                    top: 16, left: 16,
                    zIndex: 10,
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    padding: '12px 20px',
                    borderRadius: 12,
                    maxWidth: '50%',
                }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#fff', lineHeight: 1.2 }}>
                        {currentSong.title}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#a78bfa', letterSpacing: 2, textTransform: 'uppercase', marginTop: 4 }}>
                        {currentSong.artist}
                    </div>
                </div>
            )}

            {/* ── Connection Status (top-right, tiny) ───────────────── */}
            <div style={{
                position: 'absolute',
                top: 16, right: 16,
                zIndex: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: 'rgba(0,0,0,0.6)',
                padding: '6px 12px',
                borderRadius: 20,
            }}>
                <div style={{
                    width: 8, height: 8,
                    borderRadius: '50%',
                    backgroundColor: connected ? '#22c55e' : '#ef4444',
                }} />
                <span style={{ fontSize: 10, color: '#999', fontFamily: 'monospace', textTransform: 'uppercase' }}>
                    {connected ? 'online' : 'offline'}
                </span>
            </div>

            {/* ── Buffering Spinner (center) ────────────────────────── */}
            {buffering && (
                <div style={{
                    position: 'absolute',
                    top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%)',
                    zIndex: 10,
                }}>
                    <div style={{
                        width: 48, height: 48,
                        border: '4px solid rgba(255,255,255,0.15)',
                        borderTopColor: '#a78bfa',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite',
                    }} />
                </div>
            )}

            {/* ── Error Message (bottom center) ────────────────────── */}
            {error && !buffering && (
                <div style={{
                    position: 'absolute',
                    bottom: 32, left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 10,
                    backgroundColor: '#dc2626',
                    color: '#fff',
                    padding: '10px 24px',
                    borderRadius: 24,
                    fontSize: 14,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                }}>
                    {error}
                </div>
            )}

            {/* ── Idle Screen (no song) ─────────────────────────────── */}
            {!currentSong && (
                <div style={{
                    position: 'absolute',
                    top: 0, left: 0,
                    width: '100%', height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                }}>
                    <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.15 }}>🎵</div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: 'rgba(255,255,255,0.12)', textTransform: 'uppercase', letterSpacing: 4 }}>
                        Waiting for Songs
                    </div>
                </div>
            )}

            {/* ── CSS Keyframes ─────────────────────────────────────── */}
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}


