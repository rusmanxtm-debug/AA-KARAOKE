"use client";

import { useState, useEffect, useTransition } from "react";
import { useSession } from "next-auth/react";
import { 
    Mic2, 
    Search, 
    Check, 
    Building2, 
    LayoutGrid, 
    Building,
    ChevronDown,
    Printer,
    CheckCircle2,
    XCircle
} from "lucide-react";
import { 
    getOccupiedRooms, 
    getPemanduList, 
    getPemanduCategories,
    assignPemanduToSession,
    removePemanduFromSession,
    getPemanduPrinterSettings
} from "@/app/actions/pemandu";
import { printToLAN } from "@/app/actions/printer";
import { generatePemanduCoupon } from "@/app/(dashboard)/kasir/shift/print-receipt-helper";
import { useRouter } from "next/navigation";

export default function MobilePemanduLaguPage() {
    const { data: session } = useSession();
    const [rooms, setRooms] = useState<any[]>([]);
    const [pemandu, setPemandu] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [selectedRoomId, setSelectedRoomId] = useState<string>("");
    const [isPending, startTransition] = useTransition();
    const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [printerSettings, setPrinterSettings] = useState<any>({});

    const loadData = async () => {
        const [r, p, c, s] = await Promise.all([
            getOccupiedRooms(),
            getPemanduList(),
            getPemanduCategories(),
            getPemanduPrinterSettings()
        ]);
        setRooms(r);
        setPemandu(p);
        setCategories(c);
        setPrinterSettings(s);
        
        // Auto-select first room if none selected
        if (r.length > 0 && !selectedRoomId) {
            setSelectedRoomId(r[0].id.toString());
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const activeRoom = rooms.find(r => r.id.toString() === selectedRoomId);
    const activeSession = activeRoom?.sessions?.[0];

    const handlePrintCoupon = (couponData: any) => {
        const printerType = printerSettings.printer_type || 'BROWSER';
        const dataWithUser = { ...couponData, userName: session?.user?.name || 'Admin' };
        const couponBase64 = generatePemanduCoupon(dataWithUser, printerSettings);

        if (!couponBase64) return;

        if (printerType === 'RAWBT') {
            let wsAddr = printerSettings.printer_address || 'ws://localhost:40213';
            if (!wsAddr.startsWith('ws://')) wsAddr = `ws://${wsAddr}`;
            const ws = new WebSocket(wsAddr);
            ws.onopen = () => {
                ws.send(JSON.stringify({ base64: couponBase64, file: "coupon.bin" }));
                setTimeout(() => { if (ws.readyState === WebSocket.OPEN) ws.close(); }, 5000);
            };
        } else if (printerType === 'LAN') {
            startTransition(async () => {
                await printToLAN(printerSettings.printer_address, 9100, couponBase64);
            });
        } else if (printerType === 'ANDROID_NATIVE' && (window as any).AndroidPrint) {
            (window as any).AndroidPrint.printBase64(printerSettings.printer_address, couponBase64);
        }
    };

    const handleAssign = async (pId: number) => {
        if (!activeSession) return;
        
        const isAssigned = activeSession.pemanduAssignments?.some((a: any) => a.pemanduId === pId);
        
        startTransition(async () => {
            try {
                if (isAssigned) {
                    await removePemanduFromSession(activeSession.id, pId);
                    showStatus('success', 'PL dilepas dari room');
                } else {
                    const result = await assignPemanduToSession(activeSession.id, pId) as any;
                    if (result.success && result.coupon) {
                        handlePrintCoupon({
                            couponCode: result.coupon.couponCode,
                            pemanduAlias: result.coupon.pemandu.namaAlias,
                            categoryName: result.coupon.pemandu.category?.name,
                            commission: result.coupon.commission,
                            roomName: activeRoom.name,
                            guestName: activeSession.guestName,
                            assignedAt: result.coupon.assignedAt
                        });
                        showStatus('success', 'PL di-assign & kupon dicetak');
                    } else {
                        showStatus('success', 'PL di-assign ke room');
                    }
                }
                await loadData();
            } catch (err: any) {
                showStatus('error', err.message);
            }
        });
    };

    const showStatus = (type: 'success' | 'error', text: string) => {
        setStatusMsg({ type, text });
        setTimeout(() => setStatusMsg(null), 3000);
    };

    return (
        <div className="space-y-4">
            {/* Room Selector - Custom UI for better dark mode compatibility */}
            <div className="bg-[#111116] p-4 rounded-3xl border border-white/5 shadow-xl">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 block ml-1">Pilih Room Aktif</label>
                <div className="flex flex-wrap gap-2">
                    {rooms.map(r => (
                        <button
                            key={r.id}
                            onClick={() => setSelectedRoomId(r.id.toString())}
                            className={`flex-1 min-w-[120px] text-left p-4 rounded-2xl border transition-all ${
                                selectedRoomId === r.id.toString() 
                                ? "bg-violet-600/10 border-violet-500 text-white shadow-lg shadow-violet-500/10" 
                                : "bg-white/5 border-white/5 text-gray-500 hover:border-white/20"
                            }`}
                        >
                            <div className="flex justify-between items-center">
                                <span className="font-black">{r.name}</span>
                                {selectedRoomId === r.id.toString() && <Check size={14} className="text-violet-400" />}
                            </div>
                            <div className="text-[10px] mt-1 opacity-70 truncate">{r.sessions?.[0]?.guestName || "Guest"}</div>
                        </button>
                    ))}
                    {rooms.length === 0 && (
                        <div className="w-full text-center py-4 text-gray-600 italic text-xs">Tidak ada room aktif</div>
                    )}
                </div>
            </div>

            {/* Status Feedback */}
            {statusMsg && (
                <div className={`p-4 rounded-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-300 ${
                    statusMsg.type === 'success' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 'bg-red-500/10 text-red-500 border border-red-500/20'
                }`}>
                    {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                    <span className="text-xs font-bold">{statusMsg.text}</span>
                </div>
            )}

            {/* PL Grid Grouped by Category */}
            <div className="space-y-6 pb-20">
                {categories.map(cat => {
                    const plInCategory = pemandu.filter(p => p.categoryId === cat.id && p.status === "ACTIVE");
                    if (plInCategory.length === 0) return null;

                    return (
                        <div key={cat.id} className="space-y-3">
                            <div className="flex items-center gap-2 px-1">
                                <div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: cat.color }}></div>
                                <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    {cat.name} <span className="opacity-50 mx-1">—</span> Rp {cat.commission.toLocaleString("id-ID")}
                                </h3>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-3">
                                {plInCategory.map(p => {
                                    const isAssigned = activeSession?.pemanduAssignments?.some((a: any) => a.pemanduId === p.id);
                                    
                                    // Check if assigned to ANY OTHER room
                                    const assignedRoom = rooms.find(r => r.sessions?.[0]?.pemanduAssignments?.some((a: any) => a.pemanduId === p.id));
                                    const isBusy = !!assignedRoom && !isAssigned;

                                    return (
                                        <div 
                                            key={p.id}
                                            onClick={() => !isPending && !isBusy && handleAssign(p.id)}
                                            className={`relative aspect-[3/4] rounded-[2rem] overflow-hidden border transition-all active:scale-95 ${
                                                isAssigned 
                                                ? "border-green-500 shadow-lg shadow-green-500/20" 
                                                : isBusy
                                                  ? "border-white/5 opacity-40 grayscale"
                                                  : "border-white/5 bg-[#111116]"
                                            }`}
                                        >
                                            {p.photo ? (
                                                <img src={p.photo} alt={p.namaAlias} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-800">
                                                    <Mic2 size={40} />
                                                </div>
                                            )}
                                            
                                            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
                                            
                                            <div className="absolute bottom-0 left-0 right-0 p-4">
                                                <div className="text-sm font-black text-white truncate">{p.namaAlias}</div>
                                                <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                                                    {isBusy ? `DI ROOM ${assignedRoom.name}` : cat.name}
                                                </div>
                                            </div>

                                            {isAssigned && (
                                                <div className="absolute top-3 right-3 bg-green-500 text-white p-1 rounded-full shadow-lg">
                                                    <Check size={14} />
                                                </div>
                                            )}

                                            {isPending && selectedRoomId && (
                                                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center">
                                                    <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent animate-spin rounded-full"></div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}

                {rooms.length === 0 && (
                    <div className="text-center py-20 text-gray-600">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 opacity-20">
                            <Building size={32} />
                        </div>
                        <p className="text-sm font-bold uppercase tracking-widest">Tidak ada room aktif</p>
                        <p className="text-[10px] mt-1">Assign PL hanya bisa dilakukan pada room yang sedang ditempati.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
