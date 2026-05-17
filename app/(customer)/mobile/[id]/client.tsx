"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { Play, Pause, SkipForward, Mic, Music2, RotateCcw, Search, Utensils, Settings as SettingsIcon, Bell, Info, LogOut, ChevronRight, Star, Clock, ShoppingCart, Plus, Minus, X, Volume2, VolumeX, ListMusic, Youtube } from "lucide-react";
import { startSession } from "@/app/actions/cashier";
import { placeFNBOrder, toggleCallStaff } from "@/app/actions/customer";
import { queueSong, manageQueue, queueYouTubeSong, controlVolume, controlAudio, controlPlayback } from "@/app/actions/player";
import { getSongs } from "@/app/actions/songs";
import { searchYouTube } from "@/app/actions/youtube";
import { useBillCalculator } from "@/app/hooks/useBillCalculator";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";

const GRADIENTS = [
    "from-violet-600 via-fuchsia-700 to-orange-500",
    "from-blue-600 via-cyan-500 to-teal-400",
    "from-rose-500 via-red-500 to-orange-500",
    "from-emerald-500 via-green-500 to-teal-500",
    "from-amber-500 via-orange-500 to-rose-500",
    "from-indigo-600 via-purple-600 to-pink-500",
    "from-pink-600 via-rose-500 to-red-500",
    "from-cyan-600 via-blue-600 to-indigo-600"
];

const getCoverGradient = (id: number = 0) => {
    return GRADIENTS[id % GRADIENTS.length];
};

// Mock Song Data (Still mock for now as we don't have Song DB fully populated/searchable yet in this scope)
const SONGS = [
    { id: 1, title: "Bohemian Rhapsody", artist: "Queen", language: "EN" },
    { id: 2, title: "Hotel California", artist: "Eagles", language: "EN" },
    { id: 3, title: "Kangen", artist: "Dewa 19", language: "ID" },
    { id: 4, title: "Separuh Aku", artist: "Noah", language: "ID" },
    { id: 5, title: "Yesterday", artist: "The Beatles", language: "EN" },
];



export default function MobileClient({ roomId, initialRoom, initialSession, menu, initialPricing, roomTypes, activePromos, settings }: {
    roomId: string,
    initialRoom: any,
    initialSession: any,
    menu: any[],
    initialPricing: any[],
    roomTypes: any[],
    activePromos: any[],
    settings: Record<string, string>
}) {
    const [activeTab, setActiveTab] = useState<'remote' | 'search' | 'playlist' | 'food' | 'more'>('remote');
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState<{ id: number, qty: number }[]>([]);
    const [currentTime, setCurrentTime] = useState(Date.now());

    // UI States
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isBillOpen, setIsBillOpen] = useState(false);
    const [staffCalled, setStaffCalled] = useState(initialRoom?.callingStaff || false);

    // Volume & Audio State
    const [isMuted, setIsMuted] = useState(false);
    const [audioChannel, setAudioChannel] = useState<'stereo' | 'left' | 'right'>('stereo');
    const [showToast, setShowToast] = useState<string | null>(null);
    const [queue, setQueue] = useState<any[]>([]);
    const [currentSong, setCurrentSong] = useState<any>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isConnected, setIsConnected] = useState(false); // Connection Status
    const [lyricsEnabled, setLyricsEnabled] = useState(true);

    // Throttling Refs
    const lastEmitRef = useRef<Record<string, number>>({});

    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Socket.IO Realtime Updates
    const socketRef = useRef<any>(null);

    useEffect(() => {
        if (socketRef.current) return;

        const initSocket = async () => {
            // Static import used above
            const socketUrl = `http://${window.location.hostname}`;

            if (socketRef.current) return;

            const socket = io(socketUrl, {
                reconnection: true,
                reconnectionAttempts: 10
            });
            socketRef.current = socket;

            socket.on("connect", () => {
                console.log("[Mobile] Connected to socket");
                setIsConnected(true);
                // Request current queue state from TV
                socket.emit("client-action", { event: "request-queue", data: { roomId } });
            });

            socket.on("disconnect", () => {
                console.log("[Mobile] Disconnected from socket");
                setIsConnected(false);
            });

            socket.on("connect_error", () => {
                setIsConnected(false);
            });

            socket.on("order-update", () => {
                console.log("[Mobile] Order updated, refreshing...");
                startTransition(() => router.refresh());
            });

            socket.on("queue-update", (data: any) => {
                if (data.roomId === roomId) {
                    console.log("[Mobile] Queue Updated:", data.queue);
                    setQueue(data.queue || []);
                    setCurrentSong(data.currentSong || null);
                }
            });

            socket.on("call-staff", (data: any) => {
                if (data.roomId === roomId) {
                    setStaffCalled(data.calling);
                }
            });

            // If cashier starts/ends session, refresh page
            socket.on("session-start", () => router.refresh());
            socket.on("session-end", () => router.refresh());
        };
        initSocket();

        // Update time every minute for bill calculation
        const timer = setInterval(() => setCurrentTime(Date.now()), 60000);

        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
            clearInterval(timer);
        }
    }, [router, roomId]);

    if (!initialSession) {
        return (
            <div className="min-h-screen bg-[#050508] flex items-center justify-center text-white px-4 text-center">
                <div>
                    <h1 className="text-3xl font-bold mb-4">Room {roomId} Inactive</h1>
                    <p className="text-gray-400">There is no active session for this room.</p>
                </div>
            </div>
        );
    }

    const addToCart = (id: number) => {
        const existing = cart.find(c => c.id === id);
        if (existing) {
            setCart(cart.map(c => c.id === id ? { ...c, qty: c.qty + 1 } : c));
        } else {
            setCart([...cart, { id, qty: 1 }]);
        }
    };

    const removeFromCart = (id: number) => {
        const existing = cart.find(c => c.id === id);
        if (existing && existing.qty > 1) {
            setCart(cart.map(c => c.id === id ? { ...c, qty: c.qty - 1 } : c));
        } else {
            setCart(cart.filter(c => c.id !== id));
        }
    };

    const handlePlaceOrder = () => {
        if (cart.length === 0) return;
        startTransition(async () => {
            await placeFNBOrder(initialSession.id, cart.map(c => ({ productId: c.id, qty: c.qty })));
            setCart([]);
            setIsCartOpen(false);
            setShowToast("Order sent to kitchen!");
            setTimeout(() => setShowToast(null), 3000);
            router.refresh();
        });
    }

    const handleQueueSong = async (songId: number) => {
        try {
            await queueSong(roomId, songId);
            setShowToast("Song added to queue!");
            setTimeout(() => setShowToast(null), 3000);
        } catch (e) {
            alert("Failed to queue song");
        }
    }

    const emitThrottled = (key: string, delay: number, event: string, data: any) => {
        const now = Date.now();
        const last = lastEmitRef.current[key] || 0;
        if (now - last < delay) return; // Ignore if too soon

        lastEmitRef.current[key] = now;
        socketRef.current?.emit('client-action', { event, data });
    };

    const handleVolume = (action: 'up' | 'down' | 'mute' | 'unmute') => {
        // Haptic removed as requested/unsupported
        if (action === 'mute') setIsMuted(true);
        if (action === 'unmute') setIsMuted(false);

        // Throttle Volume: Max 1 per 100ms
        emitThrottled('volume', 100, 'control-volume', { roomId, action });
    }

    const handlePlayback = (action: 'play' | 'pause' | 'next' | 'replay') => {
        // Haptic removed
        if (action === 'play') setIsPlaying(true);
        if (action === 'pause') setIsPlaying(false);

        // Throttle Playback: Max 1 per 500ms (prevent double clicks)
        emitThrottled('playback', 500, 'control-playback', { roomId, action });
    }

    const handleAudioChannel = (mode: 'stereo' | 'left' | 'right') => {
        // Haptic removed
        setAudioChannel(mode);

        // Throttle Audio Channel: Max 1 per 500ms
        emitThrottled('audio', 500, 'control-audio', { roomId, mode });
    }

    const handleQueueAction = (action: 'remove' | 'move', index: number, direction?: 'up' | 'down') => {
        // Emit manage-queue action to the server, which is the single source of truth.
        // The server will respond with a 'queue-update' to synchronize this client instantly.
        startTransition(async () => {
            await manageQueue(roomId, action, { index, direction });
        });
    }

    const handleSFX = (sfxType: string) => {
        emitThrottled('sfx', 500, 'control-sfx', { roomId, sfxType });
    };

    const handlePitch = (action: 'up' | 'down' | 'reset') => {
        emitThrottled('pitch', 200, 'control-pitch', { roomId, action });
    };

    const handleLyricsToggle = () => {
        const newState = !lyricsEnabled;
        setLyricsEnabled(newState);
        emitThrottled('lyrics', 500, 'control-lyrics', { roomId, enabled: newState });
    };

    const cartTotal = cart.reduce((sum, item) => {
        const menuItem = menu.find(m => m.id === item.id);
        return sum + (menuItem?.price || 0) * item.qty;
    }, 0);

    const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

    return (
        <div className="min-h-screen bg-[#050508] text-white pb-24">
            {/* Header */}
            <header className="fixed top-0 w-full bg-[#050508]/80 backdrop-blur-md border-b border-white/10 p-4 z-50 text-center flex justify-center items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${isConnected ? "bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]" : "bg-red-500 animate-pulse"}`}></div>
                <div className="inline-block px-3 py-1 rounded-full bg-green-500/20 text-green-500 text-xs font-bold border border-green-500/30">
                    Room {roomId}
                </div>
            </header>

            <main className="pt-20 px-4">
                {/* Remote Tab */}
                {activeTab === 'remote' && (
                    <div className="animate-in fade-in duration-300">
                        {/* Now Playing Card */}
                        <div className="bg-gradient-to-b from-gray-800 to-gray-900 rounded-3xl p-6 shadow-2xl border border-white/5 mb-8 relative overflow-hidden">
                            <div className="absolute inset-0 bg-violet-600/20 blur-3xl rounded-full translate-y-20 scale-150"></div>
                            <div className="relative z-10 flex flex-col items-center text-center">
                                <div className="w-40 h-40 bg-gray-800 rounded-2xl mb-6 shadow-2xl shadow-violet-900/20 border border-white/10 flex flex-col items-center justify-center overflow-hidden relative group">
                                    {currentSong?.thumbnail || currentSong?.coverUrl ? (
                                        <img src={currentSong.thumbnail || currentSong.coverUrl} alt="Cover" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                                    ) : currentSong ? (
                                        <div className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br ${getCoverGradient(currentSong.id)} relative overflow-hidden`}>
                                            {/* Vinyl Grooves Effect */}
                                            <div className="absolute inset-0 rounded-full border-[20px] border-black/10 scale-150"></div>
                                            <div className="absolute inset-0 rounded-full border-[40px] border-black/5 scale-150"></div>
                                            
                                            <div className="w-12 h-12 bg-[#111116] rounded-full flex items-center justify-center shadow-inner relative z-10">
                                                 <span className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">
                                                    {currentSong.artist ? currentSong.artist.substring(0, 1).toUpperCase() : "🎵"}
                                                 </span>
                                            </div>
                                            <div className="absolute bottom-2 text-[8px] font-bold tracking-widest text-white/50 uppercase">Karaoke TV</div>
                                        </div>
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-800/50">
                                            <Music2 size={48} className="text-gray-600 mb-2" />
                                            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">No Track</span>
                                        </div>
                                    )}
                                </div>
                                <h2 className="text-xl font-bold text-white mb-1 line-clamp-1">{currentSong ? currentSong.title : "Karaoke Mode"}</h2>
                                <p className="text-violet-400 font-medium text-sm line-clamp-1">{currentSong ? currentSong.artist : "Select a song..."}</p>
                            </div>
                        </div>

                        {/* Playback Controls */}
                        <div className="flex justify-center items-center gap-6 mb-8">
                            <button onClick={() => handlePlayback('replay')} className="p-3 rounded-full bg-white/5 text-white hover:bg-white/10 active:scale-95 transition-all"><RotateCcw size={22} /></button>
                            <button onClick={() => handlePlayback(isPlaying ? 'pause' : 'play')} className="p-5 rounded-full bg-violet-600 text-white shadow-lg shadow-violet-600/40 hover:scale-105 transition-transform active:scale-95">
                                {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
                            </button>
                            <button onClick={() => handlePlayback('next')} className="p-3 rounded-full bg-white/5 text-white hover:bg-white/10 active:scale-95 transition-all"><SkipForward size={22} fill="currentColor" /></button>
                        </div>

                        {/* Volume Controls */}
                        <div className="bg-[#111116] rounded-2xl p-4 border border-white/5 mb-6">
                            <h3 className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4 text-center">Audio Control</h3>
                            <div className="flex justify-between items-center px-4">
                                <button onClick={() => handleVolume(isMuted ? 'unmute' : 'mute')} className={`p-4 rounded-xl ${isMuted ? 'bg-red-500/20 text-red-500' : 'bg-white/5 text-gray-400'}`}>
                                    {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
                                </button>

                                <div className="flex bg-white/5 rounded-full p-1">
                                    <button onClick={() => handleVolume('down')} className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/10">
                                        <Minus size={20} />
                                    </button>
                                    <div className="w-px h-6 bg-white/10 self-center mx-1"></div>
                                    <button onClick={() => handleVolume('up')} className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/10">
                                        <Plus size={20} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Vocal/Channel Control */}
                        <div className="bg-[#111116] rounded-2xl p-4 border border-white/5 mb-6">
                            <h3 className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4 text-center">Vocal Channel</h3>
                            <div className="flex bg-white/5 rounded-full p-1">
                                <button onClick={() => handleAudioChannel('stereo')} className={`flex-1 py-3 rounded-full text-xs font-bold transition-all ${audioChannel === 'stereo' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>
                                    Original
                                </button>
                                <button onClick={() => handleAudioChannel('left')} className={`flex-1 py-3 rounded-full text-xs font-bold transition-all ${audioChannel === 'left' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>
                                    Karaoke
                                </button>
                                <button onClick={() => handleAudioChannel('right')} className={`flex-1 py-3 rounded-full text-xs font-bold transition-all ${audioChannel === 'right' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}>
                                    Vocal
                                </button>
                            </div>
                        </div>

                        {/* Pitch & Tempo Control */}
                        <div className="bg-[#111116] rounded-2xl p-4 border border-white/5 mb-6">
                            <h3 className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4 text-center">Pitch / Tempo Control</h3>
                            <div className="flex bg-white/5 rounded-full p-1">
                                <button onClick={() => handlePitch('down')} className="flex-1 py-3 rounded-full text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5">
                                    - Down
                                </button>
                                <button onClick={() => handlePitch('reset')} className="flex-1 py-3 rounded-full text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 mx-1">
                                    Normal
                                </button>
                                <button onClick={() => handlePitch('up')} className="flex-1 py-3 rounded-full text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5">
                                    + Up
                                </button>
                            </div>
                        </div>

                        {/* SFX Pad */}
                        <div className="bg-[#111116] rounded-2xl p-4 border border-white/5 mb-6">
                            <h3 className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4 text-center">Sound Effects</h3>
                            <div className="grid grid-cols-4 gap-2">
                                <button onClick={() => handleSFX('applause')} className="py-4 bg-white/5 hover:bg-violet-600/20 active:bg-violet-600/40 rounded-xl flex flex-col items-center justify-center gap-2 border border-white/5 transition-all">
                                    <span className="text-2xl">👏</span>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Clap</span>
                                </button>
                                <button onClick={() => handleSFX('cheer')} className="py-4 bg-white/5 hover:bg-violet-600/20 active:bg-violet-600/40 rounded-xl flex flex-col items-center justify-center gap-2 border border-white/5 transition-all">
                                    <span className="text-2xl">📣</span>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Cheer</span>
                                </button>
                                <button onClick={() => handleSFX('drumroll')} className="py-4 bg-white/5 hover:bg-violet-600/20 active:bg-violet-600/40 rounded-xl flex flex-col items-center justify-center gap-2 border border-white/5 transition-all">
                                    <span className="text-2xl">🥁</span>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Drum</span>
                                </button>
                                <button onClick={() => handleSFX('boo')} className="py-4 bg-white/5 hover:bg-violet-600/20 active:bg-violet-600/40 rounded-xl flex flex-col items-center justify-center gap-2 border border-white/5 transition-all">
                                    <span className="text-2xl">👎</span>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Boo</span>
                                </button>
                            </div>
                        </div>

                        {/* Lyrics Toggle */}
                        <div className="bg-[#111116] rounded-2xl p-4 border border-white/5 mb-6">
                            <h3 className="text-xs text-gray-500 font-bold uppercase tracking-widest mb-4 text-center">Lyrics Display</h3>
                            <button
                                onClick={handleLyricsToggle}
                                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-3 ${lyricsEnabled ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 'bg-white/5 text-gray-400 border border-white/5'}`}
                            >
                                <span className="text-xl">📝</span>
                                {lyricsEnabled ? 'Lirik: ON' : 'Lirik: OFF'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Search Tab */}
                {activeTab === 'search' && (
                    <div className="animate-in fade-in duration-300">
                        <div className="sticky top-20 bg-[#050508] pt-2 pb-4 z-40">
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                                <input
                                    type="text"
                                    placeholder="Search songs or artists..."
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        // Trigger search effect
                                    }}
                                    className="w-full bg-[#1a1a20] border border-white/10 rounded-full pl-12 pr-4 py-3 text-white placeholder:text-gray-500 focus:outline-none focus:border-violet-500"
                                />
                            </div>
                        </div>

                        <SongList query={searchQuery} onQueue={handleQueueSong} roomId={roomId} onToast={(msg: string) => { setShowToast(msg); setTimeout(() => setShowToast(null), 3000); }} />
                    </div>
                )}

                {/* Playlist Tab */}
                {activeTab === 'playlist' && (
                    <div className="animate-in fade-in duration-300">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold">Current Playlist</h2>
                            <span className="bg-white/10 px-3 py-1 rounded-full text-xs font-bold text-violet-400">{queue.length} Songs</span>
                        </div>

                        {queue.length === 0 ? (
                            <div className="text-center py-10 bg-[#111116] rounded-2xl border border-dashed border-white/10">
                                <Music2 size={32} className="mx-auto text-gray-600 mb-2" />
                                <p className="text-sm text-gray-500">Queue is empty</p>
                                <button onClick={() => setActiveTab('search')} className="mt-4 px-4 py-2 bg-white/5 rounded-full text-xs font-bold text-violet-400 hover:bg-white/10">Add Songs</button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {queue.map((song: any, idx: number) => (
                                    <div key={idx} className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                        <div className="flex items-center gap-3 overflow-hidden">
                                            <div className="w-8 h-8 flex flex-none items-center justify-center bg-white/5 rounded-full text-xs font-bold text-gray-500">
                                                {idx + 1}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-bold text-white truncate">{song.title}</div>
                                                <div className="text-sm text-gray-500 truncate">{song.artist}</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 flex-none">
                                            <div className="flex flex-col gap-1">
                                                <button onClick={() => handleQueueAction('move', idx, 'up')} disabled={idx === 0} className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-20"><ChevronRight size={14} className="-rotate-90" /></button>
                                                <button onClick={() => handleQueueAction('move', idx, 'down')} disabled={idx === queue.length - 1} className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-20"><ChevronRight size={14} className="rotate-90" /></button>
                                            </div>
                                            <button onClick={() => handleQueueAction('remove', idx)} className="p-2 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500/20 active:scale-95">
                                                <X size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Food Tab */}
                {activeTab === 'food' && (
                    <div className="animate-in fade-in duration-300">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-bold">Order Food & Drinks</h2>
                            {cartCount > 0 && (
                                <button onClick={() => setIsCartOpen(true)} className="relative p-3 bg-violet-600 rounded-full">
                                    <ShoppingCart size={20} />
                                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-xs flex items-center justify-center font-bold">{cartCount}</span>
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            {menu.map(item => {
                                const inCart = cart.find(c => c.id === item.id);
                                return (
                                    <div key={item.id} className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                        <div>
                                            <div className="font-bold text-white">{item.name}</div>
                                            <div className="text-sm text-gray-500">{item.category}</div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-violet-400 font-bold">Rp {item.price.toLocaleString('id-ID')}</span>
                                            {inCart ? (
                                                <div className="flex items-center gap-2 bg-white/10 rounded-full p-1">
                                                    <button onClick={() => removeFromCart(item.id)} className="w-7 h-7 bg-white/10 rounded-full flex items-center justify-center"><Minus size={14} /></button>
                                                    <span className="w-6 text-center font-bold">{inCart.qty}</span>
                                                    <button onClick={() => addToCart(item.id)} className="w-7 h-7 bg-violet-600 rounded-full flex items-center justify-center"><Plus size={14} /></button>
                                                </div>
                                            ) : (
                                                <button onClick={() => addToCart(item.id)} className="p-2 bg-violet-600 rounded-full text-white hover:bg-violet-700">
                                                    <Plus size={18} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {cartCount > 0 && (
                            <div className="fixed bottom-24 left-4 right-4 z-40">
                                <button onClick={() => setIsCartOpen(true)} className="w-full py-4 bg-violet-600 rounded-xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-violet-600/30">
                                    <ShoppingCart size={20} />
                                    View Cart ({cartCount}) - Rp {cartTotal.toLocaleString('id-ID')}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* More Tab */}
                {activeTab === 'more' && (
                    <div className="animate-in slide-in-from-bottom-5 duration-300 px-4">
                        <div className="bg-[#111116] rounded-3xl p-6 border border-white/5 mb-6">
                            <h2 className="text-2xl font-bold mb-1">Room {roomId}</h2>
                            <p className="text-gray-500 text-sm mb-6 uppercase tracking-widest font-bold">{initialRoom?.type} ROOM</p>

                            <div className="space-y-3">
                                <button
                                    onClick={async () => {
                                        await toggleCallStaff(roomId, !staffCalled);
                                        setStaffCalled(!staffCalled);
                                    }}
                                    className={`w-full py-5 rounded-2xl font-bold transition-all flex items-center justify-center gap-3 active:scale-95 shadow-lg ${staffCalled ? "bg-amber-500 text-black shadow-amber-500/20 animate-pulse" : "bg-red-500/20 text-red-400 border border-red-500/10 shadow-red-500/10"}`}
                                >
                                    <Bell size={20} className={staffCalled ? "animate-bounce" : ""} />
                                    {staffCalled ? "Staff is coming..." : "Call Staff"}
                                </button>

                                <button
                                    onClick={() => setIsBillOpen(true)}
                                    className="w-full py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl font-bold text-white transition-all flex items-center justify-center gap-3 active:scale-95 shadow-lg"
                                >
                                    <Info size={20} className="text-violet-400" />
                                    View Current Bill
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-center opacity-50">
                                <SettingsIcon size={24} className="mb-2" />
                                <span className="text-xs font-bold uppercase">Settings</span>
                            </div>
                            <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-center opacity-50">
                                <Star size={24} className="mb-2" />
                                <span className="text-xs font-bold uppercase">Rate Us</span>
                            </div>
                        </div>

                        <p className="text-gray-600 text-xs text-center mt-12 font-medium">AA Karaoke System v2.0 • {new Date().getFullYear()}</p>
                    </div>
                )}
            </main>

            <BillModal
                isOpen={isBillOpen}
                onClose={() => setIsBillOpen(false)}
                room={initialRoom}
                session={initialSession}
                pricing={initialPricing}
                currentTime={currentTime}
                roomTypes={roomTypes}
                activePromos={activePromos}
                settings={settings}
                products={menu}
            />

            {/* Cart Modal */}
            {isCartOpen && (
                <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-end">
                    <div className="bg-[#111116] w-full rounded-t-3xl max-h-[80vh] overflow-y-auto">
                        <div className="sticky top-0 bg-[#111116] p-4 border-b border-white/10 flex items-center justify-between">
                            <h3 className="text-xl font-bold">Your Order</h3>
                            <button onClick={() => setIsCartOpen(false)} className="p-2"><X size={24} /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            {cart.map(item => {
                                const menuItem = menu.find(m => m.id === item.id);
                                if (!menuItem) return null;
                                return (
                                    <div key={item.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                                        <div>
                                            <div className="font-bold">{menuItem.name}</div>
                                            <div className="text-sm text-gray-500">Rp {menuItem.price.toLocaleString('id-ID')} x {item.qty}</div>
                                        </div>
                                        <div className="text-violet-400 font-bold">Rp {(menuItem.price * item.qty).toLocaleString('id-ID')}</div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="p-4 border-t border-white/10">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-gray-400">Total</span>
                                <span className="text-2xl font-bold">Rp {cartTotal.toLocaleString('id-ID')}</span>
                            </div>
                            <button onClick={handlePlaceOrder} disabled={isPending} className="w-full py-4 bg-green-600 rounded-xl font-bold hover:bg-green-700 disabled:opacity-50">
                                {isPending ? "Sending Order..." : "Place Order"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bottom Nav */}
            <nav className="fixed bottom-0 w-full bg-[#111116] border-t border-white/10 p-2 pb-6 z-50">
                <div className="grid grid-cols-5 gap-1">
                    <NavBtn icon={<Music2 size={24} />} label="Remote" active={activeTab === 'remote'} onClick={() => setActiveTab('remote')} />
                    <NavBtn icon={<Search size={24} />} label="Songs" active={activeTab === 'search'} onClick={() => setActiveTab('search')} />
                    <NavBtn icon={<ListMusic size={24} />} label="Playlist" active={activeTab === 'playlist'} onClick={() => setActiveTab('playlist')} />
                    <NavBtn icon={<Utensils size={24} />} label="Food" active={activeTab === 'food'} onClick={() => setActiveTab('food')} />
                    <NavBtn icon={<SettingsIcon size={24} />} label="More" active={activeTab === 'more'} onClick={() => setActiveTab('more')} />
                </div>
            </nav>

            {/* Notification Toast */}
            {showToast && (
                <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] animate-in slide-in-from-top duration-300">
                    <div className="bg-green-600 text-white px-6 py-3 rounded-full shadow-2xl font-bold flex items-center gap-2">
                        <div className="bg-white/20 p-1 rounded-full"><Plus size={16} /></div>
                        {showToast}
                    </div>
                </div>
            )}
        </div>
    );
}

function NavBtn({ icon, label, active = false, onClick }: { icon: any; label: string; active?: boolean; onClick?: () => void }) {
    return (
        <button onClick={onClick} className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${active ? "text-violet-400 bg-violet-400/10" : "text-gray-500 hover:text-white"}`}>
            {icon}
            <span className="text-[10px] font-medium mt-1">{label}</span>
        </button>
    );
}

function SongList({ query, onQueue, roomId, onToast }: { query: string, onQueue: (id: number) => Promise<void>, roomId: string, onToast?: (msg: string) => void }) {
    const [songs, setSongs] = useState<any[]>([]);
    const [youtubeResults, setYoutubeResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingYouTube, setLoadingYouTube] = useState(false);
    const [addingId, setAddingId] = useState<string | number | null>(null);
    const [showYouTube, setShowYouTube] = useState(false);

    // Video Preview State
    const [previewId, setPreviewId] = useState<number | null>(null);
    const [previewSong, setPreviewSong] = useState<any>(null);

    const openPreview = (song: any) => {
        setPreviewSong(song);
        setPreviewId(song.id || song.videoId);
    };

    const closePreview = () => {
        setPreviewId(null);
        setPreviewSong(null);
    };

    useEffect(() => {
        const fetchSongs = async () => {
            setLoading(true);
            setShowYouTube(false);
            setYoutubeResults([]);
            try {
                // If query is empty, getPopularSongs is called by backend logic inside getSongs
                const results = await getSongs(query);
                setSongs(results);

                // If no local results and there's a query, auto-search YouTube
                if (results.length === 0 && query) {
                    setShowYouTube(true);
                    fetchYouTube();
                }
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        const fetchYouTube = async () => {
            if (!query) return;
            setLoadingYouTube(true);
            try {
                const res = await searchYouTube(query);
                if (res.success) {
                    setYoutubeResults(res.results);
                }
            } catch (err) {
                console.error(err);
            } finally {
                setLoadingYouTube(false);
            }
        };

        // Debounce only if there is a query, otherwise load immediately
        if (!query) {
            fetchSongs();
        } else {
            const timeout = setTimeout(fetchSongs, 300);
            return () => clearTimeout(timeout);
        }
    }, [query]);

    if (loading) return <div className="text-center text-gray-500 mt-4">Loading...</div>;

    const handleAdd = async (id: number) => {
        if (addingId) return;
        
        // Close preview if playing
        closePreview();

        setAddingId(id);
        await onQueue(id);
        setAddingId(null);
    };

    const handleAddYouTube = async (video: any) => {
        if (addingId) return;
        setAddingId(video.videoId);
        try {
            const result = await queueYouTubeSong(roomId, video.videoId, video.title, "YouTube");
            if (result.success) {
                // Show appropriate feedback based on whether song existed or needs downloading
                if (result.isExisting) {
                    onToast?.("Song queued instantly! 🎵");
                } else {
                    onToast?.("Downloading... will auto-play when ready ⏳");
                }
            } else {
                alert(result.error || "Failed to queue YouTube video");
            }
        } catch (e) {
            alert("Failed to queue YouTube video");
        }
        setAddingId(null);
    };

    const handleSearchYouTube = async () => {
        setShowYouTube(true);
        setLoadingYouTube(true);
        try {
            const res = await searchYouTube(query);
            if (res.success) {
                setYoutubeResults(res.results);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingYouTube(false);
        }
    };

    return (
        <div className="space-y-4">
            {!query && <h3 className="text-lg font-bold text-white px-2">Most Popular</h3>}

            {/* Local Songs */}
            <div className="space-y-2">
                {songs.map(song => (
                    <div key={song.id} className="flex items-center justify-between p-3 bg-[#111116] rounded-xl border border-white/5">
                        <div className="flex items-center gap-3 overflow-hidden">
                            {/* Cover Art with Preview Overlay */}
                            <div 
                                className="w-12 h-12 bg-gray-800 rounded-lg flex-none flex flex-col items-center justify-center overflow-hidden relative cursor-pointer group"
                                onClick={() => openPreview(song)}
                            >
                                {song.coverUrl ? (
                                    <img src={song.coverUrl} alt={song.title} className="w-full h-full object-cover" />
                                ) : (
                                    <div className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br ${getCoverGradient(song.id)} relative overflow-hidden`}>
                                        <div className="absolute inset-0 rounded-full border-[6px] border-black/10 scale-150"></div>
                                        <div className="absolute inset-0 rounded-full border-[12px] border-black/5 scale-150"></div>
                                        <div className="w-4 h-4 bg-[#111116] rounded-full flex items-center justify-center shadow-inner relative z-10">
                                             <span className="text-[8px] font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">
                                                {song.artist ? song.artist.substring(0, 1).toUpperCase() : "🎵"}
                                             </span>
                                        </div>
                                    </div>
                                )}
                                
                                {/* Preview Overlay */}
                                <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-all">
                                    <div className="w-6 h-6 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center shadow-lg">
                                        <Play size={12} className="text-white ml-0.5" fill="white" />
                                    </div>
                                </div>
                            </div>
                            <div className="min-w-0">
                                <div className="font-bold text-white truncate text-sm">{song.title}</div>
                                <div className="text-xs text-gray-500 truncate">{song.artist}</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 flex-none">
                            <button
                                onClick={() => handleAdd(song.id)}
                                disabled={addingId === song.id}
                                className={`w-8 h-8 flex items-center justify-center rounded-full text-white transition-transform ${addingId === song.id ? "bg-gray-600 cursor-not-allowed" : "bg-violet-600 hover:bg-violet-700 active:scale-95"}`}
                            >
                                {addingId === song.id ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus size={16} />}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* YouTube Search Button - Show when local songs found but user wants more */}
            {songs.length > 0 && query && !showYouTube && (
                <button
                    onClick={handleSearchYouTube}
                    className="w-full py-3 bg-red-600/20 hover:bg-red-600/30 border border-red-600/30 rounded-xl text-red-400 font-bold flex items-center justify-center gap-2 transition-all"
                >
                    <Youtube size={18} />
                    Also search YouTube for "{query}"
                </button>
            )}

            {/* YouTube Results */}
            {showYouTube && (
                <div className="space-y-4">
                    <div className="flex items-center gap-2 px-2">
                        <Youtube size={18} className="text-red-500" />
                        <h3 className="text-lg font-bold text-white">YouTube Karaoke</h3>
                    </div>

                    {loadingYouTube ? (
                        <div className="text-center text-gray-500 py-4">
                            <div className="w-6 h-6 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin mx-auto mb-2" />
                            Searching YouTube...
                        </div>
                    ) : youtubeResults.length > 0 ? (
                        <div className="space-y-2">
                            {youtubeResults.map(video => (
                                <div key={video.videoId} className="flex items-center justify-between p-3 bg-[#1a0a0a] rounded-xl border border-red-900/30">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        {/* YouTube Thumbnail */}
                                        <div className="w-16 h-12 bg-gray-800 rounded-lg flex-none flex items-center justify-center overflow-hidden relative">
                                            <img
                                                src={video.thumbnail}
                                                alt={video.title}
                                                className="w-full h-full object-cover"
                                                onError={(e) => { (e.target as HTMLImageElement).src = `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg` }}
                                            />
                                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                                <Play size={16} className="text-white" fill="white" />
                                            </div>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="font-bold text-white truncate text-sm">{video.title}</div>
                                            <div className="text-xs text-red-400 truncate flex items-center gap-1">
                                                <Youtube size={10} />
                                                YouTube
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 flex-none">
                                        <button
                                            onClick={() => handleAddYouTube(video)}
                                            disabled={addingId === video.videoId}
                                            className={`w-8 h-8 flex items-center justify-center rounded-full text-white transition-transform ${addingId === video.videoId ? "bg-gray-600 cursor-not-allowed" : "bg-red-600 hover:bg-red-700 active:scale-95"}`}
                                        >
                                            {addingId === video.videoId ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus size={16} />}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center text-gray-500 py-4">No YouTube results found</div>
                    )}
                </div>
            )}
            
            {/* Video Preview Modal */}
            {previewId && previewSong && (
                <div className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex flex-col">
                    <div className="p-4 flex justify-between items-center bg-gradient-to-b from-black/80 to-transparent">
                        <div className="text-white font-bold truncate pr-4">Preview: {previewSong.title}</div>
                        <button onClick={closePreview} className="p-2 bg-white/10 rounded-full hover:bg-white/20"><X size={20} /></button>
                    </div>
                    
                    <div className="flex-1 flex items-center justify-center p-4">
                        <video 
                            src={`/api/stream/${previewSong.id}`} 
                            autoPlay 
                            controls 
                            className="w-full max-h-[70vh] rounded-2xl shadow-2xl bg-black border border-white/10"
                            controlsList="nodownload"
                        />
                    </div>
                    
                    <div className="p-6 pb-12 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col items-center gap-4">
                        <div className="text-center">
                            <h3 className="font-bold text-lg">{previewSong.title}</h3>
                            <p className="text-violet-400 text-sm">{previewSong.artist}</p>
                        </div>
                        <button 
                            onClick={() => handleAdd(previewSong.id)}
                            disabled={addingId === previewSong.id}
                            className="w-full py-4 bg-violet-600 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-violet-600/30 active:scale-95 transition-all"
                        >
                            {addingId === previewSong.id ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <><Plus size={20} /> Tambahkan ke Antrean TV</>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* Empty state - no local songs and no query */}
            {songs.length === 0 && !loading && !query && (
                <div className="text-center text-gray-500 mt-10">No songs available</div>
            )}

            {/* Empty state - no local songs, searching YouTube */}
            {songs.length === 0 && !loading && query && !showYouTube && (
                <div className="text-center py-8 bg-[#111116] rounded-2xl border border-white/10">
                    <Music2 size={40} className="mx-auto text-gray-600 mb-3" />
                    <p className="text-gray-400 mb-1">No local songs found for "{query}"</p>
                    <p className="text-gray-600 text-sm mb-4">Searching YouTube...</p>
                </div>
            )}
        </div>
    );
}


function BillModal({ isOpen, onClose, room, session, pricing, currentTime, roomTypes, activePromos, settings, products }: any) {
    if (!isOpen) return null;

    // 1. Shared Hook for Consistent Financials
    const { calculateRoomBill, calculateTotals, taxRate, serviceRate } = useBillCalculator(
        settings,
        pricing,
        roomTypes,
        activePromos
    );

    // 2. Local Logic for UI METADATA ONLY (Package Names, Hours breakdown)
    const calculateRoomBillDetails = () => {
        if (!room || !session) return { hours: 0, total: 0, rate: 0, isPackage: false, promoName: null };

        // Check if room type is Time-Based
        const rType = roomTypes?.find((rt: any) => rt.name === room.type);
        if (rType && !rType.isTimeBased) {
            return { hours: 0, total: 0, rate: 0, isPackage: false, promoName: null };
        }

        if (!session.startTime) return { hours: 0, total: 0, rate: 0, isPackage: false, promoName: null };

        const start = new Date(session.startTime).getTime();
        const now = currentTime;
        const totalHours = (now - start) / (1000 * 60 * 60);

        // Bill based on greater of Booked Duration or Actual Time Used
        const billedHours = Math.ceil(Math.max(session.duration || 1, totalHours));

        // Find applicable hourly rate from pricing table
        const sessionStartDate = new Date(session.startTime);
        const startHour = sessionStartDate.getHours();
        const startMinute = sessionStartDate.getMinutes();
        const startTimeStr = `${startHour.toString().padStart(2, '0')}:${startMinute.toString().padStart(2, '0')}`;

        const applicableRate = pricing?.find((p: any) => {
            if (p.roomType !== room.type) return false;
            if (p.startTime === p.endTime) return true;
            if (p.startTime < p.endTime) {
                return startTimeStr >= p.startTime && startTimeStr <= p.endTime;
            } else {
                return startTimeStr >= p.startTime || startTimeStr <= p.endTime;
            }
        });

        const hourlyRate = applicableRate ? applicableRate.price : room.pricePerHour;

        // CHECK FOR PACKAGE PROMO
        if (session.promoName) {
            const targetName = session.promoName.trim().toLowerCase();
            const promo = activePromos?.find((p: any) => p.name.trim().toLowerCase() === targetName);

            if (promo && promo.type === 'PACKAGE') {
                const pkgDuration = promo.packageDuration || 1;
                const pkgPrice = promo.value || 0;

                if (billedHours <= pkgDuration) {
                    return {
                        hours: pkgDuration,
                        total: pkgPrice,
                        rate: pkgPrice,
                        isPackage: true,
                        promoName: promo.name,
                        debug: { startTimeStr, applicableRate }
                    };
                } else {
                    // Base Package Price + Extra Hours at Normal Rate
                    const extraHours = billedHours - pkgDuration;
                    return {
                        hours: billedHours,
                        total: pkgPrice + (extraHours * hourlyRate),
                        rate: hourlyRate,
                        isPackage: true,
                        promoName: promo.name,
                        extraHours,
                        pkgPrice,
                        debug: { startTimeStr, applicableRate }
                    };
                }
            }
        }

        return {
            hours: billedHours,
            rate: hourlyRate,
            total: billedHours * hourlyRate,
            isPackage: false,
            promoName: null,
            debug: { startTimeStr, applicableRate }
        };
    };

    const roomBillData = calculateRoomBillDetails();

    // 3. USE HOOK FOR FINANCIAL SOURCES OF TRUTH
    const roomBillRaw = calculateRoomBill(room, session, currentTime);

    const activeOrders = session?.orders?.filter((o: any) => o.status !== 'CANCELLED') || [];

    const totals = calculateTotals(
        roomBillRaw,
        activeOrders,
        0, // No manual discount logic in mobile view yet
        products || [], // Product list for tax/service flags
        room?.type,
        session?.pemanduAssignments,
        session?.startTime ? new Date(session.startTime).getTime() : undefined,
        currentTime
    );

    const roomBill = totals.roomBill;
    const orderBill = totals.orderBill;
    const estTax = totals.tax;
    const estService = totals.service;
    const grandTotal = totals.grandTotal;
    const subtotal = totals.subtotal;

    return (
        <div className="fixed inset-0 z-[60] text-left flex items-end justify-center sm:items-center p-0 sm:p-6 pb-0 sm:pb-20">
            <div className="absolute inset-0 bg-black/95 backdrop-blur-xl" onClick={onClose}></div>
            <div className="relative z-10 w-full max-w-md bg-[#1a1a20] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] animate-in slide-in-from-bottom duration-300">
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-[#111116]">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Clock size={20} className="text-violet-400" /> Current Bill
                    </h2>
                    <button onClick={onClose} className="p-2 bg-white/5 rounded-full text-gray-400 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Room Charge */}
                    <div className="bg-white/5 rounded-2xl p-5 border border-white/5">
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex flex-col">
                                <span className="text-sm text-gray-500 font-bold uppercase tracking-widest">Room Charge</span>
                                <span className="text-xs text-gray-600 font-bold uppercase tracking-widest">({room.type})</span>
                            </div>
                            <span className="bg-violet-600/20 text-violet-400 px-2 py-1 rounded text-xs font-bold">{room.name}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                            {roomBillData.isPackage ? (
                                <div className="text-base text-gray-400">
                                    📦 {roomBillData.promoName}
                                    {roomBillData.extraHours && (
                                        <span className="text-xs block text-amber-400">
                                            + {roomBillData.extraHours} extra hrs @ Rp {roomBillData.rate?.toLocaleString()}
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <div className="text-base text-gray-400">
                                    {roomBillData.hours} hrs x Rp {roomBillData.rate?.toLocaleString()}
                                </div>
                            )}
                            <div className="flex justify-between items-end">
                                <div></div>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-base text-gray-500 font-bold">Rp</span>
                                    <span className="text-2xl font-bold text-white font-mono">{roomBill.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {/* PL Charges Section */}
                    {session?.pemanduAssignments && session.pemanduAssignments.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <Mic size={14} /> Pemandu Lagu
                            </h3>
                            <div className="space-y-3">
                                {session.pemanduAssignments.map((a: any, idx: number) => {
                                    const product = a.pemandu?.category?.relatedProduct;
                                    if (!product) return null;
                                    
                                    const price = product.price || 0;
                                    const billingType = a.pemandu?.category?.billingType || 'PER_HOUR';
                                    
                                    // Duration for this specific assignment
                                    const finishT = a.finishedAt ? new Date(a.finishedAt).getTime() : currentTime;
                                    const startT = new Date(session.startTime).getTime();
                                    const assignmentHours = Math.ceil(Math.max(1, (finishT - startT) / (1000 * 60 * 60)));
                                    const billedQty = billingType === 'PER_SESSION' ? 1 : assignmentHours;
                                    
                                    return (
                                        <div key={`pl-${idx}`} className={`flex justify-between items-center p-4 rounded-2xl border ${a.isFree ? 'bg-green-600/10 border-green-500/20' : 'bg-white/5 border-white/5'}`}>
                                            <div className="text-gray-300">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-white font-bold">{a.pemandu.namaAlias}</span>
                                                    {a.isFree && <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded font-black uppercase">Package</span>}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {billedQty}{billingType === 'PER_SESSION' ? ' session' : ' hrs'} @ Rp {price.toLocaleString()}
                                                </div>
                                            </div>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-xs text-gray-500">Rp</span>
                                                <span className="text-white font-mono text-sm">{(a.isFree ? 0 : (billedQty * price)).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Orders Section */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Utensils size={14} /> F&B Orders
                        </h3>
                        {activeOrders.length === 0 ? (
                            <div className="text-center py-6 bg-white/5 rounded-2xl border border-dashed border-white/10">
                                <p className="text-sm text-gray-600 italic">No orders yet</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {activeOrders.map((order: any) => (
                                    <div key={order.id} className="space-y-2 bg-white/5 rounded-2xl p-4 border border-white/5">
                                        <div className="text-xs text-gray-500 uppercase font-bold mb-2 flex justify-between">
                                            <span>Order #{order.id.slice(-4)}</span>
                                            <span className="text-green-500">{order.status}</span>
                                        </div>
                                        {order.items.map((item: any) => (
                                            <div key={item.id} className="flex justify-between items-center text-base">
                                                <div className="text-gray-300">
                                                    <span className="text-white font-bold">{item.qty}x</span> {item.product.name}
                                                </div>
                                                <div className="flex items-baseline gap-1">
                                                    <span className="text-xs text-gray-500">Rp</span>
                                                    <span className="text-white font-mono text-sm">{(item.qty * item.price).toLocaleString()}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Tax & Service Breakdown */}
                    <div className="bg-white/5 rounded-2xl p-4 border border-white/5 space-y-2">
                        <div className="flex justify-between text-sm text-gray-400">
                            <span>Subtotal</span>
                            <span>Rp {subtotal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-400">
                            <span>Service ({(serviceRate * 100).toFixed(0)}%)</span>
                            <span>Rp {Math.round(estService).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-400">
                            <span>Tax ({(taxRate * 100).toFixed(0)}%)</span>
                            <span>Rp {Math.round(estTax).toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                <div className="p-8 bg-[#111116] border-t border-white/20">
                    <div className="flex flex-col gap-1 mb-2">
                        <span className="text-base text-gray-500 font-bold uppercase tracking-wider">Total Estimation</span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-xl text-violet-500 font-bold">Rp</span>
                            <span className="text-4xl font-bold text-violet-400 font-mono tracking-tight">{Math.round(grandTotal).toLocaleString()}</span>
                        </div>
                    </div>
                    <div className="flex justify-between items-center mt-4 border-t border-white/10 pt-4">
                        <p className="text-xs text-gray-600 italic">Includes tax & service</p>
                        <span className="text-xs text-gray-500 font-bold">Updated {new Date(currentTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

