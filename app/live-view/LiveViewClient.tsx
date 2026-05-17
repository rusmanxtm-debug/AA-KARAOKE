"use client";

import { useState, useEffect, useTransition } from "react";
import { 
    LayoutDashboard, 
    Map as MapIcon, 
    User, 
    Clock, 
    Coffee, 
    Utensils, 
    Mic2, 
    Bell, 
    X, 
    Layers, 
    Maximize, 
    Minimize,
    Plus,
    Minus,
    RefreshCw,
    TrendingUp
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

interface LiveViewProps {
    initialRooms: any[];
    initialPricing: any[];
    initialFloors: any[];
    initialMapObjects: any[];
}

export default function LiveViewClient({
    initialRooms,
    initialPricing,
    initialFloors,
    initialMapObjects
}: LiveViewProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [currentTime, setCurrentTime] = useState(Date.now());
    const [activeFloorId, setActiveFloorId] = useState<number | null>(initialFloors[0]?.id || null);
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const [scale, setScale] = useState(1);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [mounted, setMounted] = useState(false);

    // Auto-refresh logic (every 30 seconds)
    useEffect(() => {
        setMounted(true);
        const refreshInterval = setInterval(() => {
            startTransition(() => {
                router.refresh();
            });
        }, 30000);

        const timeInterval = setInterval(() => {
            setCurrentTime(Date.now());
        }, 1000);

        return () => {
            clearInterval(refreshInterval);
            clearInterval(timeInterval);
        };
    }, [router]);

    const selectedRoom = initialRooms.find(r => r.id === selectedRoomId);
    const activeSession = selectedRoom?.sessions?.[0];

    // Helper: Time Calculation
    const getTimeLeft = (session: any) => {
        if (!session?.startTime) return null;
        const startTime = new Date(session.startTime).getTime();
        const durationMs = (session.duration || 1) * 60 * 60 * 1000;
        const endTime = startTime + durationMs;
        return endTime - currentTime;
    };

    const formatTime = (ms: number) => {
        const absMs = Math.abs(ms);
        const totalMinutes = Math.floor(absMs / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        const seconds = Math.floor((absMs % 60000) / 1000);
        
        return {
            text: `${hours > 0 ? hours + 'j ' : ''}${minutes}m ${seconds}s`,
            isOvertime: ms <= 0
        };
    };

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullScreen(true);
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
                setIsFullScreen(false);
            }
        }
    };

    return (
        <div className="flex h-screen bg-[#050508] text-white overflow-hidden font-sans">
            {/* Sidebar - Floor Switcher & Stats */}
            <aside className="w-20 md:w-64 border-r border-white/5 flex flex-col bg-[#0a0a0f] z-30">
                <div className="p-6 border-b border-white/5">
                    <h1 className="text-xl font-black bg-gradient-to-r from-violet-500 to-fuchsia-500 bg-clip-text text-transparent hidden md:block">
                        LIVE MONITOR
                    </h1>
                    <div className="md:hidden flex justify-center">
                        <RefreshCw className={`text-violet-500 ${isPending ? 'animate-spin' : ''}`} />
                    </div>
                </div>

                <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] px-2 hidden md:block">FLOORS</label>
                        {initialFloors.map(floor => (
                            <button
                                key={floor.id}
                                onClick={() => setActiveFloorId(floor.id)}
                                className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all ${activeFloorId === floor.id ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/20' : 'text-gray-500 hover:bg-white/5 hover:text-white'}`}
                            >
                                <Layers size={20} />
                                <span className="font-bold hidden md:block">{floor.name}</span>
                            </button>
                        ))}
                    </div>

                    <div className="pt-6 space-y-4 hidden md:block">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] px-2">QUICK STATS</label>
                        <div className="grid grid-cols-1 gap-2">
                            <StatCard label="Occupied" value={initialRooms.filter(r => r.status === 'OCCUPIED').length} color="text-rose-500" />
                            <StatCard label="Available" value={initialRooms.filter(r => r.status === 'AVAILABLE').length} color="text-emerald-500" />
                            <StatCard label="Waitlist" value={0} color="text-amber-500" />
                        </div>
                    </div>

                    <div className="pt-4 space-y-4 hidden md:block">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] px-2">SYSTEM INFO</label>
                        <div className="space-y-2 px-2">
                            <div className="flex flex-col bg-white/5 rounded-2xl p-4 border border-white/5">
                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Active Floor</span>
                                <span className="text-sm font-bold text-violet-400">{initialFloors.find(f => f.id === activeFloorId)?.name || 'None'}</span>
                            </div>
                            <div className="flex flex-col bg-white/5 rounded-2xl p-4 border border-white/5">
                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Server Time</span>
                                <span className="text-lg font-mono font-bold text-white" suppressHydrationWarning>
                                    {mounted ? new Date(currentTime).toLocaleTimeString('id-ID', { hour12: false }) : '--:--:--'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-4 border-t border-white/5 space-y-2">
                    <button 
                        onClick={toggleFullScreen}
                        className="w-full flex items-center gap-3 p-3 text-gray-500 hover:text-white hover:bg-white/5 rounded-2xl transition-all"
                    >
                        {isFullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
                        <span className="font-bold hidden md:block">Full Screen</span>
                    </button>
                    <div className="text-[10px] text-gray-600 text-center hidden md:block">
                        Auto-refresh active (30s)
                    </div>
                </div>
            </aside>

            {/* Main Map Area */}
            <main className="flex-1 relative overflow-hidden bg-[#050508]">
                {/* Zoom Controls Overlay */}
                <div className="absolute top-6 right-6 z-20">
                    <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-1 flex shadow-2xl">
                        <button onClick={() => setScale(Math.max(0.5, scale - 0.1))} className="p-2 text-gray-400 hover:text-white transition-colors"><Minus size={18} /></button>
                        <div className="px-3 flex items-center justify-center min-w-[4rem] text-sm font-mono font-bold text-white">
                            {Math.round(scale * 100)}%
                        </div>
                        <button onClick={() => setScale(Math.min(2, scale + 0.1))} className="p-2 text-gray-400 hover:text-white transition-colors"><Plus size={18} /></button>
                    </div>
                </div>

                {/* Map Content */}
                <div className="w-full h-full relative overflow-hidden cursor-grab active:cursor-grabbing">
                    <motion.div 
                        className="w-full h-full origin-center"
                        style={{ scale }}
                        drag
                        dragMomentum={false}
                    >
                        {/* Grid Pattern */}
                        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
                            backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`,
                            backgroundSize: '40px 40px',
                            width: '3000px',
                            height: '3000px'
                        }} />

                        {/* Map Objects (Walls, etc) */}
                        {initialMapObjects.filter(o => o.floorId === activeFloorId).map(obj => (
                            <div 
                                key={obj.id}
                                style={{
                                    position: 'absolute',
                                    left: obj.x,
                                    top: obj.y,
                                    width: obj.width,
                                    height: obj.height,
                                    rotate: `${obj.rotation || 0}deg`,
                                    backgroundColor: obj.type === 'WALL' ? '#1a1a20' : obj.type === 'DOOR' ? '#2d2621' : '#15151a',
                                    borderRadius: obj.type === 'WALL' ? '2px' : '4px',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    zIndex: 1
                                }}
                            />
                        ))}

                        {/* Rooms */}
                        {initialRooms.filter(r => r.floorId === activeFloorId).map(room => {
                            const isOccupied = room.status === 'OCCUPIED';
                            const activeSession = room.sessions?.[0];
                            const timeLeftMs = activeSession ? getTimeLeft(activeSession) : null;
                            const { text, isOvertime } = timeLeftMs !== null ? formatTime(timeLeftMs) : { text: '', isOvertime: false };
                            
                            let accentColor = "cyan";
                            let bgClass = "bg-[#111116] border-cyan-500/20 text-cyan-400";
                            let glowClass = "shadow-[0_0_20px_rgba(6,182,212,0.1)]";

                            if (isOccupied) {
                                if (isOvertime) {
                                    accentColor = "rose";
                                    bgClass = "bg-rose-500/20 border-rose-500 text-rose-500";
                                    glowClass = "shadow-[0_0_30px_rgba(244,63,94,0.3)] animate-pulse";
                                } else if (timeLeftMs && timeLeftMs < 15 * 60000) {
                                    accentColor = "amber";
                                    bgClass = "bg-amber-500/20 border-amber-500 text-amber-500";
                                    glowClass = "shadow-[0_0_25px_rgba(245,158,11,0.2)] animate-pulse";
                                } else {
                                    accentColor = "violet";
                                    bgClass = "bg-violet-600/30 border-violet-500 text-violet-400";
                                    glowClass = "shadow-[0_0_20px_rgba(139,92,246,0.2)]";
                                }
                            }

                            return (
                                <motion.div
                                    key={room.id}
                                    onClick={() => setSelectedRoomId(room.id)}
                                    layoutId={`room-${room.id}`}
                                    className={`absolute flex flex-col items-center justify-center border-2 rounded-2xl cursor-pointer transition-all duration-300 z-10 ${bgClass} ${glowClass} ${selectedRoomId === room.id ? 'ring-4 ring-white/20 scale-110 z-20' : 'hover:scale-105'}`}
                                    style={{
                                        left: room.x || 0,
                                        top: room.y || 0,
                                        width: room.width || 100,
                                        height: room.height || 100,
                                        borderRadius: room.shape === 'ROUND' ? '9999px' : '16px',
                                        rotate: `${room.rotation || 0}deg`
                                    }}
                                >
                                    {room.callingStaff && (
                                        <div className="absolute -top-3 -right-3 bg-rose-600 text-white p-2 rounded-full animate-bounce shadow-xl z-30">
                                            <Bell size={14} fill="currentColor" />
                                        </div>
                                    )}

                                    <span className="font-black text-xs md:text-sm tracking-tight uppercase px-2 text-center leading-tight">{room.name}</span>
                                    
                                            {isOccupied && mounted && (
                                                <div className="flex flex-col items-center mt-1">
                                                    <div className="flex items-center gap-1 opacity-80 scale-75">
                                                        <User size={10} />
                                                        <span className="text-[10px] font-bold truncate max-w-[60px]">{activeSession.guestName}</span>
                                                    </div>
                                                    <span className={`text-[10px] font-mono font-black mt-0.5 ${isOvertime ? 'text-rose-400' : 'text-white/80'}`}>
                                                        {isOvertime ? `OT +${text}` : text}
                                                    </span>
                                                </div>
                                            )}
                                    {!isOccupied && (
                                        <span className="text-[8px] font-black opacity-40 mt-1 tracking-widest">READY</span>
                                    )}
                                </motion.div>
                            );
                        })}
                    </motion.div>
                </div>

                {/* Sidebar Detail Overlay */}
                <AnimatePresence>
                    {selectedRoomId && (
                        <motion.div
                            initial={{ x: 400 }}
                            animate={{ x: 0 }}
                            exit={{ x: 400 }}
                            className="absolute top-0 right-0 h-full w-full md:w-[400px] bg-[#0a0a0f]/95 backdrop-blur-2xl border-l border-white/10 z-50 shadow-[-20px_0_50px_rgba(0,0,0,0.5)] flex flex-col"
                        >
                            <div className="p-8 border-b border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shadow-2xl ${selectedRoom?.status === 'OCCUPIED' ? 'bg-violet-600' : 'bg-emerald-600'}`}>
                                        {selectedRoom?.name}
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-bold text-white">{selectedRoom?.name}</h2>
                                        <p className="text-sm text-gray-500 font-medium uppercase tracking-widest">{selectedRoom?.type} &bull; Capacity {selectedRoom?.capacity}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setSelectedRoomId(null)}
                                    className="p-3 bg-white/5 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-all"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-8 space-y-8">
                                {selectedRoom?.status === 'OCCUPIED' ? (
                                    <>
                                        {/* Session Info */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-white/5 rounded-3xl p-5 border border-white/5">
                                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-2 mb-2">
                                                    <User size={12} className="text-violet-500" /> Guest Name
                                                </span>
                                                <span className="text-lg font-bold text-white truncate block">{activeSession.guestName || 'Anonymous'}</span>
                                            </div>
                                            <div className="bg-white/5 rounded-3xl p-5 border border-white/5">
                                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-2 mb-2">
                                                    <Clock size={12} className="text-violet-500" /> Time Remaining
                                                </span>
                                                <span className={`text-lg font-mono font-bold block ${formatTime(getTimeLeft(activeSession) || 0).isOvertime ? 'text-rose-500' : 'text-emerald-400'}`}>
                                                    {formatTime(getTimeLeft(activeSession) || 0).text}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Order List */}
                                        <div className="space-y-4">
                                            <h3 className="text-sm font-black text-gray-500 uppercase tracking-[0.2em] flex items-center gap-2">
                                                <Utensils size={16} /> Order Summary
                                            </h3>
                                            <div className="space-y-2">
                                                {activeSession.orders?.length > 0 ? (
                                                    activeSession.orders.flatMap((o: any) => o.items).map((item: any, idx: number) => (
                                                        <div key={idx} className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center justify-between group hover:bg-white/10 transition-all">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-8 h-8 rounded-lg bg-black/40 flex items-center justify-center font-bold text-violet-400">
                                                                    {item.qty}
                                                                </div>
                                                                <span className="font-bold text-gray-200">{item.product.name}</span>
                                                            </div>
                                                            <span className="text-xs font-mono text-gray-500">Rp {(item.price * item.qty).toLocaleString()}</span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="py-12 text-center text-gray-600 border border-dashed border-white/10 rounded-3xl">
                                                        No items ordered yet
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Pemandu Lagu (PL) */}
                                        <div className="space-y-4">
                                            <h3 className="text-sm font-black text-gray-500 uppercase tracking-[0.2em] flex items-center gap-2">
                                                <Mic2 size={16} /> Active PL Assignments
                                            </h3>
                                            <div className="grid grid-cols-2 gap-3">
                                                {activeSession.pemanduAssignments?.map((a: any) => (
                                                    <div key={a.id} className="bg-violet-600/10 border border-violet-500/20 rounded-2xl p-3 flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-violet-600 flex items-center justify-center text-white font-bold uppercase">
                                                            {a.pemandu.namaAlias[0]}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-white truncate text-xs">{a.pemandu.namaAlias}</div>
                                                            <div className="text-[10px] text-violet-400 font-bold">{a.pemandu.category?.name}</div>
                                                        </div>
                                                    </div>
                                                ))}
                                                {(!activeSession.pemanduAssignments || activeSession.pemanduAssignments.length === 0) && (
                                                    <div className="col-span-2 py-8 text-center text-gray-600 border border-dashed border-white/10 rounded-3xl text-sm italic">
                                                        No PL assigned
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40">
                                        <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center">
                                            <LayoutDashboard size={48} />
                                        </div>
                                        <div>
                                            <p className="text-xl font-bold text-white">Room Available</p>
                                            <p className="text-sm">This room is currently empty and ready for check-in.</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Footer Stat */}
                            <div className="p-8 border-t border-white/5 bg-black/20">
                                <div className="flex items-center justify-between mb-4">
                                    <span className="text-gray-500 font-bold text-xs uppercase tracking-widest">Estimated Bill</span>
                                    <span className="text-2xl font-black text-white">
                                        Rp {activeSession?.orders?.reduce((sum: number, o: any) => sum + o.total, 0).toLocaleString() || 0}
                                    </span>
                                </div>
                                <div className="text-[10px] text-amber-500 font-bold bg-amber-500/10 px-3 py-2 rounded-lg border border-amber-500/20 text-center uppercase tracking-widest">
                                    Monitoring Mode - View Only
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>
        </div>
    );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
    return (
        <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center justify-between hover:bg-white/10 transition-all group">
            <div className="flex flex-col">
                <span className="text-[10px] font-black text-gray-600 uppercase tracking-widest group-hover:text-gray-400">{label}</span>
                <span className={`text-xl font-black ${color}`}>{value}</span>
            </div>
            <div className="opacity-10 group-hover:opacity-20 transition-all">
                <TrendingUp size={24} />
            </div>
        </div>
    );
}
