"use client";

import { Plus, Edit, Trash2, Search, Tag, Percent, Calendar, Clock, ToggleLeft, ToggleRight, Box, CheckSquare, Building2, Mic2, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { upsertPromo, deletePromo } from "@/app/actions/discounts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function DiscountsClient({ initialPromos, products, roomTypes, branches = [] }: any) {
    const [promos, setPromos] = useState(initialPromos);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState<any>(null);
    const [deletingPromo, setDeletingPromo] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterType, setFilterType] = useState("all");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Sync state with server props
    useEffect(() => {
        setPromos(initialPromos);
    }, [initialPromos]);

    // State to track form type for conditional UI
    const [formType, setFormType] = useState("DISCOUNT");
    const [promoImageUrl, setPromoImageUrl] = useState("");
    const [promoCategory, setPromoCategory] = useState("PROMO");
    const [promoUploading, setPromoUploading] = useState(false);

    // Product Selector State
    // Stores { id, qty }
    const [selectedItems, setSelectedItems] = useState<{ id: number; qty: number }[]>([]);
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);
    const [productSearch, setProductSearch] = useState("");

    // Choice Selector State
    interface ChoiceGroup {
        id: string;
        category: string;
        maxQty: number;
        products: any[];
    }
    const [choiceGroups, setChoiceGroups] = useState<ChoiceGroup[]>([]);
    const [isChoiceSelectorOpen, setIsChoiceSelectorOpen] = useState(false);
    const [activeGroupIndex, setActiveGroupIndex] = useState<number | null>(null);
    const [choiceSearch, setChoiceSearch] = useState("");

    const filteredPromos = promos.filter((p: any) => {
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesType = filterType === "all" || p.type.toLowerCase() === filterType.toLowerCase();
        return matchesSearch && matchesType;
    });

    const togglePromo = (id: number) => {
        const p = promos.find((p: any) => p.id === id);
        if (!p) return;
        const updated = { ...p, active: !p.active };

        startTransition(async () => {
            await upsertPromo(updated);
            router.refresh();
        });
    };

    // When opening Modal, sync formType
    const handleOpenAdd = (promo?: any) => {
        setEditingPromo(promo || null);
        setFormType(promo?.type || "DISCOUNT");
        setPromoImageUrl(promo?.imageUrl || "");
        setPromoCategory(promo?.category || "PROMO");
        // Initialize selected items if editing
        if (promo && promo.packageItems) {
            try {
                const parsed = JSON.parse(promo.packageItems);
                // Handle migration from simple array of IDs to object array
                if (Array.isArray(parsed) && parsed.length > 0) {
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

        // Initialize choice items
        if (promo && promo.packageChoices) {
            try {
                const parsed = JSON.parse(promo.packageChoices);
                if (Array.isArray(parsed)) {
                    // New format: Array of groups
                    setChoiceGroups(parsed.map((g: any) => ({
                        id: Math.random().toString(36).substring(7),
                        category: g.category || g.name || "Pilihan",
                        maxQty: g.maxQty || g.qty || 1,
                        products: g.products || []
                    })));
                } else if (parsed && parsed.products) {
                    // Old format
                    setChoiceGroups([{
                        id: Math.random().toString(36).substring(7),
                        category: "Daftar Pilihan Utama",
                        maxQty: parsed.maxQty || 1,
                        products: parsed.products || []
                    }]);
                } else {
                    setChoiceGroups([]);
                }
            } catch (e) {
                setChoiceGroups([]);
            }
        } else {
            setChoiceGroups([]);
        }

        setIsAddOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const formData = new FormData(e.target as HTMLFormElement);

        // Manual extraction to handle multi-selects or JSON fields
        const type = formData.get("type") as string;
        const days = DAYS.filter(d => formData.get(`day_${d}`) === "on");

        const branchVal = formData.get("branchId") as string;

        const payload: any = {
            name: formData.get("name"),
            description: formData.get("description"),
            type: type,
            value: parseInt(formData.get("value") as string) || 0,
            startTime: formData.get("startTime"),
            endTime: formData.get("endTime"),
            days: JSON.stringify(days),
            active: true, // default active on create
            branchId: branchVal ? Number(branchVal) : null,
            category: promoCategory,
            imageUrl: promoImageUrl
        };

        if (editingPromo) {
            payload.id = editingPromo.id;
            payload.active = editingPromo.active; // preserve active state
        } else {
            // For new promos, default to active
        }

        if (type === 'PACKAGE' || type === 'FREEBIE') {
            payload.packageItems = JSON.stringify(selectedItems); // Fixed items
            
            // New: Package Choices (Array of Groups)
            payload.packageChoices = JSON.stringify(choiceGroups.map(g => ({
                category: g.category,
                maxQty: g.maxQty,
                products: g.products
            })));

            if (type === 'PACKAGE' || type === 'FREEBIE') {
                payload.packageRoomType = formData.get("packageRoomType");
                payload.packageDuration = parseInt(formData.get("packageDuration") as string) ?? 0;
                payload.numPLIncluded = parseInt(formData.get("numPLIncluded") as string) || 0;
            }
        }

        startTransition(async () => {
            await upsertPromo(payload);
            setIsAddOpen(false);
            setEditingPromo(null);
            router.refresh();
        });
    }

    return (
        <div className="max-w-5xl mx-auto">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Discount & Promo</h2>
                    <p className="text-gray-400">Kelola diskon, paket, dan promosi</p>
                </div>
                <button
                    onClick={() => handleOpenAdd()}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-violet-600/20 transition-all"
                >
                    <Plus size={20} /> Add Promo
                </button>
            </header>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-green-500/10 rounded-lg text-green-400"><Percent size={20} /></div>
                        <span className="text-gray-400 text-sm">Active Discounts</span>
                    </div>
                    <div className="text-2xl font-bold text-white">{promos.filter((p: any) => p.active && p.type === 'DISCOUNT').length}</div>
                </div>
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-violet-500/10 rounded-lg text-violet-400"><Tag size={20} /></div>
                        <span className="text-gray-400 text-sm">Active Packages</span>
                    </div>
                    <div className="text-2xl font-bold text-white">{promos.filter((p: any) => p.active && p.type === 'PACKAGE').length}</div>
                </div>
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400"><Calendar size={20} /></div>
                        <span className="text-gray-400 text-sm">Total Promos</span>
                    </div>
                    <div className="text-2xl font-bold text-white">{promos.length}</div>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 flex gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                    <input
                        type="text"
                        placeholder="Search promo..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 text-white rounded-lg focus:outline-none focus:border-violet-500"
                    />
                </div>
                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="px-4 py-2 border border-white/10 rounded-lg bg-[#111116] text-white focus:outline-none focus:border-violet-500"
                >
                    <option value="all">All Types</option>
                    <option value="DISCOUNT">Discount</option>
                    <option value="PACKAGE">Package</option>
                    <option value="FREEBIE">Freebie</option>
                </select>
            </div>

            {/* Promos List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPromos.map((promo: any) => (
                    <div key={promo.id} className={`bg-[#1a1a20] rounded-xl border shadow-sm p-5 transition-all ${promo.active ? 'border-white/10' : 'border-white/5 opacity-60'}`}>
                        <div className="flex items-start justify-between">
                            <div className="flex items-start gap-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${promo.type === 'DISCOUNT' ? 'bg-green-500/10 text-green-400' : promo.type === 'PACKAGE' ? 'bg-violet-500/10 text-violet-400' : 'bg-blue-500/10 text-blue-400'}`}>
                                    {promo.type === 'DISCOUNT' ? <Percent size={24} /> : <Tag size={24} />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                        <h3 className="font-bold text-white">{promo.name}</h3>
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${'bg-gray-500/20 text-gray-400'}`}>{promo.type}</span>
                                        {promo.branch ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                <Building2 size={10} />{promo.branch.name}
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-gray-500 border border-white/10">Global</span>
                                        )}
                                    </div>
                                    <p className="text-gray-400 text-sm mb-2 line-clamp-2">{promo.description}</p>
                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                                        {promo.type === 'DISCOUNT' && <span className="font-bold text-green-400">{promo.value}% OFF</span>}
                                        {promo.type === 'PACKAGE' && <span className="font-bold text-violet-400">Rp {promo.value.toLocaleString('id-ID')}</span>}
                                        {promo.startTime && <span className="flex items-center gap-1"><Clock size={12} /> {promo.startTime} - {promo.endTime}</span>}

                                        {/* Show Package Details */}
                                        {promo.type === 'PACKAGE' && (
                                            <div className="flex items-center gap-2 text-violet-300">
                                                <Box size={12} />
                                                <span>
                                                    {promo.packageRoomType || "Any Room"} 
                                                    {JSON.parse(promo.packageItems || '[]').length > 0 && ` + ${JSON.parse(promo.packageItems || '[]').length} Item(s)`}
                                                    {promo.numPLIncluded > 0 && ` + ${promo.numPLIncluded} PL`}
                                                    {promo.packageChoices && (() => {
                                                        try {
                                                            const parsed = JSON.parse(promo.packageChoices);
                                                            if (Array.isArray(parsed) && parsed.length > 0) {
                                                                const totalChoices = parsed.reduce((sum, g) => sum + (g.maxQty || 0), 0);
                                                                return totalChoices > 0 ? ` + Choice(${totalChoices})` : '';
                                                            } else if (parsed && parsed.maxQty > 0) {
                                                                return ` + Choice(${parsed.maxQty})`;
                                                            }
                                                        } catch(e) {}
                                                        return '';
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {promo.type === 'FREEBIE' && (
                                            <div className="flex items-center gap-2 text-blue-300">
                                                <CheckSquare size={12} />
                                                <span>
                                                    Free: {JSON.parse(promo.packageItems || '[]').length} Items
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                <button onClick={() => togglePromo(promo.id)} className={`p-2 rounded-lg transition-colors ${promo.active ? 'text-green-500 hover:bg-green-500/10' : 'text-gray-500 hover:bg-white/5'}`}>
                                    {promo.active ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                                </button>
                                <button
                                    onClick={() => handleOpenAdd(promo)}
                                    className="p-2 hover:bg-white/10 rounded text-gray-400 hover:text-white"
                                >
                                    <Edit size={18} />
                                </button>
                                <button
                                    onClick={() => setDeletingPromo(promo)}
                                    className="p-2 hover:bg-red-500/10 rounded text-gray-400 hover:text-red-500"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Add/Edit Promo Modal */}
            <Modal
                isOpen={isAddOpen}
                onClose={() => { setIsAddOpen(false); setEditingPromo(null); }}
                title={editingPromo ? "Edit Promo" : "Add New Promo"}
            >
                <form className="space-y-4" onSubmit={handleSave}>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Promo Name</label>
                        <input
                            name="name"
                            required
                            type="text"
                            defaultValue={editingPromo?.name}
                            placeholder="e.g. Happy Hour"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Type</label>
                            <select
                                name="type"
                                value={formType}
                                onChange={(e) => setFormType(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="DISCOUNT">Discount (%)</option>
                                <option value="PACKAGE">Package (Fixed Price)</option>
                                <option value="FREEBIE">Freebie (Free Items)</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Value (Amount/%/Price)</label>
                            <input
                                name="value"
                                required
                                type="number"
                                defaultValue={editingPromo?.value}
                                placeholder="0"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Branch (Opsional)</label>
                            <select
                                name="branchId"
                                defaultValue={editingPromo?.branchId?.toString() || ""}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="">Global (Semua Cabang)</option>
                                {branches.map((b: any) => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400 flex items-center gap-1.5">
                                <Mic2 size={14} className="text-violet-400" /> PL Gratis Included
                            </label>
                            <input
                                name="numPLIncluded"
                                type="number"
                                min="0"
                                defaultValue={editingPromo?.numPLIncluded || 0}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Description</label>
                        <input
                            name="description"
                            type="text"
                            defaultValue={editingPromo?.description}
                            placeholder="Describe the promo..."
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Category</label>
                            <div className="relative">
                                <input
                                    list="promo-categories"
                                    value={promoCategory}
                                    onChange={(e) => setPromoCategory(e.target.value)}
                                    placeholder="e.g. FOOD, DRINK, PAKET"
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                />
                                <datalist id="promo-categories">
                                    <option value="PROMO" />
                                    <option value="PAKET" />
                                    {Array.from(new Set(products.map((p: any) => p.category))).map((cat: any) => (
                                        <option key={cat} value={cat} />
                                    ))}
                                </datalist>
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                    {Array.from(new Set([
                                        "PROMO", 
                                        "PAKET", 
                                        ...promos.map((p: any) => p.category),
                                        ...products.map((p: any) => p.category)
                                    ].filter(Boolean))).slice(0, 12).map((cat: any) => (
                                        <button 
                                            type="button"
                                            key={cat}
                                            onClick={() => setPromoCategory(cat)}
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all ${promoCategory === cat ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20' : 'bg-white/5 border-white/10 text-gray-500 hover:text-white hover:bg-white/10'}`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Promo Image</label>
                            <div className="flex gap-2">
                                <input
                                    value={promoImageUrl}
                                    onChange={(e) => setPromoImageUrl(e.target.value)}
                                    placeholder="URL or Upload ->"
                                    className="flex-1 bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-sm"
                                />
                                <label className="cursor-pointer bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 flex items-center justify-center transition-all">
                                    <input 
                                        type="file" 
                                        className="hidden" 
                                        accept="image/*"
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            setPromoUploading(true);
                                            const formData = new FormData();
                                            formData.append("file", file);
                                            try {
                                                const res = await fetch("/api/upload/promo", { method: "POST", body: formData });
                                                const data = await res.json();
                                                if (data.success) setPromoImageUrl(data.path);
                                                else alert(data.error || "Upload failed");
                                            } catch (err) {
                                                alert("Error uploading file");
                                            } finally {
                                                setPromoUploading(false);
                                            }
                                        }}
                                    />
                                    {promoUploading ? <Loader2 size={18} className="animate-spin text-violet-500" /> : <Upload size={18} className="text-gray-400" />}
                                </label>
                            </div>
                        </div>
                    </div>
                    {promoImageUrl && (
                        <div className="w-20 h-20 rounded-lg overflow-hidden border border-white/10 bg-white/5 relative group">
                            <img src={promoImageUrl} alt="Preview" className="w-full h-full object-cover" />
                            <button type="button" onClick={() => setPromoImageUrl("")} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Trash2 size={10} />
                            </button>
                        </div>
                    )}

                    {/* Time & Days */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Start Time</label>
                            <input
                                name="startTime"
                                type="time"
                                defaultValue={editingPromo?.startTime}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">End Time</label>
                            <input
                                name="endTime"
                                type="time"
                                defaultValue={editingPromo?.endTime}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Active Days</label>
                        <div className="flex gap-2 flex-wrap">
                            {DAYS.map(day => {
                                const isChecked = editingPromo ? JSON.parse(editingPromo.days || '[]').includes(day) : true;
                                return (
                                    <label key={day} className="flex items-center gap-2 bg-[#1a1a20] px-3 py-2 rounded-lg border border-white/10 cursor-pointer">
                                        <input type="checkbox" name={`day_${day}`} defaultChecked={isChecked} />
                                        <span className="text-xs font-bold text-white">{day}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    {/* Conditional Fields for Packages/Freebies */}
                    {formType !== 'DISCOUNT' && (
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 space-y-4">
                            <h4 className="font-bold text-white flex items-center gap-2">
                                <Box size={16} className="text-violet-500" />
                                {formType === 'PACKAGE' ? 'Package Contents' : 'Free Items Config'}
                            </h4>

                            {formType === 'PACKAGE' && (
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="col-span-2 space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Included Room Type</label>
                                        <select
                                            name="packageRoomType"
                                            defaultValue={editingPromo?.packageRoomType || ""}
                                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                        >
                                            <option value="">-- Any Room --</option>
                                            {roomTypes.map((rt: any) => (
                                                <option key={rt.id} value={rt.name}>{rt.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Duration (Hours)</label>
                                        <input
                                            name="packageDuration"
                                            type="number"
                                            min="0"
                                            defaultValue={editingPromo?.packageDuration ?? 0}
                                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">
                                    {formType === 'PACKAGE' ? 'Included Items (Free with Package)' : 'Select Free Items'}
                                </label>
                                <div className="bg-[#111116] border border-white/10 rounded-xl p-4">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-sm text-gray-400">
                                            {selectedItems.length} items selected
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setIsSelectorOpen(true)}
                                            className="px-4 py-2 bg-violet-600/20 hover:bg-violet-600/30 text-violet-400 rounded-lg text-sm font-bold transition-colors"
                                        >
                                            Manage Items
                                        </button>
                                    </div>

                                    {/* Preview of selected items */}
                                    <div className="flex flex-wrap gap-2">
                                        {selectedItems.length > 0 ? (
                                            selectedItems.slice(0, 5).map(item => {
                                                const p = products.find((prod: any) => prod.id === item.id);
                                                return p ? (
                                                    <span key={item.id} className="px-2 py-1 bg-white/5 rounded text-xs text-gray-300 border border-white/5">
                                                        {item.qty}x {p.name}
                                                    </span>
                                                ) : null;
                                            })
                                        ) : (
                                            <span className="text-xs text-gray-600 italic">No items selected</span>
                                        )}
                                        {selectedItems.length > 5 && (
                                            <span className="px-2 py-1 text-xs text-gray-500">+{selectedItems.length - 5} more</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* New: Package Choices Configuration */}
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">
                                    Grup Item Pilihan (Customer pilih saat check-in)
                                </label>
                                <div className="bg-[#111116] border border-white/10 rounded-xl p-4 space-y-4">
                                    {choiceGroups.map((group, index) => (
                                        <div key={group.id} className="p-4 bg-[#1a1a20] rounded-lg border border-white/5 space-y-3 relative">
                                            <button type="button" onClick={() => {
                                                setChoiceGroups(choiceGroups.filter((_, i) => i !== index));
                                                if (activeGroupIndex === index) setActiveGroupIndex(null);
                                            }} className="absolute top-2 right-2 p-1 text-gray-500 hover:text-red-500 transition-colors rounded">
                                                <Trash2 size={16} />
                                            </button>
                                            <div className="grid grid-cols-2 gap-4 pr-6">
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-gray-500 uppercase">Nama Grup (misal: Snack)</label>
                                                    <input 
                                                        value={group.category}
                                                        onChange={(e) => {
                                                            const newGroups = [...choiceGroups];
                                                            newGroups[index].category = e.target.value;
                                                            setChoiceGroups(newGroups);
                                                        }}
                                                        type="text" 
                                                        className="w-full bg-[#111116] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-violet-500"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-gray-500 uppercase">Max Kuantitas Pilih</label>
                                                    <input 
                                                        value={group.maxQty}
                                                        onChange={(e) => {
                                                            const newGroups = [...choiceGroups];
                                                            newGroups[index].maxQty = parseInt(e.target.value) || 0;
                                                            setChoiceGroups(newGroups);
                                                        }}
                                                        type="number" 
                                                        className="w-full bg-[#111116] border border-white/10 rounded-lg p-2 text-white outline-none focus:border-violet-500"
                                                    />
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveGroupIndex(index);
                                                        setIsChoiceSelectorOpen(true);
                                                    }}
                                                    className="px-4 py-2 bg-violet-600/20 hover:bg-violet-600/30 text-violet-400 rounded-lg text-sm font-bold transition-colors"
                                                >
                                                    Kelola Produk di Grup Ini
                                                </button>
                                            </div>
                                            
                                            {/* Choice Items Preview */}
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                {group.products.length > 0 ? (
                                                    group.products.map((item: any) => (
                                                        <span key={item.id} className="px-2 py-1 bg-violet-500/10 rounded text-xs text-violet-300 border border-violet-500/20 flex items-center gap-1">
                                                            {item.name}
                                                            <button type="button" onClick={() => {
                                                                const newGroups = [...choiceGroups];
                                                                newGroups[index].products = newGroups[index].products.filter((i: any) => i.id !== item.id);
                                                                setChoiceGroups(newGroups);
                                                            }} className="hover:text-white">×</button>
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="text-xs text-gray-600 italic">Belum ada produk di grup ini</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                    
                                    <button
                                        type="button"
                                        onClick={() => setChoiceGroups([...choiceGroups, { id: Math.random().toString(36).substring(7), category: "Grup Baru", maxQty: 1, products: [] }])}
                                        className="w-full py-3 border-2 border-dashed border-white/10 text-gray-400 hover:text-white hover:border-white/20 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                                    >
                                        <Plus size={16} /> Tambah Grup Pilihan
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50">
                            {isPending ? "Saving..." : "Save Promo"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={!!deletingPromo}
                onClose={() => setDeletingPromo(null)}
                title="Delete Promo"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            You are about to delete promo <span className="font-bold text-white">{deletingPromo?.name}</span>.
                            This action cannot be undone.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingPromo(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            disabled={isPending}
                            onClick={() => {
                                startTransition(async () => {
                                    await deletePromo(deletingPromo.id);
                                    setDeletingPromo(null);
                                    router.refresh();
                                });
                            }}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-600/20"
                        >
                            {isPending ? "Deleting..." : "Delete Promo"}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Product Selector Modal */}
            <Modal
                isOpen={isSelectorOpen}
                onClose={() => setIsSelectorOpen(false)}
                title="Select Products"
            >
                <div className="space-y-4">
                    {/* Search Bar */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input
                            type="text"
                            placeholder="Search products..."
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-[#111116] border border-white/10 text-white rounded-xl focus:outline-none focus:border-violet-500"
                            autoFocus
                        />
                    </div>

                    <div className="h-[400px] overflow-y-auto custom-scrollbar space-y-2 pr-2">
                        {products
                            .filter((p: any) => p.name.toLowerCase().includes(productSearch.toLowerCase()))
                            .map((p: any) => {
                                const selectedItem = selectedItems.find(item => item.id === p.id);
                                const isSelected = !!selectedItem;

                                return (
                                    <div
                                        key={p.id}
                                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${isSelected ? 'bg-violet-500/10 border-violet-500/50' : 'bg-[#111116] border-white/5 hover:border-white/20'}`}
                                    >
                                        <div
                                            className="flex items-center gap-3 flex-1 cursor-pointer"
                                            onClick={() => {
                                                if (!isSelected) {
                                                    setSelectedItems(prev => [...prev, { id: p.id, qty: 1 }]);
                                                }
                                            }}
                                        >
                                            <div className={`w-5 h-5 rounded border flex items-center justify-center ${isSelected ? 'bg-violet-500 border-violet-500' : 'border-gray-600'}`}>
                                                {isSelected && <CheckSquare size={14} className="text-white" />}
                                            </div>
                                            <div>
                                                <div className="font-bold text-white max-w-[200px] truncate">{p.name}</div>
                                                <div className="text-xs text-gray-400">Rp {p.price.toLocaleString()}</div>
                                            </div>
                                        </div>

                                        {isSelected && (
                                            <div className="flex items-center gap-3 bg-[#0a0a0c] rounded-lg p-1 border border-white/10">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (selectedItem.qty > 1) {
                                                            setSelectedItems(prev => prev.map(i => i.id === p.id ? { ...i, qty: i.qty - 1 } : i));
                                                        } else {
                                                            setSelectedItems(prev => prev.filter(i => i.id !== p.id));
                                                        }
                                                    }}
                                                    className="w-6 h-6 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded text-gray-400 hover:text-white"
                                                >
                                                    -
                                                </button>
                                                <span className="text-xs font-bold text-white w-4 text-center">{selectedItem.qty}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedItems(prev => prev.map(i => i.id === p.id ? { ...i, qty: i.qty + 1 } : i));
                                                    }}
                                                    className="w-6 h-6 flex items-center justify-center bg-violet-600 hover:bg-violet-700 rounded text-white"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        {products.filter((p: any) => p.name.toLowerCase().includes(productSearch.toLowerCase())).length === 0 && (
                            <div className="text-center py-10 text-gray-500">
                                No products found matching "{productSearch}"
                            </div>
                        )}
                    </div>

                    <div className="pt-2 border-t border-white/10 flex justify-between items-center">
                        <span className="text-gray-400 text-sm">{selectedItems.length} items selected</span>
                        <button
                            onClick={() => setIsSelectorOpen(false)}
                            className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-2 rounded-xl font-bold"
                        >
                            Done
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Choice Product Selector Modal */}
            <Modal
                isOpen={isChoiceSelectorOpen}
                onClose={() => setIsChoiceSelectorOpen(false)}
                title="Pilih Daftar Produk untuk Paket"
            >
                <div className="space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input
                            type="text"
                            placeholder="Cari produk..."
                            value={choiceSearch}
                            onChange={(e) => setChoiceSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-[#111116] border border-white/10 text-white rounded-xl focus:outline-none focus:border-violet-500"
                            autoFocus
                        />
                    </div>

                    <div className="h-[400px] overflow-y-auto custom-scrollbar space-y-2 pr-2">
                        {products
                            .filter((p: any) => p.name.toLowerCase().includes(choiceSearch.toLowerCase()))
                            .map((p: any) => {
                                const activeGroup = activeGroupIndex !== null ? choiceGroups[activeGroupIndex] : null;
                                const isSelected = activeGroup && activeGroup.products ? activeGroup.products.some((item: any) => item.id === p.id) : false;

                                return (
                                    <div
                                        key={p.id}
                                        onClick={() => {
                                            if (activeGroupIndex === null) return;
                                            const newGroups = [...choiceGroups];
                                            if (isSelected) {
                                                newGroups[activeGroupIndex].products = newGroups[activeGroupIndex].products.filter((i: any) => i.id !== p.id);
                                            } else {
                                                newGroups[activeGroupIndex].products.push({ id: p.id, name: p.name, price: p.price });
                                            }
                                            setChoiceGroups(newGroups);
                                        }}
                                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${isSelected ? 'bg-violet-500/10 border-violet-500/50' : 'bg-[#111116] border-white/5 hover:border-white/20'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-5 h-5 rounded border flex items-center justify-center ${isSelected ? 'bg-violet-500 border-violet-500' : 'border-gray-600'}`}>
                                                {isSelected && <CheckSquare size={14} className="text-white" />}
                                            </div>
                                            <div>
                                                <div className="font-bold text-white">{p.name}</div>
                                                <div className="text-xs text-gray-400">Rp {p.price.toLocaleString()}</div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                    </div>

                    <div className="pt-2 border-t border-white/10 flex justify-between items-center">
                        <span className="text-gray-400 text-sm">
                            {(activeGroupIndex !== null && choiceGroups[activeGroupIndex] && choiceGroups[activeGroupIndex].products) ? choiceGroups[activeGroupIndex].products.length : 0} produk terpilih
                        </span>
                        <button
                            onClick={() => setIsChoiceSelectorOpen(false)}
                            className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-2 rounded-xl font-bold"
                        >
                            Selesai
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
