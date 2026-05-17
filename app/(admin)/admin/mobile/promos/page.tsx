"use client";

import { useState, useTransition, useEffect } from "react";
import { 
    Search, Plus, Edit, Trash2, Tag, Percent, 
    Calendar, Clock, ToggleLeft, ToggleRight, 
    Box, CheckSquare, X, Info, Building2
} from "lucide-react";
import { getPromos, upsertPromo, deletePromo } from "@/app/actions/discounts";
import { getInventoryItems } from "@/app/actions/inventory";
import { getRoomTypes } from "@/app/actions/rooms";
import { getBranches } from "@/app/actions/organization";
import Modal from "@/components/ui/Modal";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TYPES = ["all", "DISCOUNT", "PACKAGE", "FREEBIE"];
const TYPE_LABELS: Record<string, string> = { all: "Semua", DISCOUNT: "Diskon", PACKAGE: "Paket", FREEBIE: "Gratis" };

export default function MobilePromosPage() {
    const [promos, setPromos] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [roomTypes, setRoomTypes] = useState<any[]>([]);
    const [branches, setBranches] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterType, setFilterType] = useState("all");
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState<any>(null);
    const [deletingPromo, setDeletingPromo] = useState<any>(null);
    const [isPending, startTransition] = useTransition();

    // Form states
    const [formType, setFormType] = useState("DISCOUNT");
    const [selectedItems, setSelectedItems] = useState<{ id: number; qty: number }[]>([]);
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);
    const [productSearch, setProductSearch] = useState("");

    const loadData = async () => {
        const pList = await getPromos();
        setPromos(pList);
        
        const prodList = await getInventoryItems();
        setProducts(prodList);

        const rtList = await getRoomTypes();
        setRoomTypes(rtList);

        const brList = await getBranches();
        setBranches(brList);
    };

    useEffect(() => {
        loadData();
    }, []);

    // Stats
    const activeDiscounts = promos.filter(p => p.active && p.type === 'DISCOUNT').length;
    const activePackages = promos.filter(p => p.active && p.type === 'PACKAGE').length;
    const totalPromos = promos.length;

    const filteredPromos = promos.filter((p: any) => {
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesType = filterType === "all" || p.type === filterType;
        return matchesSearch && matchesType;
    });

    const handleToggle = (id: number) => {
        const p = promos.find(item => item.id === id);
        if (!p) return;
        const updated = { ...p, active: !p.active };

        startTransition(async () => {
            await upsertPromo(updated);
            setPromos(promos.map(item => item.id === id ? updated : item));
        });
    };

    const handleOpenAdd = (promo?: any) => {
        setEditingPromo(promo || null);
        setFormType(promo?.type || "DISCOUNT");
        
        if (promo?.packageItems) {
            try {
                const parsed = JSON.parse(promo.packageItems);
                if (Array.isArray(parsed)) {
                    if (typeof parsed[0] === 'number') {
                        setSelectedItems(parsed.map((id: number) => ({ id, qty: 1 })));
                    } else {
                        setSelectedItems(parsed);
                    }
                } else {
                    setSelectedItems([]);
                }
            } catch (e) {
                setSelectedItems([]);
            }
        } else {
            setSelectedItems([]);
        }
        setIsAddOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const formData = new FormData(e.target as HTMLFormElement);
        
        const days = DAYS.filter(d => formData.get(`day_${d}`) === "on");
        
        const branchVal = formData.get("branchId") as string;

        const payload: any = {
            name: formData.get("name"),
            description: formData.get("description"),
            type: formType,
            value: parseInt(formData.get("value") as string) || 0,
            startTime: formData.get("startTime"),
            endTime: formData.get("endTime"),
            days: JSON.stringify(days),
            active: editingPromo ? editingPromo.active : true,
            branchId: branchVal ? Number(branchVal) : null
        };

        if (editingPromo) payload.id = editingPromo.id;

        if (formType === 'PACKAGE') {
            payload.packageRoomType = formData.get("packageRoomType");
            payload.packageDuration = parseInt(formData.get("packageDuration") as string) || 1;
            payload.packageItems = JSON.stringify(selectedItems);
        } else if (formType === 'FREEBIE') {
            payload.packageItems = JSON.stringify(selectedItems);
        }

        startTransition(async () => {
            await upsertPromo(payload);
            setIsAddOpen(false);
            setEditingPromo(null);
            loadData();
        });
    };

    const handleDelete = async () => {
        if (!deletingPromo) return;
        startTransition(async () => {
            await deletePromo(deletingPromo.id);
            setDeletingPromo(null);
            loadData();
        });
    };

    return (
        <div className="space-y-4">
            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-green-500/10 rounded-lg text-green-400"><Percent size={14} /></div>
                    </div>
                    <div className="text-lg font-bold text-white">{activeDiscounts}</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Diskon Aktif</div>
                </div>
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-violet-500/10 rounded-lg text-violet-400"><Tag size={14} /></div>
                    </div>
                    <div className="text-lg font-bold text-white">{activePackages}</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Paket Aktif</div>
                </div>
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-blue-500/10 rounded-lg text-blue-400"><Calendar size={14} /></div>
                    </div>
                    <div className="text-lg font-bold text-white">{totalPromos}</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Total Promo</div>
                </div>
            </div>

            {/* Header / Search */}
            <div className="flex gap-2">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        type="text" 
                        placeholder="Cari Promo..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-[#111116] border border-white/5 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-violet-500 transition-colors"
                    />
                </div>
                <button 
                    onClick={() => handleOpenAdd()}
                    className="p-3 bg-violet-600 rounded-2xl shadow-lg shadow-violet-600/20 active:scale-95 transition-all text-white"
                >
                    <Plus size={20} />
                </button>
            </div>

            {/* Type Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {TYPES.map(type => (
                    <button
                        key={type}
                        onClick={() => setFilterType(type)}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all active:scale-95 ${
                            filterType === type 
                                ? type === "DISCOUNT" ? "bg-green-500/20 text-green-400 border border-green-500/30"
                                : type === "PACKAGE" ? "bg-violet-500/20 text-violet-400 border border-violet-500/30"
                                : type === "FREEBIE" ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                : "bg-violet-600 text-white shadow-lg shadow-violet-600/20"
                                : "bg-white/5 text-gray-500 border border-white/5"
                        }`}
                    >
                        {TYPE_LABELS[type]}
                    </button>
                ))}
            </div>

            {/* List */}
            <div className="space-y-3">
                {filteredPromos.map((p) => (
                    <div key={p.id} className={`bg-[#111116] border p-4 rounded-3xl transition-all ${p.active ? 'border-white/5 opacity-100' : 'border-white/5 opacity-50'}`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${p.type === 'DISCOUNT' ? 'bg-green-500/10 text-green-400' : p.type === 'PACKAGE' ? 'bg-violet-500/10 text-violet-400' : 'bg-blue-500/10 text-blue-400'}`}>
                                    {p.type === 'DISCOUNT' ? <Percent size={20} /> : <Tag size={20} />}
                                </div>
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-bold text-white text-sm">{p.name}</h4>
                                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full border ${p.type === 'DISCOUNT' ? 'border-green-500/30 text-green-500 bg-green-500/5' : p.type === 'PACKAGE' ? 'border-violet-500/30 text-violet-500 bg-violet-500/5' : 'border-blue-500/30 text-blue-500 bg-blue-500/5'}`}>
                                            {p.type}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-gray-500 line-clamp-1">{p.description || "Tidak ada deskripsi"}</p>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 opacity-70">
                                        <div className="flex items-center gap-1 text-[10px] text-gray-400">
                                            <Calendar size={10} /> 
                                            {JSON.parse(p.days || '[]').length === 7 ? "Setiap Hari" : JSON.parse(p.days || '[]').join(", ")}
                                        </div>
                                        {p.startTime && (
                                            <div className="flex items-center gap-1 text-[10px] text-gray-400">
                                                <Clock size={10} /> {p.startTime}-{p.endTime}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                                <button 
                                    onClick={() => handleToggle(p.id)}
                                    className={`p-1.5 rounded-lg transition-colors ${p.active ? 'text-green-500 bg-green-500/10' : 'text-gray-500 bg-white/5'}`}
                                >
                                    {p.active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                                </button>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => handleOpenAdd(p)} className="p-2 text-gray-600 hover:text-white"><Edit size={14} /></button>
                                    <button onClick={() => setDeletingPromo(p)} className="p-2 text-gray-600 hover:text-red-500"><Trash2 size={14} /></button>
                                </div>
                            </div>
                        </div>

                        {/* Value visualization for Package */}
                        {p.type === 'PACKAGE' && (
                            <div className="mt-3 p-3 bg-white/5 rounded-2xl border border-white/5 flex items-center justify-between">
                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Isi Paket</div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-violet-300 bg-violet-500/10 px-2 py-0.5 rounded-full font-bold">
                                         {JSON.parse(p.packageItems || '[]').length} Item
                                    </span>
                                    <span className="text-[11px] font-bold text-white font-mono">
                                        Rp {p.value.toLocaleString("id-ID")}
                                    </span>
                                </div>
                            </div>
                        )}
                        {p.type === 'FREEBIE' && (
                            <div className="mt-3 p-3 bg-blue-500/5 rounded-2xl border border-blue-500/10 flex items-center justify-between">
                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Barang Gratis</div>
                                <span className="text-[10px] text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                    <CheckSquare size={10} /> {JSON.parse(p.packageItems || '[]').length} Item
                                </span>
                            </div>
                        )}
                        {p.type === 'DISCOUNT' && (
                             <div className="mt-2 text-right">
                                <span className="text-xl font-black text-green-500/80 italic tracking-tighter">{p.value}% OFF</span>
                             </div>
                        )}
                    </div>
                ))}

                {filteredPromos.length === 0 && (
                    <div className="text-center py-10 opacity-40">
                         <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                             <Tag size={32} />
                         </div>
                         <p className="text-sm font-medium">Belum ada promo{filterType !== "all" ? ` tipe ${TYPE_LABELS[filterType]}` : ""}</p>
                    </div>
                )}
            </div>

            {/* Add/Edit Modal */}
            <Modal
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                title={editingPromo ? "Edit Promo" : "Promo Baru"}
                footer={
                    <div className="flex gap-3">
                        <button type="button" onClick={() => setIsAddOpen(false)} className="flex-1 py-4 text-gray-400 font-bold">Batal</button>
                        <button 
                            form="promo-form"
                            type="submit" 
                            disabled={isPending} 
                            className="flex-[2] py-4 bg-violet-600 rounded-2xl text-white font-bold shadow-lg shadow-violet-600/20 active:scale-95 transition-all outline-none"
                        >
                            {isPending ? "Menyimpan..." : "Simpan Promo"}
                        </button>
                    </div>
                }
            >
                <form id="promo-form" className="space-y-6" onSubmit={handleSave}>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-500 uppercase ml-1">Nama Promo</label>
                            <input name="name" defaultValue={editingPromo?.name} type="text" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none" placeholder="e.g. Happy Hour" required />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Tipe</label>
                                <select 
                                    name="type" 
                                    value={formType}
                                    onChange={(e) => setFormType(e.target.value)}
                                    className="w-full bg-[#1a1a20] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none text-sm"
                                >
                                    <option value="DISCOUNT">Discount (%)</option>
                                    <option value="PACKAGE">Package (Harga Tetap)</option>
                                    <option value="FREEBIE">Freebie (Barang Gratis)</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">
                                    {formType === 'DISCOUNT' ? 'Nilai (%)' : 'Harga Paket (Rp)'}
                                </label>
                                <input name="value" defaultValue={editingPromo?.value} type="number" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-mono font-bold focus:border-violet-500 outline-none" placeholder="0" required />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-500 uppercase ml-1">Deskripsi</label>
                            <textarea name="description" defaultValue={editingPromo?.description} className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none text-sm min-h-[80px]" placeholder="Penjelasan promo..." />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-500 uppercase ml-1 flex items-center gap-1.5">
                                <Building2 size={12} className="text-violet-400" /> Cabang
                            </label>
                            <select
                                name="branchId"
                                defaultValue={editingPromo?.branchId?.toString() || ""}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none text-sm"
                            >
                                <option value="">Global (Semua Cabang)</option>
                                {branches.map((b: any) => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Time & Schedule */}
                    <div className="bg-white/5 p-5 rounded-[2rem] border border-white/5 space-y-4">
                        <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Clock size={14} className="text-amber-500" />
                            Jadwal Aktif
                        </h4>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-400">Jam Mulai</label>
                                <input name="startTime" type="time" defaultValue={editingPromo?.startTime} className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:border-violet-500 outline-none" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-400">Jam Selesai</label>
                                <input name="endTime" type="time" defaultValue={editingPromo?.endTime} className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:border-violet-500 outline-none" />
                            </div>
                        </div>

                        <div className="space-y-1.5 pt-2">
                             <label className="text-xs font-bold text-gray-400 ml-1">Hari Aktif</label>
                             <div className="flex flex-wrap gap-2">
                                {DAYS.map(day => {
                                    const isChecked = editingPromo ? JSON.parse(editingPromo.days || '[]').includes(day) : true;
                                    return (
                                        <label key={day} className="flex-1 min-w-[60px]">
                                            <input type="checkbox" name={`day_${day}`} defaultChecked={isChecked} className="sr-only peer" />
                                            <div className="p-2 border border-white/5 bg-black/20 rounded-xl text-center text-[10px] font-bold text-gray-500 peer-checked:bg-violet-600 peer-checked:text-white peer-checked:border-violet-500 transition-all active:scale-95 cursor-pointer">
                                                {day}
                                            </div>
                                        </label>
                                    );
                                })}
                             </div>
                        </div>
                    </div>

                    {/* Package Contents / Items List */}
                    {formType !== 'DISCOUNT' && (
                        <div className="bg-violet-500/5 p-5 rounded-[2rem] border border-violet-500/10 space-y-4">
                             <div className="flex items-center justify-between">
                                <h4 className="text-[10px] font-bold text-violet-400 uppercase tracking-widest flex items-center gap-2">
                                    <Box size={14} />
                                    {formType === 'PACKAGE' ? 'Isi Paket' : 'Barang Gratis'}
                                </h4>
                                <button 
                                    type="button"
                                    onClick={() => setIsSelectorOpen(true)}
                                    className="p-2 bg-violet-600/20 text-violet-400 rounded-xl hover:bg-violet-600/30 transition-all font-bold text-[10px] uppercase tracking-wider"
                                >
                                    Pilih Produk
                                </button>
                             </div>

                             {formType === 'PACKAGE' && (
                                <div className="grid grid-cols-2 gap-3 pb-2">
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-bold text-gray-500 uppercase ml-1">Tipe Ruangan</label>
                                        <select name="packageRoomType" defaultValue={editingPromo?.packageRoomType || ""} className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white text-xs outline-none">
                                            <option value="">-- Semua --</option>
                                            {roomTypes.map(rt => <option key={rt.id} value={rt.name}>{rt.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-bold text-gray-500 uppercase ml-1">Durasi (Jam)</label>
                                        <input name="packageDuration" type="number" defaultValue={editingPromo?.packageDuration || 1} className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white font-mono text-xs outline-none" />
                                    </div>
                                </div>
                             )}

                             <div className="space-y-2">
                                {selectedItems.length > 0 ? (
                                    <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                                        {selectedItems.map(item => {
                                            const p = products.find(prod => prod.id === item.id);
                                            return (
                                                <div key={item.id} className="flex items-center justify-between p-3 bg-white/5 rounded-2xl border border-white/5">
                                                    <span className="text-xs font-bold text-white truncate max-w-[120px]">{p?.name || "Unknown"}</span>
                                                    <div className="flex items-center gap-3">
                                                         <button 
                                                            type="button" 
                                                            onClick={() => setSelectedItems(prev => prev.map(i => i.id === item.id ? { ...i, qty: Math.max(1, i.qty - 1) } : i))}
                                                            className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center text-gray-400"
                                                        >-</button>
                                                        <span className="text-xs font-mono font-bold text-violet-400">{item.qty}</span>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setSelectedItems(prev => prev.map(i => i.id === item.id ? { ...i, qty: i.qty + 1 } : i))}
                                                            className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center text-gray-400"
                                                        >+</button>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setSelectedItems(prev => prev.filter(i => i.id !== item.id))}
                                                            className="ml-2 text-red-500 opacity-50 hover:opacity-100"
                                                        ><X size={14} /></button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-6 border border-dashed border-white/10 rounded-2xl">
                                        <p className="text-[10px] text-gray-600 font-bold uppercase">Pilih produk untuk isi paket</p>
                                    </div>
                                )}
                             </div>
                        </div>
                    )}
                </form>
            </Modal>

            {/* Product Selector Modal (Sub-modal) */}
            <Modal
                isOpen={isSelectorOpen}
                onClose={() => setIsSelectorOpen(false)}
                title="Pilih Produk"
                maxWidth="max-w-md"
                footer={
                    <button 
                        onClick={() => setIsSelectorOpen(false)}
                        className="w-full py-4 bg-violet-600 rounded-2xl text-white font-bold"
                    >
                        Selesai
                    </button>
                }
            >
                <div className="space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                        <input 
                            type="text" 
                            placeholder="Cari Produk..." 
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm focus:border-violet-500 outline-none"
                        />
                    </div>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        {products
                            .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()))
                            .map(p => {
                                const isSelected = selectedItems.some(i => i.id === p.id);
                                return (
                                    <button
                                        key={p.id}
                                        onClick={() => {
                                            if (isSelected) {
                                                setSelectedItems(prev => prev.filter(i => i.id !== p.id));
                                            } else {
                                                setSelectedItems(prev => [...prev, { id: p.id, qty: 1 }]);
                                            }
                                        }}
                                        className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all ${isSelected ? 'bg-violet-600/20 border-violet-500' : 'bg-white/5 border-white/5 active:bg-white/10'}`}
                                    >
                                        <div className="text-left">
                                            <div className="text-xs font-bold text-white">{p.name}</div>
                                            <div className="text-[10px] text-gray-500 uppercase">{p.category}</div>
                                        </div>
                                        {isSelected && <CheckSquare className="text-violet-500" size={18} />}
                                    </button>
                                );
                            })}
                    </div>
                </div>
            </Modal>

            {/* Delete Modal */}
            <Modal isOpen={!!deletingPromo} onClose={() => setDeletingPromo(null)} title="Hapus Promo">
                <div className="text-center py-4 space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <p className="text-gray-400 text-sm">Hapus promo <span className="text-white font-bold">{deletingPromo?.name}</span>? Tindakan ini tidak bisa dibatalkan.</p>
                    <div className="flex gap-3 pt-2">
                        <button onClick={() => setDeletingPromo(null)} className="flex-1 py-3 text-gray-400 font-bold">Batal</button>
                        <button onClick={handleDelete} className="flex-[2] py-3 bg-red-600 rounded-xl text-white font-bold">{isPending ? "Menghapus..." : "Hapus Sekarang"}</button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
