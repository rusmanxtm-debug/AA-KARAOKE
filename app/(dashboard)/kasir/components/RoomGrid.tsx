import { Grid, Map as MapIcon, User, Bell, Search, Plus, Minus, Move, Edit, Save, Trash, DoorOpen, ALargeSmall, Layers } from "lucide-react";
import { useTransition, useState, useRef, useEffect } from "react";
import { toggleCallStaff } from "@/app/actions/customer";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { createMapObject, updateMapObject, deleteMapObject, updateRoomLayout } from "@/app/actions/map";

interface RoomGridProps {
    rooms: any[];
    floors: any[];
    activeFloorId: number | null;
    setActiveFloorId: (id: number) => void;
    selectedRoomId: string | null;
    setSelectedRoomId: (id: string) => void;
    viewMode: 'GRID' | 'MAP';
    setViewMode: (mode: 'GRID' | 'MAP') => void;
    pricing: any[];
    currentTime: number;
    onDirectOrder: () => void;
    mapObjects?: any[];
}

export default function RoomGrid({
    rooms,
    floors,
    activeFloorId,
    setActiveFloorId,
    selectedRoomId,
    setSelectedRoomId,
    viewMode,
    setViewMode,
    pricing,
    currentTime,
    onDirectOrder,
    mapObjects = []
}: RoomGridProps) {
    const [isPending, startTransition] = useTransition();

    // Map State
    const [scale, setScale] = useState(1);
    const [isEditMode, setIsEditMode] = useState(false);
    const [localRooms, setLocalRooms] = useState(rooms);
    const [localMapObjects, setLocalMapObjects] = useState(mapObjects);
    const constraintsRef = useRef(null);

    useEffect(() => {
        setLocalRooms(rooms);
    }, [rooms]);

    useEffect(() => {
        setLocalMapObjects(mapObjects);
    }, [mapObjects]);

    // Helper: Get Current Hourly Rate
    const getCurrentHourlyRate = (roomType: string, defaultPrice: number) => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeString = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;

        // Find applicable pricing
        const applicablePricing = pricing.find((p: any) =>
            p.roomType === roomType &&
            currentTimeString >= p.startTime &&
            currentTimeString <= p.endTime
        );

        return applicablePricing ? applicablePricing.price : defaultPrice;
    };

    // Helper: Calculate time left for a session
    const getTimeLeft = (session: any) => {
        if (!session?.startTime) return null;
        const startTime = new Date(session.startTime).getTime();
        const durationMs = (session.duration || 1) * 60 * 60 * 1000;
        const endTime = startTime + durationMs;
        const timeLeftMs = endTime - currentTime;
        return timeLeftMs;
    };

    // Helper: Format time left as readable string
    const formatTimeLeft = (timeLeftMs: number) => {
        const absMs = Math.abs(timeLeftMs);
        const totalMinutes = Math.floor(absMs / (1000 * 60));
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        const isOvertime = timeLeftMs <= 0;
        let text = '';
        if (hours > 0) {
            text = `${hours}j ${minutes}m`;
        } else {
            text = `${minutes}m`;
        }
        return { text, isOvertime, totalMinutes };
    };

    // --- Edit Actions ---
    const handleDragEndRoom = (room: any, info: any) => {
        if (!isEditMode) return;
        const newX = Math.round(room.x + info.offset.x);
        const newY = Math.round(room.y + info.offset.y);

        // Optimistic update
        const updated = localRooms.map(r => r.id === room.id ? { ...r, x: newX, y: newY } : r);
        setLocalRooms(updated);

        // Server action
        startTransition(async () => {
            await updateRoomLayout(room.id, { x: newX, y: newY });
        });
    };

    const handleDragEndObject = (obj: any, info: any) => {
        if (!isEditMode) return;
        const newX = Math.round(obj.x + info.offset.x);
        const newY = Math.round(obj.y + info.offset.y);

        const updated = localMapObjects.map(o => o.id === obj.id ? { ...o, x: newX, y: newY } : o);
        setLocalMapObjects(updated);

        startTransition(async () => {
            await updateMapObject(obj.id, { x: newX, y: newY });
        });
    };

    const handleAddObject = (type: string) => {
        if (!activeFloorId) return;
        const defaultSize = type === 'WALL' ? { w: 100, h: 20 } :
            type === 'DOOR' ? { w: 60, h: 10 } :
                { w: 50, h: 50 };

        startTransition(async () => {
            const res = await createMapObject({
                floorId: activeFloorId,
                type,
                x: 100,
                y: 100,
                width: defaultSize.w,
                height: defaultSize.h,
                rotation: 0
            });
            if (res.success && res.data) {
                setLocalMapObjects([...localMapObjects, res.data]);
            }
        });
    };

    const handleDeleteObject = (id: string) => {
        if (!confirm("Delete this object?")) return;
        const updated = localMapObjects.filter(o => o.id !== id);
        setLocalMapObjects(updated);
        startTransition(async () => {
            await deleteMapObject(id);
        });
    }

    return (
        <div className="flex-1 p-6 overflow-y-auto flex flex-col h-full">
            <header className="flex flex-col xl:flex-row items-start xl:items-center justify-between mb-4 gap-4 shrink-0">
                <div className="shrink-0">
                    <h2 className="text-xl lg:text-3xl font-bold text-white">Room Dashboard</h2>
                    <p className="text-sm text-gray-400">Overview of all rooms status</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:gap-3 w-full xl:w-auto">
                    {/* Edit Mode Toggle */}
                    {viewMode === 'MAP' && (
                        <button
                            onClick={() => setIsEditMode(!isEditMode)}
                            className={`p-2.5 rounded-full border transition-all ${isEditMode ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500' : 'bg-[#1a1a20] border-white/10 text-gray-400 hover:text-white'}`}
                        >
                            {isEditMode ? <Save size={18} /> : <Edit size={18} />}
                        </button>
                    )}

                    <div className="relative grow md:grow-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                        <input
                            type="text"
                            placeholder="Search..."
                            className="bg-[#1a1a20] border border-white/10 rounded-full pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500 w-full md:w-48 lg:w-64 transition-all"
                        />
                    </div>

                    <button 
                        onClick={() => {
                            const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
                            audio.play().then(() => alert("Sound OK! Alerts are now active.")).catch(e => alert("Click again to enable sound alerts."));
                        }}
                        className="p-2.5 rounded-full border bg-[#1a1a20] border-white/10 text-gray-400 hover:text-violet-400 hover:border-violet-500 transition-all shadow-lg"
                        title="Test Sound & Enable Alerts"
                    >
                        <Bell size={18} />
                    </button>

                    <button onClick={onDirectOrder} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-full font-bold transition-all shadow-lg shadow-violet-600/20 flex items-center gap-2 text-sm whitespace-nowrap grow md:grow-0 justify-center">
                        <Plus size={16} /> <span className="hidden sm:inline">Direct Order</span> <span className="inline sm:hidden">Order</span>
                    </button>
                </div>
            </header>

            {/* View Toggles & Floor Filter */}
            <div className="flex items-center justify-between mb-4 gap-4 shrink-0">
                <div className="flex bg-[#1a1a20] rounded-lg p-1 border border-white/10">
                    <button
                        onClick={() => setViewMode('GRID')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${viewMode === 'GRID' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Grid size={16} /> Grid
                    </button>
                    <button
                        onClick={() => setViewMode('MAP')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${viewMode === 'MAP' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <MapIcon size={16} /> Visual Map
                    </button>
                </div>

                <div className="flex items-center gap-2 bg-[#1a1a20] rounded-lg p-1 border border-white/10 overflow-x-auto max-w-xl scrollbar-hide">
                    {floors.map(floor => (
                        <button
                            key={floor.id}
                            onClick={() => setActiveFloorId(floor.id)}
                            className={`px-4 py-2 rounded-md text-sm font-bold whitespace-nowrap transition-all ${activeFloorId === floor.id ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'}`}
                        >
                            {floor.name}
                        </button>
                    ))}
                </div>

                {/* Zoom Controls (Map Only) */}
                {viewMode === 'MAP' && (
                    <div className="flex bg-[#1a1a20] rounded-lg p-1 border border-white/10">
                        <button onClick={() => setScale(Math.max(0.5, scale - 0.1))} className="p-2 text-gray-400 hover:text-white"><Minus size={16} /></button>
                        <span className="px-2 py-2 text-xs font-mono text-gray-500 min-w-[3rem] text-center">{Math.round(scale * 100)}%</span>
                        <button onClick={() => setScale(Math.min(2, scale + 0.1))} className="p-2 text-gray-400 hover:text-white"><Plus size={16} /></button>
                    </div>
                )}
            </div>

            {/* Editing Toolbar */}
            {viewMode === 'MAP' && isEditMode && (
                <div className="mb-4 p-2 bg-[#1a1a20] border border-yellow-500/30 rounded-lg flex items-center gap-4 animate-in fade-in slide-in-from-top-2">
                    <div className="text-xs font-bold text-yellow-500 uppercase px-2 border-r border-white/10">Editor Tools</div>
                    <button onClick={() => handleAddObject('WALL')} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded flex items-center gap-2 text-xs font-bold"><Layers size={14} /> Add Wall</button>
                    <button onClick={() => handleAddObject('DOOR')} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded flex items-center gap-2 text-xs font-bold"><DoorOpen size={14} /> Add Door</button>
                    <button onClick={() => handleAddObject('DECOR')} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded flex items-center gap-2 text-xs font-bold"><MapIcon size={14} /> Add Decor</button>
                    <div className="text-xs text-gray-500 ml-auto">Drag items to move. </div>
                </div>
            )}

            <div className="flex-1 min-h-0 relative bg-[#15151a] rounded-3xl border border-white/10 overflow-hidden shadow-inner">
                {viewMode === 'MAP' ? (
                    <div className="w-full h-full relative overflow-hidden" ref={constraintsRef}>
                        <motion.div
                            className="w-full h-full origin-top-left"
                            style={{ scale }}
                            drag={!isEditMode} // Drag map to pan when NOT in edit mode
                            dragConstraints={constraintsRef}
                            dragMomentum={false}
                        >
                            {/* Grid Background */}
                            <div className="absolute inset-0 z-0 pointer-events-none opacity-20" style={{
                                width: '2000px', height: '2000px',
                                backgroundImage: `linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)`,
                                backgroundSize: '40px 40px'
                            }} />

                            {/* Render Map Objects (Decors, Walls) */}
                            {localMapObjects.filter(o => o.floorId === activeFloorId).map(obj => (
                                <motion.div
                                    key={obj.id}
                                    drag={isEditMode}
                                    dragMomentum={false}
                                    onDragEnd={(e, info) => handleDragEndObject(obj, info)}
                                    // initial={{ x: obj.x, y: obj.y }} // Can cause flicker if used with style x/y
                                    style={{
                                        position: 'absolute',
                                        left: obj.x,
                                        top: obj.y,
                                        width: obj.width,
                                        height: obj.height,
                                        rotate: obj.rotation || 0,
                                        backgroundColor: obj.type === 'WALL' ? '#666' : obj.type === 'DOOR' ? '#4a3f35' : '#444',
                                        borderRadius: obj.type === 'WALL' ? '2px' : '4px',
                                        zIndex: 1
                                    }}
                                    className={`flex items-center justify-center ${isEditMode ? 'cursor-move ring-1 ring-yellow-500/50' : ''}`}
                                >
                                    {obj.type === 'DOOR' && <div className="w-full h-full border-2 border-white/20"></div>}
                                    {isEditMode && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeleteObject(obj.id); }}
                                            className="absolute -top-3 -right-3 p-1 bg-red-600 rounded-full text-white scale-75 hover:scale-100"
                                        >
                                            <Trash size={12} />
                                        </button>
                                    )}
                                </motion.div>
                            ))}

                            {/* Render Rooms */}
                            {localRooms.filter(r => r.floorId === activeFloorId).map(room => {
                                const activeSession = room.sessions && room.sessions.length > 0 ? room.sessions[0] : null;
                                let statusColor = room.status === "OCCUPIED" ? "bg-red-500/20 border-red-500 text-red-500" :
                                    room.status === "AVAILABLE" ? "bg-green-500/20 border-green-500 text-green-500" :
                                        "bg-yellow-500/20 border-yellow-500 text-yellow-500";

                                // Map View: Time Alert Logic
                                let mapAlertClass = "";
                                if (room.status === "OCCUPIED" && activeSession) {
                                    const timeLeftMs = getTimeLeft(activeSession);
                                    if (timeLeftMs !== null) {
                                        if (timeLeftMs <= 0) {
                                            mapAlertClass = "animate-pulse shadow-[0_0_20px_rgba(220,38,38,0.7)]";
                                            statusColor = "bg-red-600/30 border-red-600 text-red-400";
                                        } else if (timeLeftMs <= 10 * 60 * 1000) {
                                            mapAlertClass = "animate-pulse shadow-[0_0_20px_rgba(234,179,8,0.6)]";
                                            statusColor = "bg-yellow-500/20 border-yellow-500 text-yellow-400";
                                        }
                                    }
                                }

                                const width = room.width || 100;
                                const height = room.height || 100;

                                return (
                                    <motion.div
                                        key={room.id}
                                        drag={isEditMode}
                                        dragMomentum={false}
                                        onDragEnd={(e, info) => handleDragEndRoom(room, info)}
                                        onClick={() => !isEditMode && setSelectedRoomId(room.id)}
                                        style={{
                                            position: 'absolute',
                                            left: room.x || 0,
                                            top: room.y || 0,
                                            width: width,
                                            height: height,
                                            borderRadius: room.shape === 'ROUND' ? '50%' : '12px',
                                            rotate: room.rotation || 0,
                                            zIndex: 10
                                        }}
                                        className={`border-2 transition-all shadow-lg flex flex-col items-center justify-center 
                                            ${selectedRoomId === room.id ? 'ring-4 ring-white/20 z-20 scale-105' : ''} 
                                            ${statusColor} ${mapAlertClass}
                                            ${isEditMode ? 'cursor-move ring-2 ring-yellow-500 border-yellow-500 border-dashed' : 'cursor-pointer hover:scale-105'}`}
                                    >
                                        {room.callingStaff && (
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    startTransition(() => toggleCallStaff(room.id, false));
                                                }}
                                                className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-700 text-white p-1.5 rounded-full animate-bounce shadow-md z-20 cursor-pointer transition-colors"
                                                title="Dismiss Call"
                                            >
                                                <Bell size={14} fill="currentColor" />
                                            </button>
                                        )}
                                        
                                        <span className="font-bold text-xs truncate max-w-full px-1">{room.name}</span>
                                        
                                        <div className="flex items-center gap-1 mt-0.5">
                                            {room.status === 'OCCUPIED' && <User size={10} className="opacity-70" />}
                                            {activeSession?.pemanduAssignments?.length > 0 && (
                                                <div className="flex -space-x-1">
                                                    {activeSession.pemanduAssignments.map((a: any) => (
                                                        <div key={a.id} className="w-2.5 h-2.5 rounded-full bg-violet-500 border border-white/20 shadow-sm" title={a.pemandu.namaAlias}></div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {room.status === 'OCCUPIED' && activeSession && (() => {
                                            const timeLeftMs = getTimeLeft(activeSession);
                                            if (timeLeftMs === null) return null;
                                            const { text, isOvertime } = formatTimeLeft(timeLeftMs);
                                            return (
                                                <div className={`text-[9px] font-bold px-1 rounded-sm mt-0.5 bg-black/40 ${isOvertime ? 'text-red-400 animate-pulse' : 'text-gray-200'}`}>
                                                    {text}
                                                </div>
                                            );
                                        })()}
                                    </motion.div>
                                );
                            })}
                        </motion.div>
                    </div>
                ) : (
                    <div className="p-6 overflow-y-auto h-full">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {rooms
                                .filter(r => activeFloorId ? r.floorId === activeFloorId : true) // Filter if floor selected
                                .map((room) => {
                                    const hasActiveSession = room.sessions && room.sessions.length > 0;
                                    const activeSession = hasActiveSession ? room.sessions[0] : null;
                                    let statusColor = room.status === "OCCUPIED" ? "text-red-500 border-red-500/20" :
                                        room.status === "AVAILABLE" ? "text-green-500 border-green-500/20" :
                                            "text-yellow-500 border-yellow-500/20";

                                    // Time Alert Logic (Grid View)
                                    let cardAlertClass = "";
                                    if (room.status === "OCCUPIED" && activeSession) {
                                        const startTime = new Date(activeSession.startTime).getTime();
                                        const durationMs = (activeSession.duration || 1) * 60 * 60 * 1000;
                                        const endTime = startTime + durationMs;
                                        const timeLeft = endTime - currentTime;

                                        if (timeLeft <= 0) {
                                            // Overdue
                                            cardAlertClass = "animate-pulse border-red-600 shadow-[0_0_30px_-5px_rgba(220,38,38,0.6)] bg-red-900/10";
                                            statusColor = "text-red-500 border-red-600";
                                        } else if (timeLeft <= 10 * 60 * 1000) {
                                            // Warning (< 10m)
                                            cardAlertClass = "animate-pulse border-yellow-500 shadow-[0_0_30px_-5px_rgba(234,179,8,0.5)] bg-yellow-900/10";
                                            statusColor = "text-yellow-500 border-yellow-500";
                                        }
                                    }

                                    return (
                                        <div
                                            key={room.id}
                                            onClick={() => setSelectedRoomId(room.id)}
                                            className={`relative p-6 rounded-2xl border cursor-pointer transition-all hover:scale-[1.02] ${selectedRoomId === room.id
                                                ? "border-violet-500 bg-violet-500/10 shadow-[0_0_20px_-5px_rgba(139,92,246,0.2)]"
                                                : `border-white/10 bg-[#1a1a20] hover:border-white/20`} ${cardAlertClass}`}
                                        >
                                            <div className="flex justify-between items-start mb-4">
                                                <span className={`text-2xl font-bold ${selectedRoomId === room.id ? "text-violet-400" : "text-white"}`}>
                                                    {room.name}
                                                </span>
                                                <span className="text-xs font-bold px-2 py-1 rounded bg-white/5">{room.type}</span>
                                            </div>

                                            <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 ${statusColor} relative`}>
                                                <div className="text-sm font-bold uppercase tracking-wide">{room.status}</div>
                                                {room.callingStaff && (
                                                    <div className="absolute -top-2 -right-2 bg-red-600 text-white p-2 rounded-full animate-bounce shadow-lg shadow-red-600/50">
                                                        <Bell size={20} fill="currentColor" />
                                                    </div>
                                                )}
                                            </div>
                                            {room.callingStaff && (
                                                <div className="absolute top-2 right-2 z-20">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            startTransition(() => toggleCallStaff(room.id, false));
                                                        }}
                                                        className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1 rounded-full animate-pulse font-bold shadow-lg"
                                                    >
                                                        DISMISS CALL
                                                    </button>
                                                </div>
                                            )}

                                            <div className="text-center">
                                                {hasActiveSession ? (
                                                    <>
                                                        <div className="text-sm text-gray-400 mb-1">{room.sessions[0].guestName || "Guest"}</div>
                                                        {(() => {
                                                            const timeLeftMs = getTimeLeft(activeSession);
                                                            if (timeLeftMs === null) return <div className="text-xl font-mono font-bold text-white mb-1 animate-pulse">ACTIVE</div>;
                                                            const { text, isOvertime } = formatTimeLeft(timeLeftMs);
                                                            return (
                                                                <div className={`text-lg font-mono font-bold mb-1 ${
                                                                    isOvertime
                                                                        ? 'text-red-400 animate-pulse'
                                                                        : timeLeftMs <= 10 * 60 * 1000
                                                                            ? 'text-yellow-400 animate-pulse'
                                                                            : 'text-emerald-400'
                                                                }`}>
                                                                    {isOvertime ? `OT +${text}` : `Sisa ${text}`}
                                                                </div>
                                                            );
                                                        })()}
                                                    </>
                                                ) : (
                                                    <div className="text-xl font-mono font-bold text-gray-600 mb-1">--:--:--</div>
                                                )}
                                                <div className="text-xs text-gray-500 uppercase">Rp {getCurrentHourlyRate(room.type, room.pricePerHour).toLocaleString('id-ID')}/hr</div>
                                                {room.sessions?.[0]?.pemanduAssignments?.length > 0 && (
                                                    <div className="mt-3 flex flex-wrap justify-center gap-1">
                                                        {room.sessions[0].pemanduAssignments.map((a: any) => (
                                                            <span key={a.id} className="text-[10px] bg-violet-600/20 text-violet-400 px-2 py-0.5 rounded-lg border border-violet-500/30 font-black uppercase">
                                                                {a.pemandu.namaAlias}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
