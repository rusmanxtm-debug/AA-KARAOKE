"use client";

import { Plus, Edit, Trash2, Search, Clock, Palette, Save, ArrowLeft, LayoutGrid, List, Move, Building2 } from "lucide-react";
import { useState, useTransition, useRef, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import { createRoom, updateRoom, deleteRoom, upsertRoomTypePricing, deleteRoomTypePricing, createRoomType, updateRoomType, deleteRoomType, saveRoomLayout } from "@/app/actions/rooms";
import { useRouter } from "next/navigation";

type PricingEntry = {
    id: number;
    roomType: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    price: number;
    branchId?: number | null;
    branch?: { id: number; name: string } | null;
};

type RoomTypeEntry = {
    id: number;
    name: string;
    color: string;
    isTimeBased: boolean;
    relatedProductId?: number;
    useRelay?: boolean;
    relayType?: string | null;
};

export default function RoomsPage({
    initialRooms,
    initialPricing,
    initialRoomTypes,
    settings,
    initialFloors = [],
    initialServiceProducts = [],
    branches = []
}: {
    initialRooms: any[];
    initialPricing: PricingEntry[];
    initialRoomTypes: RoomTypeEntry[];
    settings?: Record<string, string>;
    initialFloors?: any[];
    initialServiceProducts?: any[];
    branches?: any[];
}) {
    // ...
    // Inside handleRoomTypeSubmit

    const [viewMode, setViewMode] = useState<"list" | "visual">("list");
    const [selectedFloorId, setSelectedFloorId] = useState<number | null>(initialFloors.length > 0 ? initialFloors[0].id : null);

    // For Visual Editor
    const [localRooms, setLocalRooms] = useState<any[]>(initialRooms);
    const [isDragging, setIsDragging] = useState(false);
    const [draggedRoomId, setDraggedRoomId] = useState<string | null>(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const containerRef = useRef<HTMLDivElement>(null);

    // Sync props to local state if server data changes (and not dragging)
    useEffect(() => {
        if (!isDragging) {
            setLocalRooms(initialRooms);
        }
    }, [initialRooms]);

    const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
    const [editingRoom, setEditingRoom] = useState<any>(null);
    const [deletingRoom, setDeletingRoom] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Pricing state
    const [isAddPricingOpen, setIsAddPricingOpen] = useState(false);
    const [editingPricing, setEditingPricing] = useState<PricingEntry | null>(null);
    const [deletingPricing, setDeletingPricing] = useState<PricingEntry | null>(null);

    // Room Type state
    const [isAddRoomTypeOpen, setIsAddRoomTypeOpen] = useState(false);
    const [editingRoomType, setEditingRoomType] = useState<RoomTypeEntry | null>(null);
    const [deletingRoomType, setDeletingRoomType] = useState<RoomTypeEntry | null>(null);
    const [selectedRoomType, setSelectedRoomType] = useState<string>("");
    const [useRelayInType, setUseRelayInType] = useState<boolean>(false);

    const filteredRooms = localRooms.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()));

    // Filter for visual map
    const floorRooms = localRooms.filter(r => r.floorId === selectedFloorId);

    // Group pricing by roomType
    const pricingByType: Record<string, PricingEntry[]> = {};
    initialPricing.forEach(p => {
        if (!pricingByType[p.roomType]) pricingByType[p.roomType] = [];
        pricingByType[p.roomType].push(p);
    });

    const handleRoomSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = Object.fromEntries(formData.entries());

        startTransition(async () => {
            try {
                if (editingRoom) {
                    await updateRoom(editingRoom.id, data);
                } else {
                    await createRoom(data);
                }
                setIsAddRoomOpen(false);
                setEditingRoom(null);
                router.refresh();
            } catch (error: any) {
                console.error("Room action failed:", error);
                alert(error.message || "Failed to save room. Please try again.");
            }
        });
    };

    const handleDelete = async () => {
        if (!deletingRoom) return;
        startTransition(async () => {
            await deleteRoom(deletingRoom.id);
            setDeletingRoom(null);
            router.refresh();
        });
    };

    // Visual Editor Handlers
    const handleDragStart = (e: React.MouseEvent, room: any) => {
        if (viewMode !== 'visual') return;
        e.preventDefault();
        setIsDragging(true);
        setDraggedRoomId(room.id);

        // Calculate offset (mouse position relative to element)
        // We need this to prevent snapping top-left to mouse
        // Since we don't have event relative to element easily without ref, 
        // we assume standard behavior or just center. 
        // Let's keep it simple: existing x/y vs mouse clientX/Y
        // Actually, we can just use the difference between mouse and room x,y
        // But since we are using absolute positioning within a container:

        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            setDragOffset({
                x: mouseX - (room.x || 0),
                y: mouseY - (room.y || 0)
            });
        }
    };

    const handleDragMove = (e: React.MouseEvent) => {
        if (!isDragging || !draggedRoomId || !containerRef.current) return;

        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Snap to grid (optional, let's say 10px)
        let newX = mouseX - dragOffset.x;
        let newY = mouseY - dragOffset.y;

        // Boundaries
        newX = Math.max(0, newX);
        newY = Math.max(0, newY);
        // We could limit max width/height too

        const snappedX = Math.round(newX / 10) * 10;
        const snappedY = Math.round(newY / 10) * 10;

        setLocalRooms(prev => prev.map(r => {
            if (r.id === draggedRoomId) {
                return { ...r, x: snappedX, y: snappedY };
            }
            return r;
        }));
    };

    const handleDragEnd = () => {
        setIsDragging(false);
        setDraggedRoomId(null);
    };

    const handleSaveLayout = () => {
        const updates = floorRooms.map(r => ({
            id: r.id,
            x: r.x || 0,
            y: r.y || 0,
            width: r.width || 100,
            height: r.height || 100
        }));

        startTransition(async () => {
            await saveRoomLayout(updates);
            router.refresh();
        });
    };

    const handlePricingSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = {
            id: editingPricing?.id,
            roomType: formData.get("roomType") as string,
            shiftName: formData.get("shiftName") as string,
            startTime: formData.get("startTime") as string,
            endTime: formData.get("endTime") as string,
            price: Number(formData.get("price")),
            branchId: formData.get("branchId") ? Number(formData.get("branchId")) : null
        };

        startTransition(async () => {
            await upsertRoomTypePricing(data);
            setIsAddPricingOpen(false);
            setEditingPricing(null);
            router.refresh();
        });
    };

    const handleDeletePricing = async () => {
        if (!deletingPricing) return;
        startTransition(async () => {
            await deleteRoomTypePricing(deletingPricing.id);
            setDeletingPricing(null);
            router.refresh();
        });
    };

    // Room Type handlers
    const handleRoomTypeSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = {
            name: formData.get("name") as string,
            color: formData.get("color") as string,
            isTimeBased: formData.get("isTimeBased") === "on",
            relatedProductId: formData.get("relatedProductId") ? Number(formData.get("relatedProductId")) : undefined,
            useRelay: formData.get("useRelay") === "on",
            relayType: formData.get("relayType") as string
        };

        startTransition(async () => {
            if (editingRoomType) {
                await updateRoomType(editingRoomType.id, data);
            } else {
                await createRoomType(data);
            }
            setIsAddRoomTypeOpen(false);
            setEditingRoomType(null);
            router.refresh();
        });
    };

    const handleDeleteRoomType = async () => {
        if (!deletingRoomType) return;
        startTransition(async () => {
            await deleteRoomType(deletingRoomType.id);
            setDeletingRoomType(null);
            router.refresh();
        });
    };

    // Dynamic room types from database
    const roomTypeNames = initialRoomTypes.map(rt => rt.name);
    const typeColors: Record<string, string> = {};
    initialRoomTypes.forEach(rt => {
        typeColors[rt.name] = `bg-[${rt.color}]/20 text-[${rt.color}] border-[${rt.color}]/30`;
    });

    // Quick helper for color extraction (since dynamic classes might not purge correctly if not safelisted)
    // We'll use inline styles for the map items to be safe
    const getTypeColor = (typeName: string) => {
        const type = initialRoomTypes.find(t => t.name === typeName);
        return type ? type.color : '#6b7280'; // gray-500 default
    };

    return (
        <div className="max-w-6xl mx-auto space-y-12 pb-20" onMouseUp={handleDragEnd} onMouseMove={handleDragMove}>
            {/* Room Type Management Section */}
            <section>
                <header className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-3xl font-bold text-white">Room & Table Types</h2>
                        <p className="text-gray-400">Define types (e.g. VIP, Table) and their billing logic</p>
                    </div>
                    <button
                        onClick={() => { setEditingRoomType(null); setUseRelayInType(false); setIsAddRoomTypeOpen(true); }}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                    >
                        <Plus size={18} /> Add Type
                    </button>
                </header>





                <div className="flex flex-wrap gap-3">
                    {initialRoomTypes.map((rt) => (
                        <div
                            key={rt.id}
                            className="bg-[#1a1a20] rounded-xl border border-white/10 p-4 flex items-center gap-4 group"
                        >
                            <div
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: rt.color }}
                            />
                            <div>
                                <div className="font-bold text-white">{rt.name}</div>
                                <div className="text-[10px] text-gray-500">{rt.isTimeBased ? "Billing: Time-Based" : "Billing: Non-Room/Table"}</div>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => { setEditingRoomType(rt); setUseRelayInType(!!rt.useRelay); setIsAddRoomTypeOpen(true); }}
                                    className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                >
                                    <Edit size={14} />
                                </button>
                                <button
                                    onClick={() => setDeletingRoomType(rt)}
                                    className="p-1.5 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                    {initialRoomTypes.length === 0 && (
                        <p className="text-gray-500">No room types configured. Add a room type to get started.</p>
                    )}
                </div>
            </section>

            {/* Room Management Section */}
            <section>
                <header className="flex items-center justify-between mb-8">
                    <div>
                        <h2 className="text-3xl font-bold text-white">Room Management</h2>
                        <p className="text-gray-400">Manage karaoke rooms and tables</p>
                    </div>
                    <div className="flex bg-[#1a1a20] p-1 rounded-lg border border-white/10">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-bold transition-colors ${viewMode === 'list' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                        >
                            <List size={16} /> List View
                        </button>
                        <button
                            onClick={() => setViewMode('visual')}
                            className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-bold transition-colors ${viewMode === 'visual' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                        >
                            <LayoutGrid size={16} /> Visual Layout
                        </button>
                    </div>
                </header>

                {/* Filter / Actions Bar */}
                <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 flex flex-wrap gap-4 items-center">
                    {/* Floor Selector */}
                    <div className="flex items-center gap-3 border-r border-white/10 pr-4 mr-0 md:mr-2">
                        <span className="text-gray-400 text-sm font-bold">Floor:</span>
                        <select
                            value={selectedFloorId || ""}
                            onChange={(e) => setSelectedFloorId(Number(e.target.value) || null)}
                            className="bg-[#111116] border border-white/10 text-white text-sm rounded-lg p-2.5 focus:border-violet-500 outline-none"
                        >
                            {initialFloors.length > 0 ? (
                                initialFloors.map(f => (
                                    <option key={f.id} value={f.id}>{f.name} (Level {f.level})</option>
                                ))
                            ) : (
                                <option value="">No Floors</option>
                            )}
                        </select>
                    </div>

                    {viewMode === 'list' && (
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                            <input
                                type="text"
                                placeholder="Search rooms..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 text-white rounded-lg focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
                            />
                        </div>
                    )}

                    {viewMode === 'visual' && (
                        <div className="flex-1 flex gap-2">
                            <button
                                onClick={handleSaveLayout}
                                disabled={isPending}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/20 ml-auto"
                            >
                                <Save size={18} /> {isPending ? "Saving..." : "Save Layout"}
                            </button>
                        </div>
                    )}

                    <button
                        onClick={() => { setEditingRoom(null); setSelectedRoomType(initialRoomTypes.length > 0 ? initialRoomTypes[0].name : ""); setIsAddRoomOpen(true); }}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                    >
                        <Plus size={18} /> Add Room
                    </button>
                </div>

                {/* VIEW MODE: LIST */}
                {viewMode === 'list' && (
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                        <table className="w-full text-left">
                            <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                                <tr>
                                    <th className="px-6 py-4">Room ID</th>
                                    <th className="px-6 py-4">Room Name</th>
                                    <th className="px-6 py-4">Type</th>
                                    <th className="px-6 py-4">Floor</th>
                                    <th className="px-6 py-4">Capacity</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredRooms.map((room) => (
                                    <tr key={room.id} className="hover:bg-white/5 transition-colors group">
                                        <td className="px-6 py-4 text-gray-400 font-mono">{room.id}</td>
                                        <td className="px-6 py-4 font-bold text-white">{room.name}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${typeColors[room.type] || typeColors.STANDARD}`}>{room.type}</span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-400">
                                            {room.floor ? room.floor.name : <span className="text-gray-600 italic">No Floor</span>}
                                        </td>
                                        <td className="px-6 py-4 text-gray-400">{room.capacity} pax</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${room.status === 'AVAILABLE' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'}`}>
                                                {room.status === 'AVAILABLE' ? 'Active' : room.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => { setEditingRoom(room); setSelectedRoomType(room.type); setIsAddRoomOpen(true); }}
                                                    className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => setDeletingRoom(room)}
                                                    className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredRooms.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-8 text-center text-gray-500">No rooms found</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* VIEW MODE: VISUAL MAP */}
                {viewMode === 'visual' && (
                    <div className="rounded-xl border border-white/10 bg-[#1a1a20] p-6 overflow-hidden">
                        {!selectedFloorId ? (
                            <div className="text-center py-20 text-gray-500">
                                <LayoutGrid size={48} className="mx-auto mb-4 opacity-20" />
                                <p>Please select a floor to view layout</p>
                            </div>
                        ) : (
                            <div className="relative w-full h-[600px] bg-[#0f0f13] rounded-lg border border-dashed border-white/20 select-none overflow-hidden" ref={containerRef}>
                                {/* Grid Background */}
                                <div className="absolute inset-0 pointer-events-none opacity-20"
                                    style={{
                                        backgroundImage: 'radial-gradient(circle, #4b5563 1px, transparent 1px)',
                                        backgroundSize: '20px 20px'
                                    }}
                                />

                                {floorRooms.length === 0 && (
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <p className="text-gray-600">No rooms assigned to this floor</p>
                                    </div>
                                )}

                                {floorRooms.map(room => {
                                    const color = getTypeColor(room.type);
                                    const isSelected = draggedRoomId === room.id;

                                    return (
                                        <div
                                            key={room.id}
                                            onMouseDown={(e) => handleDragStart(e, room)}
                                            style={{
                                                position: 'absolute',
                                                left: (room.x || 0),
                                                top: (room.y || 0),
                                                width: (room.width || 100),
                                                height: (room.height || 100),
                                                backgroundColor: color,
                                                cursor: isDragging ? 'grabbing' : 'grab',
                                                zIndex: isSelected ? 10 : 1,
                                                boxShadow: isSelected ? '0 0 0 2px white' : '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                                                borderRadius: '0.75rem', // Default to rounded rect
                                                // We can implement shape property later (circle vs rect)
                                            }}
                                            className="group flex flex-col items-center justify-center p-2 text-white transition-shadow"
                                        >
                                            <div className="font-bold text-center text-sm truncate w-full shadow-sm drop-shadow-md">
                                                {room.name}
                                            </div>
                                            <div className="text-[10px] opacity-80 flex items-center gap-1">
                                                {room.capacity}p
                                            </div>

                                            {/* Context actions on hover (only if not dragging) */}
                                            {!isDragging && (
                                                <div className="absolute -top-3 -right-3 hidden group-hover:flex gap-1">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setEditingRoom(room); setSelectedRoomType(room.type); setIsAddRoomOpen(true); }}
                                                        className="bg-gray-800 p-1.5 rounded-full border border-gray-600 hover:bg-gray-700"
                                                    >
                                                        <Edit size={12} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <p className="mt-4 text-xs text-gray-500 flex items-center gap-2">
                            <Move size={14} /> Drag rooms to position them. Layout auto-snaps to grid (10px). Don't forget to **Save Layout**.
                        </p>
                    </div>
                )}
            </section>

            {/* Room Type Pricing Section */}
            <section>
                <header className="flex items-center justify-between mb-8">
                    <div>
                        <h2 className="text-3xl font-bold text-white">
                            Room Type Pricing
                        </h2>
                        <p className="text-gray-400">Set prices per room type and time shift</p>
                    </div>
                    <button
                        onClick={() => { setEditingPricing(null); setIsAddPricingOpen(true); }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/20"
                    >
                        <Plus size={18} /> Add Pricing
                    </button>
                </header>

                {/* Pricing Table */}
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-4">Room Type</th>
                                <th className="px-6 py-4">Shift Name</th>
                                <th className="px-6 py-4">Time Range</th>
                                <th className="px-6 py-4">Price/Hour</th>
                                <th className="px-6 py-4">Branch</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {initialPricing.map((pricing) => (
                                <tr key={pricing.id} className="hover:bg-white/5 transition-colors">
                                    <td className="px-6 py-4">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${typeColors[pricing.roomType] || typeColors.STANDARD}`}>
                                            {pricing.roomType}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 font-bold text-white">{pricing.shiftName}</td>
                                    <td className="px-6 py-4 text-gray-400 flex items-center gap-2">
                                        <Clock size={14} className="text-gray-500" />
                                        {pricing.startTime} - {pricing.endTime}
                                    </td>
                                    <td className="px-6 py-4 font-mono text-emerald-400 font-bold">
                                        Rp {pricing.price.toLocaleString('id-ID')}
                                    </td>
                                    <td className="px-6 py-4">
                                        {pricing.branch ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                <Building2 size={10} />{pricing.branch.name}
                                            </span>
                                        ) : (
                                            <span className="text-gray-600 italic text-sm">Global</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => { setEditingPricing(pricing); setIsAddPricingOpen(true); }}
                                                className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                            >
                                                <Edit size={16} />
                                            </button>
                                            <button
                                                onClick={() => setDeletingPricing(pricing)}
                                                className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {initialPricing.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                        No pricing configured. Add pricing for each room type and shift.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Add/Edit Room Modal */}
            <Modal
                isOpen={isAddRoomOpen}
                onClose={() => { setIsAddRoomOpen(false); setEditingRoom(null); }}
                title={editingRoom ? "Edit Room" : "Add New Room"}
            >
                <form className="space-y-4" onSubmit={handleRoomSubmit}>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Room ID (Kode Unik)</label>
                            <input
                                name="id"
                                type="text"
                                defaultValue={editingRoom?.id}
                                placeholder="e.g. 101, VIP-1"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                                disabled={!!editingRoom}
                            />
                            {editingRoom && <p className="text-xs text-gray-500">ID tidak bisa diubah</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Room Name (Nama Tampilan)</label>
                            <input
                                name="name"
                                type="text"
                                defaultValue={editingRoom?.name}
                                placeholder="e.g. Room 101, VIP Room 1"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Room/Table Type</label>
                            <select
                                name="type"
                                value={selectedRoomType}
                                onChange={(e) => setSelectedRoomType(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors uppercase"
                            >
                                {initialRoomTypes.map(rt => (
                                    <option key={rt.id} value={rt.name}>
                                        {rt.name} ({rt.isTimeBased ? 'Time' : 'Non-Time'})
                                    </option>
                                ))}
                            </select>
                            <p className="text-[10px] text-gray-500">
                                * To add more types (e.g. "Table"), use the "Room & Table Types" section above.
                            </p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Floor</label>
                            <select
                                name="floorId"
                                defaultValue={editingRoom?.floorId || (selectedFloorId || "")}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                <option value="">No Floor</option>
                                {initialFloors.map(f => (
                                    <option key={f.id} value={f.id}>{f.name} (Level {f.level})</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {initialRoomTypes.find(rt => rt.name === selectedRoomType)?.useRelay && (
                        <div className="grid grid-cols-2 gap-4 p-3 bg-white/5 rounded-xl border border-white/10">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Relay Channel (1-16)</label>
                                <input
                                    name="relayChannel"
                                    type="number"
                                    min="1"
                                    max="32"
                                    defaultValue={editingRoom?.relayChannel || ""}
                                    placeholder="e.g. 1"
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Alamat IP / COM Port</label>
                                <input
                                    name="relayAddress"
                                    type="text"
                                    defaultValue={editingRoom?.relayAddress || ""}
                                    placeholder="e.g. 192.168.1.100 atau COM3"
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                    required
                                />
                            </div>
                        </div>
                    )}
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Capacity (persons)</label>
                        <input
                            name="capacity"
                            type="number"
                            defaultValue={editingRoom?.capacity}
                            placeholder="6"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            required
                        />
                    </div>

                    {/* Visual Properties (Optional for now, mostly handled in visual editor) */}
                    <input type="hidden" name="x" value={editingRoom?.x || 0} />
                    <input type="hidden" name="y" value={editingRoom?.y || 0} />
                    <input type="hidden" name="width" value={editingRoom?.width || 100} />
                    <input type="hidden" name="height" value={editingRoom?.height || 100} />
                    <input type="hidden" name="pricePerHour" value={editingRoom?.pricePerHour || 0} />

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddRoomOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50">
                            {isPending ? "Saving..." : (editingRoom ? "Save Changes" : "Save Room")}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Add/Edit Pricing Modal */}
            <Modal
                isOpen={isAddPricingOpen}
                onClose={() => { setIsAddPricingOpen(false); setEditingPricing(null); }}
                title={editingPricing ? "Edit Pricing" : "Add New Pricing"}
            >
                <form className="space-y-4" onSubmit={handlePricingSubmit}>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Room Type</label>
                            <select
                                name="roomType"
                                defaultValue={editingPricing?.roomType || (initialRoomTypes.length > 0 ? initialRoomTypes[0].name : "")}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors uppercase"
                            >
                                {initialRoomTypes.map(rt => (
                                    <option key={rt.id} value={rt.name}>{rt.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Shift Name</label>
                            <input
                                name="shiftName"
                                type="text"
                                defaultValue={editingPricing?.shiftName}
                                placeholder="e.g. Pagi, Siang, Malam"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
                                required
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Start Time (24h)</label>
                            <input
                                name="startTime"
                                type="text"
                                pattern="^([01]?[0-9]|2[0-3]):[0-5][0-9]$"
                                placeholder="08:00"
                                defaultValue={editingPricing?.startTime}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">End Time (24h)</label>
                            <input
                                name="endTime"
                                type="text"
                                pattern="^([01]?[0-9]|2[0-3]):[0-5][0-9]$"
                                placeholder="12:00"
                                defaultValue={editingPricing?.endTime}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
                                required
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Price per Hour (Rp)</label>
                        <input
                            name="price"
                            type="number"
                            defaultValue={editingPricing?.price || (settings?.pricing_standardRate ? parseInt(settings.pricing_standardRate) : 100000)}
                            placeholder="100000"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400 flex items-center gap-1.5">
                            <Building2 size={14} className="text-violet-400" /> Branch (Opsional)
                        </label>
                        <select
                            name="branchId"
                            defaultValue={editingPricing?.branchId?.toString() || ""}
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
                        >
                            <option value="">Global (Semua Cabang)</option>
                            {branches.map((b: any) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                        <p className="text-xs text-gray-500">Kosongkan untuk harga berlaku di semua cabang</p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddPricingOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all disabled:opacity-50">
                            {isPending ? "Saving..." : (editingPricing ? "Save Changes" : "Save Pricing")}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Room Confirmation Modal */}
            <Modal
                isOpen={!!deletingRoom}
                onClose={() => setDeletingRoom(null)}
                title="Delete Room"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            You are about to delete <span className="font-bold text-white">{deletingRoom?.name}</span>.
                            This action cannot be undone.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingRoom(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleDelete}
                            disabled={isPending}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all"
                        >
                            {isPending ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Delete Pricing Confirmation Modal */}
            <Modal
                isOpen={!!deletingPricing}
                onClose={() => setDeletingPricing(null)}
                title="Delete Pricing"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            You are about to delete pricing for <span className="font-bold text-white">{deletingPricing?.roomType} - {deletingPricing?.shiftName}</span>.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingPricing(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleDeletePricing}
                            disabled={isPending}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all"
                        >
                            {isPending ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Add/Edit Room Type Modal */}
            <Modal
                isOpen={isAddRoomTypeOpen}
                onClose={() => { setIsAddRoomTypeOpen(false); setEditingRoomType(null); }}
                title={editingRoomType ? "Edit Room Type" : "Add New Room Type"}
            >
                <form className="space-y-4" onSubmit={handleRoomTypeSubmit}>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Type Name</label>
                        <input
                            name="name"
                            defaultValue={editingRoomType?.name}
                            placeholder="e.g. TABLE-01, VIP, OUTDOOR"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 uppercase"
                            required
                        />
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
                        <input
                            type="checkbox"
                            name="isTimeBased"
                            id="isTimeBased"
                            defaultChecked={editingRoomType ? editingRoomType.isTimeBased : true}
                            className="w-5 h-5 rounded border-gray-600 bg-[#111116] text-violet-600 focus:ring-violet-500 shrink-0"
                        />
                        <label htmlFor="isTimeBased" className="text-sm text-gray-300 cursor-pointer select-none">
                            <span className="block font-bold text-white">Time-Based Billing</span>
                            <span className="block text-xs text-gray-500">Uncheck for restaurant tables (ordered items only)</span>
                        </label>
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
                        <input
                            type="checkbox"
                            name="useRelay"
                            id="useRelay"
                            checked={useRelayInType}
                            onChange={(e) => setUseRelayInType(e.target.checked)}
                            className="w-5 h-5 rounded border-gray-600 bg-[#111116] text-violet-600 focus:ring-violet-500 shrink-0"
                        />
                        <label htmlFor="useRelay" className="text-sm text-gray-300 cursor-pointer select-none">
                            <span className="block font-bold text-white">Aktifkan Kontrol Relay Hardware</span>
                            <span className="block text-xs text-gray-500">Gunakan relay eksternal untuk mengontrol listrik/lampu tipe ini</span>
                        </label>
                    </div>

                    {useRelayInType && (
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Pilih Jenis Relay</label>
                            <select
                                name="relayType"
                                defaultValue={editingRoomType?.relayType || "SHELLY"}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="SHELLY">Shelly Smart Switch (Wi-Fi/HTTP)</option>
                                <option value="USB">USB Serial Relay Board (COM Port)</option>
                                <option value="NETWORK">IP Network Relay Board (Modbus TCP/LAN)</option>
                            </select>
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Link to Service Product (Optional)</label>
                        <select
                            name="relatedProductId"
                            defaultValue={editingRoomType?.relatedProductId || ""}
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        >
                            <option value="">-- No Linked Product --</option>
                            {initialServiceProducts.map((p: any) => (
                                <option key={p.id} value={p.id}>
                                    {p.name}
                                </option>
                            ))}
                        </select>
                        <p className="text-[10px] text-gray-500">
                            If linked, ending a session will automatically create an order for this product (Qty = Duration).
                        </p>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Color Tag</label>
                        <input
                            name="color"
                            type="color"
                            defaultValue={editingRoomType?.color || "#6b7280"}
                            className="w-full h-12 bg-[#111116] border border-white/10 rounded-xl px-1 py-1"
                        />
                    </div>

                    <button type="submit" disabled={isPending} className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all mt-4 relative z-10">
                        {isPending ? "Saving..." : "Save Type"}
                    </button>
                </form>
            </Modal>

            {/* Delete Room Type Confirmation Modal */}
            <Modal
                isOpen={!!deletingRoomType}
                onClose={() => setDeletingRoomType(null)}
                title="Delete Room Type"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            You are about to delete <span className="font-bold text-white">{deletingRoomType?.name}</span>.
                            Rooms and pricing using this type will not be affected.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingRoomType(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleDeleteRoomType}
                            disabled={isPending}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all"
                        >
                            {isPending ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div >
    );
}
