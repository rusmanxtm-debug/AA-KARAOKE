"use client";

import { useState, useTransition, useEffect } from "react";
import { 
    Users, 
    Layers, 
    Ticket, 
    Mic2, 
    Plus, 
    Edit, 
    Trash2, 
    Check, 
    X, 
    Camera, 
    Search, 
    Filter, 
    MoreHorizontal,
    LayoutGrid,
    Building2,
    DollarSign,
    CheckCircle2,
    Clock,
    AlertCircle,
    Printer,
    UserPlus,
    History,
    ShieldCheck
} from "lucide-react";
import { 
    getPemanduList, 
    getPemanduCategories, 
    createPemanduCategory, 
    updatePemanduCategory, 
    deletePemanduCategory,
    createPemandu,
    updatePemandu,
    deletePemandu,
    togglePemanduStatus,
    assignPemanduToSession,
    removePemanduFromSession,
    finishPemanduAssignment,
    redeemCoupon,
    getUnredeemedCoupons,
    getCouponStats,
    getPemanduReport,
    getOccupiedRooms
} from "@/app/actions/pemandu";
import { verifyAdminPin } from "@/app/actions/cashier";
import { printToLAN } from "@/app/actions/printer";
import { generatePemanduCoupon } from "@/app/(dashboard)/kasir/shift/print-receipt-helper";
import Modal from "@/components/ui/Modal";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface PemanduLaguClientProps {
    initialPemandu: any[];
    initialCategories: any[];
    initialBranches: any[];
    initialCoupons: any[];
    initialStats: any;
    initialOccupiedRooms: any[];
    initialSettings: Record<string, string>;
    initialProducts: any[];
    currentUser?: any;
}

export default function PemanduLaguClient({
    initialPemandu,
    initialCategories,
    initialBranches,
    initialCoupons,
    initialStats,
    initialOccupiedRooms,
    initialSettings,
    initialProducts,
    currentUser = null
}: PemanduLaguClientProps) {
    const [activeTab, setActiveTab] = useState<"assign" | "list" | "categories" | "coupons" | "reports">("assign");
    const [pemandu, setPemandu] = useState(initialPemandu);
    const [categories, setCategories] = useState(initialCategories);
    const [branches] = useState(initialBranches);
    const [coupons, setCoupons] = useState(initialCoupons);
    const [stats, setStats] = useState(initialStats);
    const [pemanduReport, setPemanduReport] = useState<any[]>([]);
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [occupiedRooms, setOccupiedRooms] = useState(initialOccupiedRooms);
    const [printerSettings] = useState(initialSettings);
    const [products] = useState(initialProducts);
    
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Assignment State
    const [selectedRoomId, setSelectedRoomId] = useState<string>("");
    
    // Form States
    const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
    const [couponToPrint, setCouponToPrint] = useState<any>(null);
    const [pinModal, setPinModal] = useState<{ isOpen: boolean; pId: number | null }>({ isOpen: false, pId: null });
    const [pin, setPin] = useState("");
    const [verifyingPin, setVerifyingPin] = useState(false);
    const [pinError, setPinError] = useState("");
    const [isPemanduModalOpen, setIsPemanduModalOpen] = useState(false);
    const [editingPemandu, setEditingPemandu] = useState<any>(null);
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<any>(null);
    
    const [uploading, setUploading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const [couponStatus, setCouponStatus] = useState<"UNREDEEMED" | "REDEEMED">("UNREDEEMED");
    const [searchTerm, setSearchTerm] = useState("");

    const filteredPemandu = pemandu.filter(p => 
        p.namaAlias?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        p.namaAsli?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredCoupons = coupons.filter(c => 
        c.pemandu.namaAlias?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.couponCode?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredReport = pemanduReport.filter(r => 
        r.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const fetchReport = async () => {
        startTransition(async () => {
            const data = await getPemanduReport(dateFrom, dateTo);
            const s = await getCouponStats(dateFrom, dateTo);
            setPemanduReport(data);
            setStats(s);
        });
    };

    const fetchCoupons = async () => {
        startTransition(async () => {
            const data = await getUnredeemedCoupons({
                dateFrom,
                dateTo,
                redeemed: couponStatus === "REDEEMED"
            });
            setCoupons(data);
        });
    };

    useEffect(() => {
        if (activeTab === 'reports') {
            fetchReport();
        } else if (activeTab === 'coupons') {
            fetchCoupons();
        }
    }, [activeTab, dateFrom, dateTo, couponStatus]);

    const refreshData = async () => {
        const [p, c, r, coup, s] = await Promise.all([
            getPemanduList(),
            getPemanduCategories(),
            getOccupiedRooms(),
            getUnredeemedCoupons({
                dateFrom,
                dateTo,
                redeemed: couponStatus === "REDEEMED"
            }),
            getCouponStats(dateFrom, dateTo)
        ]);
        setPemandu(p);
        setCategories(c);
        setOccupiedRooms(r);
        setCoupons(coup);
        setStats(s);
        if (activeTab === 'reports') fetchReport();
    };

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch("/api/upload/pemandu", {
                method: "POST",
                body: formData
            });
            const data = await res.json();
            if (data.success) {
                setPreviewUrl(data.path);
            } else {
                alert(data.error || "Upload failed");
            }
        } catch (err) {
            console.error(err);
            alert("Error uploading file");
        } finally {
            setUploading(false);
        }
    };

    const handlePrintCoupon = (couponData: any) => {
        const printerType = printerSettings.printer_type || 'BROWSER';
        const dataWithUser = { ...couponData, userName: currentUser?.name || 'Admin' };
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
        } else {
            // Fallback: browser print not ideal for ESC/POS coupons
            alert("Printer type " + printerType + " not supported for direct coupon printing. Use RawBT, LAN, or Android Native.");
        }
    };

    const handleSavePemandu = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = {
            namaAsli: formData.get("namaAsli") as string,
            namaAlias: formData.get("namaAlias") as string,
            phone: formData.get("phone") as string,
            categoryId: parseInt(formData.get("categoryId") as string),
            branchId: parseInt(formData.get("branchId") as string) || undefined,
            notes: formData.get("notes") as string,
            status: formData.get("status") as string,
            photo: previewUrl || undefined
        };

        startTransition(async () => {
            if (editingPemandu) {
                await updatePemandu(editingPemandu.id, data);
            } else {
                await createPemandu(data);
            }
            setIsPemanduModalOpen(false);
            setEditingPemandu(null);
            setPreviewUrl(null);
            await refreshData();
        });
    };

    const handleSaveCategory = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const relIdRaw = formData.get("relatedProductId") as string;
        const relId = relIdRaw ? parseInt(relIdRaw) : null;
        
        const data = {
            name: formData.get("name") as string,
            commission: parseInt(formData.get("commission") as string) || 0,
            color: formData.get("color") as string,
            sortOrder: parseInt(formData.get("sortOrder") as string) || 0,
            relatedProductId: isNaN(relId as any) ? null : relId,
            billingType: (formData.get("billingType") as string) || 'PER_HOUR'
        };

        startTransition(async () => {
            if (editingCategory?.id) {
                await updatePemanduCategory(editingCategory.id, data as any);
            } else {
                await createPemanduCategory(data as any);
            }
            setIsCategoryModalOpen(false);
            setEditingCategory(null);
            await refreshData();
        });
    };

    const handleAssign = async (pId: number) => {
        if (!selectedRoomId) {
            alert("Pilih Room terlebih dahulu!");
            return;
        }

        const room = occupiedRooms.find(r => r.id === selectedRoomId);
        const pl = pemandu.find(p => p.id === pId);
        if (!confirm(`Assign ${pl?.namaAlias} ke room ${room?.name}?`)) return;
        
        startTransition(async () => {
            try {
                if (!room?.sessions?.[0]) return;
                
                const result = await assignPemanduToSession(room.sessions[0].id, pId) as any;
                if (result.success && result.coupon) {
                    handlePrintCoupon({
                        couponCode: result.coupon.couponCode,
                        pemanduAlias: result.coupon.pemandu.namaAlias,
                        categoryName: result.coupon.pemandu.category?.name,
                        commission: result.coupon.commission,
                        roomName: room.name,
                        guestName: room.sessions[0].guestName,
                        assignedAt: result.coupon.assignedAt
                    });
                }
                await refreshData();
            } catch (err: any) {
                alert(err.message);
            }
        });
    };

    const handleFinish = async (aId: string) => {
        if (!confirm("Tandai PL ini sebagai Selesai/Available? (Bill tetap ada)")) return;
        startTransition(async () => {
            try {
                await finishPemanduAssignment(aId);
                await refreshData();
            } catch (err: any) {
                alert(err.message);
            }
        });
    };

    const handleRemove = async (pId: number) => {
        setPinModal({ isOpen: true, pId });
    };

    const handleConfirmRemove = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pinModal.pId) return;

        setVerifyingPin(true);
        setPinError("");
        
        try {
            const result = await verifyAdminPin(pin);
            if (result.success) {
                const pId = pinModal.pId;
                startTransition(async () => {
                    try {
                        const room = occupiedRooms.find(r => r.id === selectedRoomId);
                        if (!room?.sessions?.[0]) return;
                        await removePemanduFromSession(room.sessions[0].id, pId);
                        setPinModal({ isOpen: false, pId: null });
                        setPin("");
                        await refreshData();
                    } catch (err: any) {
                        alert(err.message);
                    }
                });
            } else {
                setPinError(result.message || "Invalid PIN");
            }
        } catch (err: any) {
            setPinError(err.message || "Error verifying PIN");
        } finally {
            setVerifyingPin(false);
        }
    };

    const handleRedeem = async (id: string) => {
        if (!confirm("Tandai kupon ini sebagai sudah ditukar dengan uang tunai?")) return;
        startTransition(async () => {
            await redeemCoupon(id);
            await refreshData();
        });
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <header className="flex justify-between items-center bg-[#0f0f13] p-6 rounded-3xl border border-white/5 shadow-xl">
                <div>
                    <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
                        <Mic2 className="text-violet-500" />
                        MANAJEMEN PEMANDU LAGU
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">Kelola data PL, kategori class, dan penukaran kupon komisi.</p>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={() => { setEditingPemandu(null); setPreviewUrl(null); setIsPemanduModalOpen(true); }}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-lg shadow-violet-600/20 active:scale-95"
                    >
                        <UserPlus size={18} />
                        Tambah PL
                    </button>
                    <button 
                        onClick={() => { setEditingCategory(null); setIsCategoryModalOpen(true); }}
                        className="bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold border border-white/10 transition-all active:scale-95"
                    >
                        <Plus size={18} />
                        Tambah Class
                    </button>
                </div>
            </header>

            {/* Tabs & Search */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="flex gap-2 p-1 bg-[#0f0f13] border border-white/5 rounded-2xl w-fit overflow-x-auto no-scrollbar">
                    <TabBtn active={activeTab === "assign"} onClick={() => setActiveTab("assign")} icon={<LayoutGrid size={18} />} label="Operational Assign" />
                    <TabBtn active={activeTab === "list"} onClick={() => setActiveTab("list")} icon={<Users size={18} />} label="Daftar PL" />
                    <TabBtn active={activeTab === "categories"} onClick={() => setActiveTab("categories")} icon={<Layers size={18} />} label="Kategori Class" />
                    <TabBtn active={activeTab === "coupons"} onClick={() => setActiveTab("coupons")} icon={<Ticket size={18} />} label="Penukaran Kupon" />
                    <TabBtn active={activeTab === "reports"} onClick={() => setActiveTab("reports")} icon={<History size={18} />} label="Laporan" />
                </div>

                {(activeTab === "assign" || activeTab === "list" || activeTab === "coupons" || activeTab === "reports") && (
                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input 
                            type="text" 
                            placeholder="Cari nama PL..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-[#0f0f13] border border-white/10 rounded-2xl pl-12 pr-4 py-3 text-white text-sm outline-none focus:border-violet-500 transition-all shadow-xl"
                        />
                        {searchTerm && (
                            <button 
                                onClick={() => setSearchTerm("")}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Content Areas */}
            {activeTab === "assign" && (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    <div className="lg:col-span-1 space-y-4">
                        <div className="bg-[#0f0f13] p-6 rounded-3xl border border-white/5 shadow-xl">
                            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Pilih Room Aktif</h3>
                            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                                {occupiedRooms.map(room => (
                                    <button
                                        key={room.id}
                                        onClick={() => setSelectedRoomId(room.id.toString())}
                                        className={`w-full text-left p-4 rounded-2xl border transition-all ${
                                            selectedRoomId === room.id.toString() 
                                            ? "bg-violet-600/10 border-violet-500 text-white shadow-lg shadow-violet-500/10" 
                                            : "bg-white/5 border-white/5 text-gray-500 hover:border-white/20"
                                        }`}
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="font-black">{room.name}</span>
                                            <span className="text-[10px] font-bold bg-green-500/20 text-green-500 px-2 py-0.5 rounded-full uppercase">OCCUPIED</span>
                                        </div>
                                        <div className="text-xs mt-1 opacity-70 truncate">{room.sessions?.[0]?.guestName || "Guest"}</div>
                                        {room.sessions?.[0]?.pemanduAssignments?.length > 0 && (
                                            <div className="mt-2 flex flex-wrap gap-1">
                                                {room.sessions[0].pemanduAssignments.map((a: any) => (
                                                    <span key={a.id} className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded text-white font-bold">{a.pemandu.namaAlias}</span>
                                                ))}
                                            </div>
                                        )}
                                    </button>
                                ))}
                                {occupiedRooms.length === 0 && (
                                    <div className="text-center py-8 text-gray-600 italic text-sm">Tidak ada room aktif</div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-3 space-y-6">
                        {categories.map(cat => {
                            const plInCategory = filteredPemandu.filter(p => p.categoryId === cat.id && p.status === "ACTIVE");
                            if (plInCategory.length === 0) return null;
                            
                            return (
                                <div key={cat.id} className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-px flex-1 bg-white/5"></div>
                                        <span className="text-xs font-black uppercase tracking-[0.3em] py-1 px-4 rounded-full border border-white/5 bg-white/5" style={{ color: cat.color }}>
                                            {cat.name} — Rp {cat.commission.toLocaleString("id-ID")}
                                        </span>
                                        <div className="h-px flex-1 bg-white/5"></div>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4">
                                        {plInCategory.map(p => {
                                            const isAssignedToSelected = selectedRoomId && occupiedRooms.find(r => r.id === selectedRoomId)?.sessions?.[0]?.pemanduAssignments?.some((a: any) => (a.pemanduId === p.id || a.pemandu?.id === p.id));
                                            
                                            // Check if assigned to ANY room
                                            const assignedRoom = occupiedRooms.find(r => r.sessions?.[0]?.pemanduAssignments?.some((a: any) => (a.pemanduId === p.id || a.pemandu?.id === p.id)));
                                            const isBusy = !!assignedRoom && !isAssignedToSelected;

                                            return (
                                                <div 
                                                    key={p.id} 
                                                    className={`group relative aspect-[3/4] rounded-3xl overflow-hidden border transition-all ${
                                                        isAssignedToSelected 
                                                        ? "border-green-500 shadow-lg shadow-green-500/20" 
                                                        : isBusy 
                                                          ? "border-white/5 opacity-50 grayscale cursor-not-allowed"
                                                          : "border-white/5 hover:border-violet-500/50 cursor-pointer active:scale-95"
                                                    }`}
                                                >
                                                    {p.photo ? (
                                                        <img src={p.photo} alt={p.namaAlias} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full bg-white/5 flex items-center justify-center text-gray-700">
                                                            <Mic2 size={48} />
                                                        </div>
                                                    )}
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-90 group-hover:via-black/40 transition-all"></div>
                                                    
                                                    {/* Selection Logic Overlay */}
                                                    {!isAssignedToSelected && !isBusy && (
                                                        <button 
                                                            onClick={() => handleAssign(p.id)}
                                                            className="absolute inset-0 z-10"
                                                        />
                                                    )}

                                                    {isAssignedToSelected && (
                                                        <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-all z-20">
                                                            <button 
                                                                onClick={() => {
                                                                    const assignment = occupiedRooms.find(r => r.id === selectedRoomId)?.sessions?.[0]?.pemanduAssignments?.find((a: any) => (a.pemanduId === p.id || a.pemandu?.id === p.id));
                                                                    if (assignment) handleFinish(assignment.id);
                                                                }}
                                                                className="w-24 py-2 bg-green-600 text-white text-[10px] font-black uppercase rounded-lg shadow-lg hover:bg-green-500 active:scale-95 transition-all flex items-center justify-center gap-1"
                                                            >
                                                                <Check size={12} /> Selesai
                                                            </button>
                                                            <button 
                                                                onClick={() => handleRemove(p.id)}
                                                                className="w-24 py-2 bg-red-600/20 text-red-500 border border-red-500/50 text-[10px] font-black uppercase rounded-lg hover:bg-red-600 hover:text-white active:scale-95 transition-all flex items-center justify-center gap-1"
                                                            >
                                                                <X size={12} /> Remove
                                                            </button>
                                                        </div>
                                                    )}

                                                    <div className="absolute bottom-0 left-0 right-0 p-4">
                                                        <div className="text-sm font-black text-white truncate">{p.namaAlias}</div>
                                                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                                            {isBusy ? `DI ROOM ${assignedRoom.name}` : cat.name}
                                                        </div>
                                                    </div>
                                                    {isAssignedToSelected && (
                                                        <div className="absolute top-3 right-3 bg-green-500 text-white p-1 rounded-full shadow-lg group-hover:opacity-0 transition-opacity">
                                                            <Check size={16} />
                                                        </div>
                                                    )}
                                                    {isBusy && (
                                                        <div className="absolute top-3 right-3 bg-red-500 text-white px-2 py-0.5 rounded-full text-[8px] font-black uppercase shadow-lg">
                                                            Busy
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* List Tab */}
            {activeTab === "list" && (
                <div className="bg-[#0f0f13] border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-white/5 text-[10px] font-black text-gray-500 uppercase tracking-widest border-b border-white/5">
                                <th className="px-6 py-4">Pemandu Lagu</th>
                                <th className="px-6 py-4">Nama Asli</th>
                                <th className="px-6 py-4">Class / Cabang</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4">Stats</th>
                                <th className="px-6 py-4 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredPemandu.map(p => (
                                <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-white/10 bg-white/5 flex-shrink-0">
                                                {p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <Mic2 className="w-full h-full p-3 text-gray-700" />}
                                            </div>
                                            <div>
                                                <div className="font-bold text-white">{p.namaAlias}</div>
                                                <div className="text-xs text-gray-500">{p.phone || "No phone"}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-400">{p.namaAsli}</td>
                                    <td className="px-6 py-4">
                                        <div className="space-y-1">
                                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full border border-white/10 text-white uppercase" style={{ backgroundColor: p.category?.color + '20', borderColor: p.category?.color + '40', color: p.category?.color }}>
                                                {p.category?.name || "No Class"}
                                            </span>
                                            <div className="text-[10px] text-gray-600 font-bold uppercase flex items-center gap-1">
                                                <Building2 size={10} /> {p.branch?.name || "Global"}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button 
                                            onClick={() => startTransition(async () => { await togglePemanduStatus(p.id, p.status === "ACTIVE" ? "OFF" : "ACTIVE"); await refreshData(); })}
                                            className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest transition-all ${
                                                p.status === "ACTIVE" ? "bg-green-500/20 text-green-500 border border-green-500/30" : "bg-red-500/20 text-red-500 border border-red-500/30"
                                            }`}
                                        >
                                            {p.status}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs font-bold text-white">{p._count?.sessionAssignments || 0} Sesi</div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button 
                                                onClick={() => { setEditingPemandu(p); setPreviewUrl(p.photo); setIsPemanduModalOpen(true); }}
                                                className="p-2 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                                            >
                                                <Edit size={18} />
                                            </button>
                                            <button 
                                                onClick={() => { if(confirm("Hapus PL ini?")) startTransition(async () => { try { await deletePemandu(p.id); await refreshData(); } catch(e:any) { alert(e.message); } }); }}
                                                className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-500/5 rounded-lg transition-all"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredPemandu.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-gray-600 italic">Data PL tidak ditemukan.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Categories Tab */}
            {activeTab === "categories" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {categories.map(cat => (
                        <div key={cat.id} className="bg-[#0f0f13] p-6 rounded-3xl border border-white/5 shadow-xl relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 opacity-[0.03] group-hover:opacity-[0.07] transition-all -mr-8 -mt-8 pointer-events-none">
                                <Layers size={128} />
                            </div>
                            <div className="flex justify-between items-start mb-6">
                                <div className="h-10 w-10 rounded-xl flex items-center justify-center border shadow-lg transition-transform group-hover:scale-110" style={{ borderColor: cat.color + '40', backgroundColor: cat.color + '10', color: cat.color }}>
                                    <Layers size={20} />
                                </div>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => { setEditingCategory(cat); setIsCategoryModalOpen(true); }} 
                                        className="p-2 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-all"
                                        title="Edit Kategori"
                                    >
                                        <Edit size={16} />
                                    </button>
                                    <button 
                                        onClick={() => { if(confirm(`Hapus kategori ${cat.name}? PL di kategori ini akan dipindahkan ke Tanpa Kategori.`)) startTransition(async () => { await deletePemanduCategory(cat.id); await refreshData(); }); }} 
                                        className="p-2 bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-500 rounded-xl transition-all"
                                        title="Hapus Kategori"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                            <h3 className="text-xl font-black text-white">{cat.name}</h3>
                            <div className="text-2xl font-mono font-black text-green-400 mt-2">
                                Rp {cat.commission.toLocaleString("id-ID")}
                                <span className="text-[10px] text-gray-600 uppercase tracking-widest ml-1 font-sans">/ Assignment</span>
                            </div>
                            <div className="mt-6 flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-500">
                                <span>{cat._count?.pemanduLagu || 0} Pemandu Lagu</span>
                                <span className="bg-white/5 px-2 py-1 rounded">Order: {cat.sortOrder}</span>
                            </div>
                        </div>
                    ))}
                    <button 
                        onClick={() => { setEditingCategory({ billingType: 'PER_HOUR' }); setIsCategoryModalOpen(true); }}
                        className="bg-[#0f0f13] border-2 border-dashed border-white/5 rounded-3xl p-6 flex flex-col items-center justify-center gap-4 hover:bg-white/[0.02] hover:border-violet-500/30 transition-all group min-h-[200px]"
                    >
                        <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-gray-500 group-hover:text-violet-500 group-hover:bg-violet-500/10 transition-all">
                            <Plus size={28} />
                        </div>
                        <div className="text-center">
                            <div className="text-sm font-black text-gray-400 group-hover:text-white transition-colors">Tambah Kategori Baru</div>
                            <div className="text-[10px] text-gray-600 font-bold uppercase tracking-widest mt-1">Buat Class / Level PL baru</div>
                        </div>
                    </button>
                </div>
            )}            {/* Coupons Tab */}
            {activeTab === "coupons" && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row gap-4 items-end mb-4 justify-between">
                        <div className="flex gap-4 items-end">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Dari Tanggal</label>
                                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-white/5 border border-white/10 rounded-xl p-2 text-white text-sm outline-none focus:border-violet-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Sampai Tanggal</label>
                                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-white/5 border border-white/10 rounded-xl p-2 text-white text-sm outline-none focus:border-violet-500" />
                            </div>
                        </div>

                        <div className="flex bg-[#0f0f13] border border-white/5 rounded-xl p-1">
                            <button 
                                onClick={() => setCouponStatus("UNREDEEMED")}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${couponStatus === "UNREDEEMED" ? 'bg-amber-500 text-black' : 'text-gray-500 hover:text-white'}`}
                            >
                                Belum Ditukar
                            </button>
                            <button 
                                onClick={() => setCouponStatus("REDEEMED")}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${couponStatus === "REDEEMED" ? 'bg-green-500 text-black' : 'text-gray-500 hover:text-white'}`}
                            >
                                Sudah Ditukar
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <StatItem label="Total Kupon" value={stats.totalIssued} icon={<Ticket />} />
                        <StatItem label="Sudah Ditukar" value={stats.totalRedeemed} color="text-green-500" icon={<CheckCircle2 />} />
                        <StatItem label="Belum Ditukar" value={stats.totalOutstanding} color="text-amber-500" icon={<Clock />} />
                        <StatItem label="Komisi Outstanding" value={`Rp ${stats.totalCommissionOutstanding.toLocaleString("id-ID")}`} color="text-violet-500" icon={<DollarSign />} />
                    </div>

                    <div className="bg-[#0f0f13] border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                        <div className="p-4 border-b border-white/5 bg-white/[0.02] flex justify-between items-center">
                            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">
                                {couponStatus === "UNREDEEMED" ? "Daftar Kupon Aktif (Belum Ditukar)" : "Daftar Kupon Riwayat (Sudah Ditukar)"}
                            </h3>
                        </div>
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-white/5 text-[10px] font-black text-gray-500 uppercase tracking-widest border-b border-white/5">
                                    <th className="px-6 py-4">Kode / Waktu</th>
                                    <th className="px-6 py-4">Pemandu Lagu</th>
                                    <th className="px-6 py-4">Room / Guest</th>
                                    <th className="px-6 py-4">Nilai Komisi</th>
                                    <th className="px-6 py-4 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredCoupons.map(c => (
                                    <tr key={c.id} className="hover:bg-white/[0.02] transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-mono font-bold text-white text-xs">{c.couponCode}</div>
                                            <div className="text-[10px] text-gray-600 mt-0.5">{new Date(c.assignedAt).toLocaleString("id-ID")}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold text-white">{c.pemandu.namaAlias}</span>
                                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase border" style={{ borderColor: c.pemandu.category?.color + '40', color: c.pemandu.category?.color }}>
                                                    {c.pemandu.category?.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-xs font-bold text-white">{c.session.room?.name || "-"}</div>
                                            <div className="text-[10px] text-gray-500">{c.session.guestName || "Guest"}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm font-mono font-black text-green-500">Rp {c.commission.toLocaleString("id-ID")}</div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {c.couponRedeemed ? (
                                                <div className="flex items-center justify-end gap-1 text-green-500 font-black text-[10px] uppercase">
                                                    <Check size={14} />
                                                    Sudah Bayar
                                                </div>
                                            ) : (
                                                <button 
                                                    onClick={() => handleRedeem(c.id)}
                                                    className="bg-green-600/10 hover:bg-green-600 text-green-500 hover:text-white px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all"
                                                >
                                                    Tukar Uang
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {filteredCoupons.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-gray-600 italic">Data tidak ditemukan.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Reports Tab */}
            {activeTab === "reports" && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row gap-4 items-end mb-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Dari Tanggal</label>
                            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-white/5 border border-white/10 rounded-xl p-2 text-white text-sm outline-none focus:border-violet-500" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Sampai Tanggal</label>
                            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-white/5 border border-white/10 rounded-xl p-2 text-white text-sm outline-none focus:border-violet-500" />
                        </div>
                        <button onClick={fetchReport} className="bg-violet-600 hover:bg-violet-500 text-white px-6 py-2 rounded-xl text-xs font-black uppercase transition-all mb-0.5 h-[38px]">Filter</button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <StatItem label="Total Pendapatan PL" value={`Rp ${stats.totalCommissionIssued.toLocaleString("id-ID")}`} icon={<DollarSign />} />
                        <StatItem label="Total Penukaran" value={`Rp ${stats.totalCommissionRedeemed.toLocaleString("id-ID")}`} color="text-green-500" icon={<CheckCircle2 />} />
                        <StatItem label="Total Session" value={stats.totalIssued} color="text-violet-500" icon={<Mic2 />} />
                    </div>

                    <div className="bg-[#0f0f13] border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                        <div className="p-4 border-b border-white/5 bg-white/[0.02]">
                            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Laporan Performa Pemandu Lagu</h3>
                        </div>
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-white/5 text-[10px] font-black text-gray-500 uppercase tracking-widest border-b border-white/5">
                                    <th className="px-6 py-4">Pemandu Lagu</th>
                                    <th className="px-6 py-4">Kategori</th>
                                    <th className="px-6 py-4 text-center">Total Sesi</th>
                                    <th className="px-6 py-4 text-right">Total Komisi</th>
                                    <th className="px-6 py-4 text-right">Sudah Ditukar</th>
                                    <th className="px-6 py-4 text-right">Outstanding</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredReport.map(r => (
                                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors text-sm">
                                        <td className="px-6 py-4 font-bold text-white">{r.name}</td>
                                        <td className="px-6 py-4">
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase border" style={{ borderColor: r.color + '40', color: r.color }}>
                                                {r.category}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-center font-mono">{r.totalSessions}</td>
                                        <td className="px-6 py-4 text-right font-mono font-bold text-white">Rp {r.totalCommission.toLocaleString("id-ID")}</td>
                                        <td className="px-6 py-4 text-right font-mono text-green-500">Rp {r.redeemedCommission.toLocaleString("id-ID")}</td>
                                        <td className="px-6 py-4 text-right font-mono text-amber-500">Rp {r.outstandingCommission.toLocaleString("id-ID")}</td>
                                    </tr>
                                ))}
                                {filteredReport.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-12 text-center text-gray-600 italic">Data tidak ditemukan untuk periode ini.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ========== MODALS ========== */}

            {/* PL Modal */}
            <Modal isOpen={isPemanduModalOpen} onClose={() => setIsPemanduModalOpen(false)} title={editingPemandu ? "Edit Pemandu Lagu" : "Tambah Pemandu Lagu Baru"}>
                <form onSubmit={handleSavePemandu} className="space-y-4">
                    <div className="flex justify-center mb-6">
                        <div className="relative group">
                            <div className="w-32 h-32 rounded-[2.5rem] bg-white/5 border border-white/10 overflow-hidden flex items-center justify-center text-gray-600 group-hover:border-violet-500/50 transition-all">
                                {previewUrl ? (
                                    <img src={previewUrl} className="w-full h-full object-cover" />
                                ) : (
                                    <Mic2 size={48} />
                                )}
                            </div>
                            <label className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-all cursor-pointer rounded-[2.5rem]">
                                <Camera className="text-white" />
                                <input type="file" className="hidden" onChange={handlePhotoUpload} accept="image/*" />
                            </label>
                            {uploading && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-[2.5rem]">
                                    <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent animate-spin rounded-full"></div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Nama Panggung (Alias)</label>
                            <input name="namaAlias" defaultValue={editingPemandu?.namaAlias} required className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all" placeholder="Contoh: Diamond" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Nama Asli (KTP)</label>
                            <input name="namaAsli" defaultValue={editingPemandu?.namaAsli} required className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all" placeholder="Nama internal" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Kategori Class</label>
                            <select name="categoryId" defaultValue={editingPemandu?.categoryId || ""} required className="w-full bg-[#111116] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none">
                                <option value="">-- Pilih Class --</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name} (Rp {c.commission.toLocaleString()})</option>)}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Cabang</label>
                            <select name="branchId" defaultValue={editingPemandu?.branchId || ""} className="w-full bg-[#111116] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none">
                                <option value="">Global / Semua Cabang</option>
                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Telepon / Kontak</label>
                            <input name="phone" defaultValue={editingPemandu?.phone} className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all" placeholder="0812..." />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Status Keaktifan</label>
                            <select name="status" defaultValue={editingPemandu?.status || "ACTIVE"} className="w-full bg-[#111116] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none">
                                <option value="ACTIVE">AKTIF (BEKERJA)</option>
                                <option value="INACTIVE">NON-AKTIF (RESIGN)</option>
                                <option value="OFF">OFF (LIBUR)</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Catatan</label>
                        <textarea name="notes" defaultValue={editingPemandu?.notes} className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all h-24" />
                    </div>

                    <button type="submit" disabled={isPending || uploading} className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-black py-4 rounded-2xl mt-4 shadow-lg shadow-violet-600/20 active:scale-95 transition-all">
                        {isPending ? "Menyimpan..." : (editingPemandu ? "Update Pemandu Lagu" : "Tambah Pemandu Lagu")}
                    </button>
                </form>
            </Modal>

            {/* Category Modal */}
            <Modal isOpen={isCategoryModalOpen} onClose={() => setIsCategoryModalOpen(false)} title={editingCategory?.id ? "Edit Kategori Class" : "Tambah Kategori Baru"}>
                <form onSubmit={handleSaveCategory} className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Nama Class</label>
                        <input name="name" defaultValue={editingCategory?.name} required className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all" placeholder="Silver, Gold, Platinum..." />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Nilai Komisi (Rp)</label>
                            <input name="commission" type="number" defaultValue={editingCategory?.commission || 0} required className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none transition-all" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Warna UI</label>
                            <input name="color" type="color" defaultValue={editingCategory?.color || "#6b7280"} className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl p-2 outline-none cursor-pointer" />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Order Tampilan</label>
                        <input name="sortOrder" type="number" defaultValue={editingCategory?.sortOrder || 0} className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none" />
                    </div>
                    <div className="space-y-3 p-4 bg-white/5 rounded-2xl border border-white/5">
                        <label className="text-[10px] font-black text-violet-400 uppercase tracking-widest block">Metode Perhitungan Harga</label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setEditingCategory({ ...editingCategory, billingType: 'PER_HOUR' })}
                                className={`py-3 rounded-xl text-xs font-bold border transition-all ${editingCategory?.billingType !== 'PER_SESSION' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/5 text-gray-500'}`}
                            >
                                Per Jam (Durasi)
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditingCategory({ ...editingCategory, billingType: 'PER_SESSION' })}
                                className={`py-3 rounded-xl text-xs font-bold border transition-all ${editingCategory?.billingType === 'PER_SESSION' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/5 text-gray-500'}`}
                            >
                                Per Sesi (Flat)
                            </button>
                        </div>
                        <input type="hidden" name="billingType" value={editingCategory?.billingType || 'PER_HOUR'} />
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Mapping Item Produk (Billing Otomatis)</label>
                        <select name="relatedProductId" defaultValue={editingCategory?.relatedProductId || ""} className="w-full bg-[#111116] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none">
                            <option value="">-- Tidak Ada Mapping (Tanpa Billing) --</option>
                            {products.filter((p:any) => p.isService || p.category === 'SERVICE').map((p:any) => (
                                <option key={p.id} value={p.id}>{p.name} (Rp {p.price.toLocaleString("id-ID")})</option>
                            ))}
                        </select>
                        <p className="text-[10px] text-gray-600 mt-1 italic">Jika dipilih, biaya PL akan otomatis ditagihkan ke pelanggan saat checkout.</p>
                    </div>
                    <button type="submit" disabled={isPending} className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-black py-4 rounded-2xl mt-4 shadow-lg shadow-violet-600/20 active:scale-95 transition-all">
                        {isPending ? "Menyimpan..." : "Simpan Kategori"}
                    </button>
                </form>
            </Modal>

            {/* Admin PIN Modal */}
            <Modal 
                isOpen={pinModal.isOpen} 
                onClose={() => { setPinModal({ isOpen: false, pId: null }); setPin(""); setPinError(""); }}
                title="Admin Authorization"
            >
                <form onSubmit={handleConfirmRemove} className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm text-red-500 flex items-center gap-3">
                        <AlertCircle size={20} className="shrink-0" />
                        <p className="font-medium">Menghapus PL akan menghapus seluruh tagihan komisi terkait di room ini.</p>
                    </div>
                    
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Input Admin PIN</label>
                        <input 
                            type="password"
                            required
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            placeholder="••••••"
                            className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-white text-center text-2xl tracking-[0.5em] focus:border-red-500 outline-none transition-all font-mono"
                            autoFocus
                        />
                    </div>

                    {pinError && (
                        <p className="text-red-500 text-xs font-bold text-center animate-bounce">{pinError}</p>
                    )}

                    <div className="flex gap-3 pt-2">
                        <button 
                            type="button" 
                            onClick={() => { setPinModal({ isOpen: false, pId: null }); setPin(""); setPinError(""); }}
                            className="flex-1 py-4 bg-white/5 text-gray-400 font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-white/10 transition-all"
                        >
                            Batal
                        </button>
                        <button 
                            type="submit"
                            disabled={verifyingPin}
                            className="flex-1 py-4 bg-red-600 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-lg shadow-red-600/20 hover:bg-red-500 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            {verifyingPin ? (
                                <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin rounded-full"></div>
                            ) : (
                                <><ShieldCheck size={14} /> Otorisasi</>
                            )}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: any; label: string }) {
    return (
        <button
            onClick={onClick}
            className={`px-6 py-3 rounded-xl flex items-center gap-2 text-sm font-black transition-all active:scale-95 ${
                active 
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" 
                : "text-gray-500 hover:text-white hover:bg-white/5"
            }`}
        >
            {icon}
            {label}
        </button>
    );
}

function StatItem({ label, value, color = "text-white", icon }: { label: string; value: any; color?: string; icon: any }) {
    return (
        <div className="bg-[#0f0f13] p-5 rounded-3xl border border-white/5 shadow-xl relative overflow-hidden group">
            <div className="absolute top-2 right-2 opacity-5 text-white group-hover:scale-110 transition-transform">
                {icon}
            </div>
            <div className="text-[10px] font-black text-gray-600 uppercase tracking-[0.2em] mb-1">{label}</div>
            <div className={`text-xl font-mono font-black ${color}`}>{value}</div>
        </div>
    );
}
