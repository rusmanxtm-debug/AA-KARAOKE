"use client";

import { useEffect, useState } from "react";
import { getRoomSession } from "@/app/actions/customer";
import MobileClient from "@/app/(customer)/mobile/[id]/client";
import { TabletSmartphone, Music2, Settings, ArrowRight, Loader2 } from "lucide-react";

export default function ControllerApp({ rooms, menu, settings }: { rooms: any[], menu: any[], settings?: any }) {
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const [roomData, setRoomData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Initial Load: Check localStorage
    useEffect(() => {
        const savedRoom = localStorage.getItem("aa_karwin_tablet_room");
        if (savedRoom) {
            setSelectedRoomId(savedRoom);
            loadRoomData(savedRoom);
        } else {
            setLoading(false);
        }
    }, []);

    // Listen to real-time events to refresh session data on check-in/checkout
    useEffect(() => {
        if (!selectedRoomId) return;

        let socket: any = null;
        const initSocket = async () => {
            const { io } = await import("socket.io-client");
            const socketUrl = `http://${window.location.hostname}`;
            socket = io(socketUrl);

            // Refresh room data when session starts or ends
            socket.on("session-start", (data: any) => {
                if (data.roomId === selectedRoomId) {
                    loadRoomData(selectedRoomId);
                }
            });
            socket.on("session-end", (data: any) => {
                if (data.roomId === selectedRoomId) {
                    loadRoomData(selectedRoomId);
                }
            });
        };
        initSocket();

        // Safety poll every 30 seconds
        const fallback = setInterval(() => {
            loadRoomData(selectedRoomId);
        }, 30000);

        return () => {
            if (socket) socket.disconnect();
            clearInterval(fallback);
        };
    }, [selectedRoomId]);

    const loadRoomData = async (roomId: string) => {
        if (!roomData) setLoading(true);
        try {
            const res = await getRoomSession(roomId);
            if (!res.error && res.room) {
                setRoomData(res);
            } else {
                localStorage.removeItem("aa_karwin_tablet_room");
                setSelectedRoomId(null);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectRoom = (roomId: string) => {
        localStorage.setItem("aa_karwin_tablet_room", roomId);
        setSelectedRoomId(roomId);
        loadRoomData(roomId);
    };

    const handleReset = () => {
        if (confirm("Are you sure you want to re-assign this tablet to another room?")) {
            localStorage.removeItem("aa_karwin_tablet_room");
            setSelectedRoomId(null);
            setRoomData(null);
        }
    };

    if (loading && !roomData) {
        return (
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white">
                <Loader2 className="w-12 h-12 text-violet-500 animate-spin mb-4" />
                <h2 className="text-xl font-bold tracking-widest">LOADING CONTROLLER...</h2>
            </div>
        );
    }

    if (selectedRoomId && roomData) {
        return (
            <div className="relative w-full h-full min-h-screen bg-black">
                {/* Floating Reset Button for Admins (Hidden, double tap/click top right to reveal) */}
                <div 
                    className="absolute top-0 right-0 w-24 h-24 z-[100] opacity-0 hover:opacity-100 transition-opacity flex items-start justify-end p-4 cursor-pointer"
                    onDoubleClick={handleReset}
                    title="Double tap to change room"
                >
                    <button className="bg-red-600/80 backdrop-blur-md text-white px-3 py-1 pb-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow-lg border border-red-500/50">
                        <Settings className="w-4 h-4" /> Change Room
                    </button>
                </div>

                {/* If session exists, MobileClient shows the remote. If not, it shows "Waiting for Session" */}
                {/* We need to ensure MobileClient handles null initialSession gracefully, which it does based on previous audits. */}
                <MobileClient
                    roomId={selectedRoomId}
                    initialRoom={roomData.room}
                    initialSession={roomData.session}
                    menu={menu}
                    initialPricing={roomData.pricing || []}
                    roomTypes={roomData.roomTypes || []}
                    activePromos={roomData.activePromos || []}
                    settings={settings || {}}
                />
            </div>
        );
    }

    // Room Selector Screen
    return (
        <div className="min-h-screen bg-[#050508] text-white p-8 flex flex-col items-center selection:bg-violet-500/30">
            {/* Ambient Background */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-violet-600/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-fuchsia-600/10 rounded-full blur-[150px]" />
            </div>

            <div className="relative z-10 w-full max-w-5xl flex flex-col h-[calc(100vh-4rem)]">
                {/* Header */}
                <div className="flex flex-col items-center mb-12 mt-8 text-center space-y-4">
                    <div className="flex items-center gap-4 text-violet-400">
                        <TabletSmartphone className="w-12 h-12" />
                        <Music2 className="w-12 h-12" />
                    </div>
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-br from-white via-white to-violet-400 bg-clip-text text-transparent">
                        Karaoke Controller Setup
                    </h1>
                    <p className="text-gray-400 max-w-xl text-lg relative">
                        Select which room this dedicated Tablet / Phone belongs to. 
                        Once selected, this device will bypass QR scans and stay permanently connected to the room.
                    </p>
                </div>

                {/* Room Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 overflow-y-auto pb-12 custom-scrollbar">
                    {rooms.map((room) => (
                        <div
                            key={room.id}
                            onClick={() => handleSelectRoom(room.id)}
                            role="button"
                            tabIndex={0}
                            className="group relative bg-[#111116] border border-white/5 hover:border-violet-500/50 rounded-xl sm:rounded-2xl p-4 sm:p-6 text-left transition-all hover:scale-[1.02] hover:shadow-2xl hover:shadow-violet-500/10 hover:bg-[#16161d] overflow-hidden min-h-[140px] sm:min-h-[160px] cursor-pointer flex flex-col"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-violet-500/0 to-violet-500/0 group-hover:from-violet-500/10 group-hover:to-fuchsia-500/5 transition-all duration-500" />
                            
                            <div className="relative z-10 flex flex-col h-full w-full">
                                <div className="text-[10px] sm:text-xs font-semibold text-violet-400 uppercase tracking-widest mb-1 sm:mb-2 flex items-center justify-between">
                                    <span>{room.type}</span>
                                    <TabletSmartphone className="w-4 h-4 opacity-50 flex-shrink-0 ml-1" />
                                </div>
                                <h3 className="text-lg sm:text-2xl font-bold text-white mb-2 sm:mb-6 group-hover:text-violet-300 transition-colors whitespace-normal break-words leading-tight">
                                    {room.name}
                                </h3>
                                
                                <div className="mt-auto flex items-center justify-between text-gray-500 group-hover:text-violet-400 transition-colors pt-2">
                                    <span className="text-[10px] sm:text-xs uppercase tracking-widest font-bold">Select</span>
                                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 opacity-0 -translate-x-4 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {rooms.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 text-center bg-white/5 rounded-3xl border border-white/10 backdrop-blur-xl">
                        <TabletSmartphone className="w-16 h-16 text-gray-600 mb-4" />
                        <h3 className="text-xl font-bold text-gray-300">No Rooms Configured</h3>
                        <p className="text-gray-500 mt-2 max-w-sm">Create rooms in the Admin panel first.</p>
                    </div>
                )}
            </div>

            {/* Install Hint */}
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 text-center text-xs text-gray-600 font-medium z-10 w-full px-4">
                Tip: Add this page to Home Screen for a native app experience on your tablet
            </div>
        </div>
    );
}
