"use client";

import { useState, useTransition, useEffect } from "react";
import { 
    Search, Plus, Edit, Store, DollarSign, Package, 
    X, Check, Printer, Eye, EyeOff, Info, LayoutGrid,
    Trash2, AlertTriangle, TrendingDown, Infinity,
    ArrowUpRight, Filter, GitBranch, ChevronDown
} from "lucide-react";
import { 
    createInventoryItem, updateInventoryItem, deleteInventoryItem,
    restockItem, toggleShowInCashier, 
    getProductRecipes, upsertRecipe, deleteRecipe,
    updateProductBranchPrices, getInventoryItems
} from "@/app/actions/inventory";
import { getPrinters } from "@/app/actions/printers";
import { getBranches } from "@/app/actions/organization";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Modal from "@/components/ui/Modal";

const CATEGORIES = ["BEVERAGE", "FOOD", "SNACK", "CIGARETTE", "SERVICE", "EQUIPMENT", "OTHER"];

export default function MobileInventoryPage() {
    const [inventory, setInventory] = useState<any[]>([]);
    const [printers, setPrinters] = useState<any[]>([]);
    const [branches, setBranches] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");
    const [showLowStock, setShowLowStock] = useState(false);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
    const [itemType, setItemType] = useState<"Stock" | "Service">("Stock");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Restock Modal
    const [isRestockOpen, setIsRestockOpen] = useState(false);
    const [restockTarget, setRestockTarget] = useState<any>(null);
    const [restockQty, setRestockQty] = useState(0);
    const [restockCost, setRestockCost] = useState(0);

    // Delete Modal
    const [deletingItem, setDeletingItem] = useState<any>(null);

    // Recipe State
    const [activeTab, setActiveTab] = useState("details");
    const [currentRecipes, setCurrentRecipes] = useState<any[]>([]);
    const [recipeIngredientId, setRecipeIngredientId] = useState("");
    const [recipeQty, setRecipeQty] = useState(1);

    // Branch Pricing State
    const [branchPrices, setBranchPrices] = useState<Record<number, string>>({});

    // Item Detail / Quick Actions
    const [expandedItemId, setExpandedItemId] = useState<number | null>(null);

    const loadData = async () => {
        try {
            const items = await getInventoryItems();
            setInventory(JSON.parse(JSON.stringify(items)));
            
            const pData = await getPrinters();
            setPrinters(pData);

            const bData = await getBranches();
            setBranches(JSON.parse(JSON.stringify(bData)));
        } catch (e) {
            console.error("Failed to load inventory data", e);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Stats
    const lowStockItems = inventory.filter(i => !i.isService && i.stock < i.minStock);
    const totalValue = inventory.reduce((sum, i) => sum + (i.stock * i.cost), 0);
    const categories = [...new Set(inventory.map(i => i.category))];

    // Filtered list
    const filtered = inventory.filter(i => {
        const matchesSearch = i.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = filterCategory === "all" || i.category === filterCategory;
        const matchesLowStock = !showLowStock || (!i.isService && i.stock < i.minStock);
        return matchesSearch && matchesCategory && matchesLowStock;
    });

    const openAdd = (item?: any) => {
        setEditingItem(item || null);
        setItemType(item ? (item.isService ? "Service" : "Stock") : "Stock");
        setActiveTab("details");
        setIsAddOpen(true);

        if (item) {
            // Setup Branch Prices
            const bp = item.branchPrices || [];
            const initialBranchPrices = bp.reduce((acc: any, record: any) => {
                acc[record.branchId] = record.price.toString();
                return acc;
            }, {} as Record<number, string>);
            setBranchPrices(initialBranchPrices);

            // Load recipes
            startTransition(async () => {
                const recipes = await getProductRecipes(item.id);
                setCurrentRecipes(recipes);
            });
        } else {
            setBranchPrices({});
            setCurrentRecipes([]);
        }
    };

    const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = Object.fromEntries(formData.entries());

        (data as any).type = itemType;
        if (itemType === "Service") {
            (data as any).stock = "9999";
        }

        startTransition(async () => {
            if (editingItem) {
                await updateInventoryItem(editingItem.id, data);
            } else {
                await createInventoryItem(data);
            }
            setIsAddOpen(false);
            setEditingItem(null);
            await loadData();
        });
    };

    const handleRestock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restockTarget) return;
        startTransition(async () => {
            await restockItem(restockTarget.id, Number(restockQty), Number(restockCost));
            setIsRestockOpen(false);
            setRestockTarget(null);
            setRestockQty(0);
            setRestockCost(0);
            await loadData();
        });
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        startTransition(async () => {
            await deleteInventoryItem(deletingItem.id);
            setDeletingItem(null);
            await loadData();
        });
    };

    const handleToggleShow = (id: number, current: boolean) => {
        startTransition(async () => {
            await toggleShowInCashier(id, current);
            await loadData();
        });
    };

    const handleInlineSave = async (id: number, newPrice: string) => {
        startTransition(async () => {
            const item = inventory.find(i => i.id === id);
            if (!item) return;
            await updateInventoryItem(id, { ...item, price: Number(newPrice) });
            setEditingPriceId(null);
            await loadData();
        });
    };

    // Recipe Handlers
    const handleAddIngredient = async () => {
        if (!editingItem || !recipeIngredientId) return;
        startTransition(async () => {
            await upsertRecipe(editingItem.id, Number(recipeIngredientId), Number(recipeQty));
            const recipes = await getProductRecipes(editingItem.id);
            setCurrentRecipes(recipes);
            setRecipeIngredientId("");
            setRecipeQty(1);
        });
    };

    const handleDeleteIngredient = async (recipeId: number) => {
        startTransition(async () => {
            await deleteRecipe(recipeId);
            const recipes = await getProductRecipes(editingItem.id);
            setCurrentRecipes(recipes);
        });
    };

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' });
    };

    return (
        <div className="space-y-4">
            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-blue-500/10 rounded-lg text-blue-400"><Package size={14} /></div>
                    </div>
                    <div className="text-lg font-bold text-white">{inventory.length}</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Total Item</div>
                </div>
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-red-500/10 rounded-lg text-red-400"><AlertTriangle size={14} /></div>
                    </div>
                    <div className="text-lg font-bold text-red-500">{lowStockItems.length}</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Low Stock</div>
                </div>
                <div className="bg-[#111116] p-3 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="p-1.5 bg-green-500/10 rounded-lg text-green-400"><DollarSign size={14} /></div>
                    </div>
                    <div className="text-sm font-bold text-white">Rp {(totalValue / 1000).toFixed(0)}k</div>
                    <div className="text-[9px] text-gray-500 uppercase font-bold tracking-wider">Nilai Aset</div>
                </div>
            </div>

            {/* Low Stock Alert Banner */}
            {lowStockItems.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-3 flex items-start gap-2">
                    <AlertTriangle className="text-red-500 flex-shrink-0 mt-0.5" size={16} />
                    <div>
                        <div className="font-bold text-red-400 text-xs">Stok Hampir Habis!</div>
                        <div className="text-red-400/70 text-[10px] line-clamp-2">
                            {lowStockItems.map(i => i.name).join(", ")}
                        </div>
                    </div>
                </div>
            )}

            {/* Search and Actions */}
            <div className="flex gap-2">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        type="text" 
                        placeholder="Cari Barang/Harga..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-[#111116] border border-white/5 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-violet-500 transition-colors"
                    />
                </div>
                <Link 
                    href="/admin/inventory/history"
                    className="p-3 bg-[#111116] border border-white/5 rounded-2xl text-gray-400 hover:text-white transition-colors"
                >
                    <ArrowUpRight size={20} />
                </Link>
                <button 
                    onClick={() => openAdd()}
                    className="p-3 bg-violet-600 rounded-2xl shadow-lg shadow-violet-600/20 active:scale-95 transition-all text-white"
                >
                    <Plus size={20} />
                </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                <button
                    onClick={() => setFilterCategory("all")}
                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all active:scale-95 ${
                        filterCategory === "all" 
                            ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" 
                            : "bg-white/5 text-gray-500 border border-white/5"
                    }`}
                >
                    Semua
                </button>
                {categories.map(cat => (
                    <button
                        key={cat}
                        onClick={() => setFilterCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all active:scale-95 ${
                            filterCategory === cat 
                                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" 
                                : "bg-white/5 text-gray-500 border border-white/5"
                        }`}
                    >
                        {cat}
                    </button>
                ))}
                <button
                    onClick={() => setShowLowStock(!showLowStock)}
                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all active:scale-95 flex items-center gap-1 ${
                        showLowStock 
                            ? "bg-red-500/20 text-red-400 border border-red-500/20" 
                            : "bg-white/5 text-gray-500 border border-white/5"
                    }`}
                >
                    <AlertTriangle size={10} /> Low Stock
                </button>
            </div>

            {/* Product List */}
            <div className="space-y-3">
                {filtered.map((item) => (
                    <div key={item.id} className={`bg-[#111116] border p-4 rounded-3xl transition-all ${!item.isService && item.stock <= item.minStock ? 'border-red-500/30' : 'border-white/5'}`}>
                        <div className="flex items-center justify-between">
                            <div 
                                className="flex items-center gap-3 flex-1 cursor-pointer"
                                onClick={() => setExpandedItemId(expandedItemId === item.id ? null : item.id)}
                            >
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${item.isService ? 'bg-purple-500/10 text-purple-400' : 'bg-white/5 text-gray-400'}`}>
                                    {item.isService ? <LayoutGrid size={22} /> : <Package size={22} />}
                                </div>
                                <div className="min-w-0">
                                    <h4 className="font-bold text-white text-sm truncate">{item.name}</h4>
                                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                        <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded-full text-gray-500 uppercase font-bold tracking-wider">{item.category}</span>
                                        {item.isService ? (
                                            <span className="text-[10px] text-purple-500 font-bold uppercase tracking-widest bg-purple-500/5 px-2 py-0.5 rounded-full border border-purple-500/20">Service</span>
                                        ) : (
                                            <span className={`text-[10px] font-bold flex items-center gap-0.5 ${item.stock <= item.minStock ? 'text-red-500' : 'text-gray-500'}`}>
                                                {item.stock <= item.minStock && <TrendingDown size={10} />}
                                                Stok: {item.stock} {item.unit}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Price Display */}
                            <div className="flex flex-col items-end gap-1">
                                {editingPriceId === item.id ? (
                                    <div className="flex items-center gap-1.5 animate-in fade-in zoom-in duration-200">
                                        <input 
                                            autoFocus
                                            type="number" 
                                            defaultValue={item.price}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleInlineSave(item.id, e.currentTarget.value);
                                                if (e.key === 'Escape') setEditingPriceId(null);
                                            }}
                                            className="w-24 bg-black/40 border border-violet-500/50 rounded-lg px-2 py-1 text-right text-sm font-mono font-bold text-green-400 outline-none"
                                        />
                                        <button 
                                            onClick={(e) => {
                                                const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                                                handleInlineSave(item.id, input.value);
                                            }}
                                            className="p-1.5 bg-green-500/20 text-green-500 rounded-lg"
                                        >
                                            <Check size={14} />
                                        </button>
                                    </div>
                                ) : (
                                    <div 
                                        onClick={() => setEditingPriceId(item.id)}
                                        className="text-sm font-bold text-green-400 font-mono bg-green-500/5 px-3 py-1 rounded-xl border border-green-500/10 active:scale-95 transition-all cursor-pointer"
                                    >
                                        Rp {item.price.toLocaleString("id-ID")}
                                    </div>
                                )}
                                <div className="text-[10px] text-gray-600 font-mono">
                                    M: Rp {item.cost.toLocaleString("id-ID")}
                                </div>
                            </div>
                        </div>

                        {/* Expanded Quick Actions */}
                        {expandedItemId === item.id && (
                            <div className="mt-3 pt-3 border-t border-white/5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                                {/* Show in Cashier Toggle */}
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Tampilkan di Kasir</span>
                                    <button 
                                        onClick={() => handleToggleShow(item.id, item.showInCashier)}
                                        className={`relative w-10 h-5 rounded-full transition-colors ${item.showInCashier ? 'bg-violet-600' : 'bg-white/10'}`}
                                    >
                                        <div className={`absolute top-[2px] w-4 h-4 rounded-full bg-white transition-transform ${item.showInCashier ? 'left-[22px]' : 'left-[2px]'}`} />
                                    </button>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex gap-2">
                                    {!item.isService && (
                                        <button 
                                            onClick={() => { setRestockTarget(item); setRestockCost(item.cost); setIsRestockOpen(true); }}
                                            className="flex-1 py-2.5 bg-green-500/10 text-green-400 border border-green-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider active:scale-95 transition-all"
                                        >
                                            Restock
                                        </button>
                                    )}
                                    <button 
                                        onClick={() => openAdd(item)}
                                        className="flex-1 py-2.5 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider active:scale-95 transition-all"
                                    >
                                        Edit
                                    </button>
                                    <button 
                                        onClick={() => setDeletingItem(item)}
                                        className="py-2.5 px-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider active:scale-95 transition-all"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>

                                {/* Extra Info */}
                                <div className="flex flex-wrap gap-2 text-[10px]">
                                    {item.showInCashier && (
                                        <span className="bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded-full border border-violet-500/20 flex items-center gap-1">
                                            <Store size={10} /> Kasir
                                        </span>
                                    )}
                                    {item.showInCustomer && (
                                        <span className="bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full border border-blue-500/20 flex items-center gap-1">
                                            <Eye size={10} /> Customer
                                        </span>
                                    )}
                                    {item.hasTax && (
                                        <span className="bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20">Pajak</span>
                                    )}
                                    {item.hasService && (
                                        <span className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">Service</span>
                                    )}
                                    {item.isDiscountable && (
                                        <span className="bg-pink-500/10 text-pink-400 px-2 py-0.5 rounded-full border border-pink-500/20">Diskon ✓</span>
                                    )}
                                    <span className="text-gray-600">{formatDate(item.updatedAt)}</span>
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {filtered.length === 0 && (
                    <div className="text-center py-10 text-gray-600">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                            <Package size={32} />
                        </div>
                        <p className="text-sm">Tidak ada barang yang ditemukan.</p>
                    </div>
                )}
            </div>

            {/* ========== ADD/EDIT MODAL ========== */}
            <Modal 
                isOpen={isAddOpen} 
                onClose={() => { setIsAddOpen(false); setEditingItem(null); }} 
                title={editingItem ? "Edit Produk" : "Tambah Produk"}
                footer={
                    activeTab === "details" ? (
                        <div className="flex gap-3">
                            <button type="button" onClick={() => { setIsAddOpen(false); setEditingItem(null); }} className="flex-1 py-4 text-gray-400 font-bold">Batal</button>
                            <button 
                                form="inventory-form"
                                type="submit" 
                                disabled={isPending} 
                                className="flex-[2] py-4 bg-violet-600 rounded-2xl text-white font-bold shadow-lg shadow-violet-600/20 active:scale-95 transition-all outline-none"
                            >
                                {isPending ? "Menyimpan..." : "Simpan Produk"}
                            </button>
                        </div>
                    ) : activeTab === "branch-pricing" ? (
                        <div className="flex gap-3">
                            <button type="button" onClick={() => { setIsAddOpen(false); setEditingItem(null); }} className="flex-1 py-4 text-gray-400 font-bold">Batal</button>
                            <button 
                                type="button"
                                disabled={isPending} 
                                onClick={() => {
                                    startTransition(async () => {
                                        const payload = branches.map(b => ({
                                            branchId: b.id,
                                            price: branchPrices[b.id] && branchPrices[b.id].trim() !== "" ? Number(branchPrices[b.id]) : null
                                        }));
                                        await updateProductBranchPrices(editingItem.id, payload);
                                        setIsAddOpen(false);
                                        await loadData();
                                    });
                                }}
                                className="flex-[2] py-4 bg-violet-600 rounded-2xl text-white font-bold shadow-lg shadow-violet-600/20 active:scale-95 transition-all outline-none"
                            >
                                {isPending ? "Menyimpan..." : "Simpan Harga Cabang"}
                            </button>
                        </div>
                    ) : undefined
                }
            >
                {/* Tabs - only when editing */}
                {editingItem && (
                    <div className="flex p-1 bg-[#111116] rounded-2xl border border-white/5 mb-4">
                        <button
                            type="button"
                            onClick={() => setActiveTab("details")}
                            className={`flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${activeTab === "details" ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-gray-500"}`}
                        >
                            Detail
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("recipe")}
                            className={`flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${activeTab === "recipe" ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-gray-500"}`}
                        >
                            Resep
                        </button>
                        {branches.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setActiveTab("branch-pricing")}
                                className={`flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${activeTab === "branch-pricing" ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-gray-500"}`}
                            >
                                Harga Cabang
                            </button>
                        )}
                    </div>
                )}

                {/* ===== DETAILS TAB ===== */}
                {activeTab === "details" && (
                    <form id="inventory-form" className="space-y-6" onSubmit={handleSave}>
                        {/* Item Type Tabs */}
                        <div className="flex p-1 bg-[#111116] rounded-2xl border border-white/5">
                            <button
                                type="button"
                                onClick={() => setItemType("Stock")}
                                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition-all ${itemType === "Stock" ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-gray-500 hover:text-white"}`}
                            >
                                <Package size={14} />
                                Barang Stok
                            </button>
                            <button
                                type="button"
                                onClick={() => setItemType("Service")}
                                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition-all ${itemType === "Service" ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20" : "text-gray-500 hover:text-white"}`}
                            >
                                <LayoutGrid size={14} />
                                Jasa / Layanan
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Nama {itemType === "Stock" ? "Barang" : "Jasa"}</label>
                                <input name="name" defaultValue={editingItem?.name} type="text" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none" placeholder={itemType === "Stock" ? "Contoh: Coca Cola 1.5L" : "Contoh: Jasa Pemandu Lagu"} required />
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase ml-1">Kategori</label>
                                    <select name="category" defaultValue={editingItem?.category || (itemType === "Service" ? "SERVICE" : "BEVERAGE")} className="w-full bg-[#1a1a20] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none text-sm">
                                        <option value="BEVERAGE">Beverage</option>
                                        <option value="FOOD">Food</option>
                                        <option value="SNACK">Snack</option>
                                        <option value="CIGARETTE">Cigarette (Rokok)</option>
                                        <option value="SERVICE">Service (Jasa)</option>
                                        <option value="EQUIPMENT">Equipment</option>
                                        <option value="OTHER">Lainnya</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase ml-1">Satuan</label>
                                    <input name="unit" defaultValue={editingItem?.unit || (itemType === "Stock" ? "pcs" : "jam")} type="text" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none" placeholder="pcs, btl, jam" required />
                                </div>
                            </div>

                            {itemType === "Service" && (
                                <div className="bg-purple-500/5 border border-purple-500/10 p-4 rounded-2xl flex items-start gap-3">
                                    <Info size={16} className="text-purple-400 mt-0.5 flex-shrink-0" />
                                    <p className="text-[10px] text-purple-300/80 leading-relaxed font-medium">
                                        Produk bertipe <strong>Jasa/Layanan</strong> tidak memiliki stok fisik. Sistem tidak akan melacak pengurangan stok untuk item ini.
                                    </p>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Printer (Dapur/Bar)</label>
                                <select name="printerId" defaultValue={editingItem?.printerId || ""} className="w-full bg-[#1a1a20] border border-white/10 rounded-2xl p-4 text-white focus:border-violet-500 outline-none text-sm">
                                    <option value="">Tanpa Printer</option>
                                    {printers.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} ({p.type})</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Pricing & Stock Section */}
                        <div className="bg-white/5 p-5 rounded-[2rem] border border-white/5 space-y-5">
                            <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <DollarSign size={14} className="text-green-500" />
                                Harga & {itemType === "Stock" ? "Stok" : "Biaya"}
                            </h4>
                            
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase ml-1">Harga Jual (Selling Price)</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                                        <input name="price" defaultValue={editingItem?.price} type="number" className="w-full bg-black/20 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white font-mono font-bold text-lg focus:border-green-500 outline-none" placeholder="0" required />
                                    </div>
                                </div>

                                {itemType === "Stock" && (
                                    <>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Harga Modal</label>
                                                <div className="relative">
                                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 opacity-40 text-xs font-bold">Rp</span>
                                                    <input name="cost" defaultValue={editingItem?.cost} type="number" className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-4 py-3 text-white font-mono text-sm focus:border-violet-500 outline-none" placeholder="0" />
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Min. Stok</label>
                                                <input name="minStock" defaultValue={editingItem?.minStock || 10} type="number" className="w-full bg-white/5 border border-white/10 rounded-2xl p-3 text-white font-mono text-sm focus:border-violet-500 outline-none" placeholder="10" />
                                            </div>
                                        </div>

                                        {!editingItem && (
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Stok Awal</label>
                                                <input name="stock" type="number" className="w-full bg-violet-600/5 border border-violet-500/20 rounded-2xl p-4 text-white font-mono font-bold text-sm focus:border-violet-500 outline-none" placeholder="Masukkan jumlah stok saat ini" />
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* Toggles */}
                                <div className="grid grid-cols-2 gap-3 pt-2">
                                    <ToggleButton name="hasTax" label="Kena Pajak" defaultChecked={editingItem ? editingItem.hasTax : true} />
                                    <ToggleButton name="hasService" label="Kena Service" defaultChecked={editingItem ? editingItem.hasService : true} />
                                    <ToggleButton name="isDiscountable" label="Bisa Diskon" defaultChecked={editingItem ? editingItem.isDiscountable : true} />
                                    {itemType === "Service" && (
                                        <input type="hidden" name="isService" value="on" />
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Display Settings */}
                        <div className="bg-white/5 p-5 rounded-[2rem] border border-white/5 space-y-4">
                             <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <Eye size={14} className="text-violet-500" />
                                Pengaturan Tampilan
                            </h4>
                            <div className="grid grid-cols-1 gap-3">
                                <ToggleButton name="showInCashier" label="Tampilkan di Layar Kasir" defaultChecked={editingItem ? editingItem.showInCashier : true} full />
                                <ToggleButton name="showInCustomer" label="Tampilkan di Menu Customer" defaultChecked={editingItem ? editingItem.showInCustomer : true} full />
                            </div>
                        </div>
                    </form>
                )}

                {/* ===== RECIPE TAB ===== */}
                {activeTab === "recipe" && editingItem && (
                    <div className="space-y-5">
                        <div className="bg-blue-500/5 p-4 rounded-2xl border border-blue-500/10 flex items-start gap-3">
                            <Info size={16} className="text-blue-400 mt-0.5 flex-shrink-0" />
                            <p className="text-[10px] text-blue-300/80 leading-relaxed font-medium">
                                Tentukan bahan baku untuk produk ini. Saat produk dijual, stok bahan di bawah akan berkurang secara otomatis.
                            </p>
                        </div>

                        {/* Add Ingredient */}
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase ml-1">Pilih Bahan Baku</label>
                                <select
                                    value={recipeIngredientId}
                                    onChange={(e) => setRecipeIngredientId(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-2xl p-3 text-white text-sm outline-none focus:border-violet-500"
                                >
                                    <option value="">-- Pilih Bahan --</option>
                                    {inventory
                                        .filter(i => i.id !== editingItem.id)
                                        .map(i => (
                                            <option key={i.id} value={i.id}>{i.name} ({i.stock} {i.unit})</option>
                                        ))}
                                </select>
                            </div>
                            <div className="flex gap-2">
                                <div className="flex-1 space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 uppercase ml-1">Qty</label>
                                    <input
                                        type="number"
                                        value={recipeQty}
                                        onChange={(e) => setRecipeQty(Number(e.target.value))}
                                        className="w-full bg-[#111116] border border-white/10 rounded-2xl p-3 text-white font-mono text-sm outline-none focus:border-violet-500"
                                        min="1"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAddIngredient}
                                    disabled={!recipeIngredientId || isPending}
                                    className="self-end bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-colors active:scale-95"
                                >
                                    Tambah
                                </button>
                            </div>
                        </div>

                        {/* Ingredient List */}
                        <div className="space-y-2">
                            <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Bahan Saat Ini</h4>
                            {currentRecipes.length === 0 ? (
                                <div className="text-center py-6 border border-dashed border-white/10 rounded-2xl">
                                    <p className="text-[10px] text-gray-600 font-bold uppercase">Belum ada bahan baku</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
                                    {currentRecipes.map((recipe) => (
                                        <div key={recipe.id} className="flex items-center justify-between p-3 bg-[#111116] rounded-2xl border border-white/5">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center text-gray-400 flex-shrink-0">
                                                    <Package size={14} />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-bold text-white text-xs truncate">{recipe.ingredient.name}</div>
                                                    <div className="text-[10px] text-gray-500">Stok: {recipe.ingredient.stock} {recipe.ingredient.unit}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                <span className="text-violet-400 font-bold text-xs bg-violet-500/10 px-2 py-1 rounded-lg font-mono">
                                                    {recipe.quantity} {recipe.ingredient.unit}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteIngredient(recipe.id)}
                                                    className="text-red-500/50 hover:text-red-500 p-1.5 rounded-lg transition-colors"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ===== BRANCH PRICING TAB ===== */}
                {activeTab === "branch-pricing" && editingItem && (
                    <div className="space-y-5">
                        <div className="bg-violet-500/5 p-4 rounded-2xl border border-violet-500/10 flex items-start gap-3">
                            <GitBranch size={16} className="text-violet-400 mt-0.5 flex-shrink-0" />
                            <div className="text-[10px] text-violet-300/80 leading-relaxed font-medium">
                                <strong className="block mb-0.5">Override Harga Per Cabang</strong>
                                Kosongkan untuk menggunakan harga global: <span className="font-mono bg-white/10 px-1 rounded">Rp {editingItem.price.toLocaleString("id-ID")}</span>
                            </div>
                        </div>

                        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                            {branches.map((branch) => {
                                const isOverridden = !!branchPrices[branch.id] && branchPrices[branch.id] !== "";
                                return (
                                    <div key={branch.id} className="flex items-center justify-between p-3 bg-[#111116] rounded-2xl border border-white/5">
                                        <div>
                                            <div className="font-bold text-white text-xs">{branch.name}</div>
                                            {isOverridden && (
                                                <span className="text-[8px] bg-violet-500/20 text-violet-400 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Override</span>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">Rp</span>
                                            <input 
                                                type="number"
                                                value={branchPrices[branch.id] || ""}
                                                onChange={(e) => setBranchPrices({...branchPrices, [branch.id]: e.target.value})}
                                                placeholder={editingItem.price.toString()}
                                                className={`pl-8 pr-3 py-2 w-28 bg-[#1a1a20] border rounded-xl text-white outline-none focus:border-violet-500 transition-colors text-xs font-mono ${
                                                    isOverridden ? "border-violet-500/50" : "border-white/10"
                                                }`}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </Modal>

            {/* ========== RESTOCK MODAL ========== */}
            <Modal
                isOpen={isRestockOpen}
                onClose={() => { setIsRestockOpen(false); setRestockTarget(null); }}
                title={`Restock: ${restockTarget?.name || ""}`}
                footer={
                    <div className="flex gap-3">
                        <button type="button" onClick={() => setIsRestockOpen(false)} className="flex-1 py-4 text-gray-400 font-bold">Batal</button>
                        <button 
                            form="restock-form"
                            type="submit"
                            disabled={isPending} 
                            className="flex-[2] py-4 bg-green-600 rounded-2xl text-white font-bold shadow-lg shadow-green-600/20 active:scale-95 transition-all outline-none"
                        >
                            {isPending ? "Memproses..." : "Konfirmasi Restock"}
                        </button>
                    </div>
                }
            >
                <form id="restock-form" className="space-y-5" onSubmit={handleRestock}>
                    <div className="bg-[#111116] p-4 rounded-2xl border border-white/5 text-center">
                        <div className="text-[10px] text-gray-500 uppercase font-bold tracking-wider mb-1">Stok Saat Ini</div>
                        <div className="text-3xl font-bold text-white">{restockTarget?.stock} <span className="text-sm text-gray-400">{restockTarget?.unit}</span></div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Tambah Jumlah</label>
                        <input
                            type="number"
                            value={restockQty || ""}
                            onChange={(e) => setRestockQty(Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-[#111116] border border-white/10 rounded-2xl p-4 text-white focus:border-green-500 outline-none text-xl font-mono font-bold text-center"
                            min="1"
                            required
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Harga Modal Terbaru (per Unit)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                            <input
                                type="number"
                                value={restockCost || ""}
                                onChange={(e) => setRestockCost(Number(e.target.value))}
                                placeholder="0"
                                className="w-full bg-[#111116] border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white focus:border-green-500 outline-none font-mono"
                            />
                        </div>
                        <p className="text-[10px] text-gray-600 ml-1">Mengupdate harga modal item ini.</p>
                    </div>
                </form>
            </Modal>

            {/* ========== DELETE CONFIRMATION MODAL ========== */}
            <Modal isOpen={!!deletingItem} onClose={() => setDeletingItem(null)} title="Hapus Produk">
                <div className="text-center py-4 space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Yakin hapus?</h3>
                        <p className="text-gray-400 text-sm mt-1">
                            Produk <span className="text-white font-bold">{deletingItem?.name}</span> akan dihapus secara permanen.
                        </p>
                    </div>
                    <div className="flex gap-3 pt-2">
                        <button onClick={() => setDeletingItem(null)} className="flex-1 py-3 text-gray-400 font-bold">Batal</button>
                        <button 
                            onClick={handleDelete} 
                            disabled={isPending}
                            className="flex-[2] py-3 bg-red-600 rounded-xl text-white font-bold active:scale-95 transition-all"
                        >
                            {isPending ? "Menghapus..." : "Hapus Sekarang"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}

function ToggleButton({ name, label, defaultChecked, full }: { name: string, label: string, defaultChecked?: boolean, full?: boolean }) {
    return (
        <label className={`flex items-center justify-between p-3.5 rounded-2xl border border-white/5 bg-black/20 cursor-pointer active:scale-95 transition-all select-none ${full ? 'w-full' : ''}`}>
            <span className="text-[11px] font-bold text-gray-300 uppercase tracking-tight">{label}</span>
            <div className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" name={name} defaultChecked={defaultChecked} className="sr-only peer" />
                <div className="w-10 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-gray-400 after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-violet-600 peer-checked:after:bg-white"></div>
            </div>
        </label>
    );
}
