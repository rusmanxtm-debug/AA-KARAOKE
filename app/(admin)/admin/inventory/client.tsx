"use client";

import { Plus, Edit, Trash2, Search, Package, AlertTriangle, TrendingUp, TrendingDown, Filter, Store, DollarSign, Infinity, ArrowUpRight, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { createInventoryItem, updateInventoryItem, deleteInventoryItem, restockItem, toggleShowInCashier, getProductRecipes, upsertRecipe, deleteRecipe, updateProductBranchPrices, createProductCategory, updateProductCategory, deleteProductCategory, syncGlobalStock } from "@/app/actions/inventory";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GitBranch } from "lucide-react";

export default function InventoryClient({ initialInventory, branches = [], initialCategories = [] }: { initialInventory: any[], branches?: any[], initialCategories?: any[] }) {
    const [inventory, setInventory] = useState(initialInventory);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isRestockOpen, setIsRestockOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");
    const [showLowStock, setShowLowStock] = useState(false);
    const [itemType, setItemType] = useState("Stock"); // Stock or Service

    // Form States
    const [restockQty, setRestockQty] = useState(0);
    const [restockCost, setRestockCost] = useState(0);
    const [editingItem, setEditingItem] = useState<any>(null);

    // Recipe State
    const [activeTab, setActiveTab] = useState("details"); // details, recipe
    const [currentRecipes, setCurrentRecipes] = useState<any[]>([]);
    const [recipeIngredientId, setRecipeIngredientId] = useState("");
    const [recipeQty, setRecipeQty] = useState(1);

    // Branch Pricing State
    const [branchPrices, setBranchPrices] = useState<Record<number, string>>({});

    // Categories State
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<any>(null);
    const [categoryName, setCategoryName] = useState("");

    const [isPending, startTransition] = useTransition();
    const [uploading, setUploading] = useState(false);
    const [imageUrl, setImageUrl] = useState("");
    const router = useRouter();

    // Optimistic / Server Sync
    const displayedInventory = initialInventory;

    // Stats
    const lowStockItems = displayedInventory.filter(i => !i.isService && i.stock < i.minStock);
    const totalValue = displayedInventory.reduce((sum, i) => sum + (i.stock * i.cost), 0);

    const filteredInventory = displayedInventory.filter(i => {
        const matchesSearch = i.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = filterCategory === "all" || i.category === filterCategory;
        const matchesLowStock = !showLowStock || (!i.isService && i.stock < i.minStock);
        return matchesSearch && matchesCategory && matchesLowStock;
    });

    const categories = [...new Set(displayedInventory.map(i => i.category))];

    const handleRestockSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedItem) return;
        startTransition(async () => {
            await restockItem(selectedItem.id, Number(restockQty), Number(restockCost));
            setIsRestockOpen(false);
            setSelectedItem(null);
            setRestockQty(0);
            setRestockCost(0);
            router.refresh();
        });
    };

    const handleCreateOrUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = Object.fromEntries(formData.entries());

        // Add manual fields if needed or ensure inputs have name attributes
        // Type handling
        data.type = itemType;
        if (itemType === "Service") data.stock = "9999";

        startTransition(async () => {
            if (editingItem) {
                await updateInventoryItem(editingItem.id, data);
            } else {
                await createInventoryItem(data);
            }
            setIsAddOpen(false);
            setEditingItem(null);
            router.refresh();
        });
    }

    const handleToggleShow = (id: number, current: boolean) => {
        startTransition(async () => {
            // Optimistic update could happen here locally if desired
            await toggleShowInCashier(id, current);
            router.refresh();
        });
    }

    const handleDelete = (id: number) => {
        if (!confirm("Are you sure you want to delete this item?")) return;
        startTransition(async () => {
            await deleteInventoryItem(id);
            router.refresh();
        });
    }

    // Category Handlers
    const handleSaveCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!categoryName) return;
        startTransition(async () => {
            if (editingCategory) {
                await updateProductCategory(editingCategory.id, categoryName);
            } else {
                await createProductCategory(categoryName);
            }
            setCategoryName("");
            setEditingCategory(null);
            router.refresh();
        });
    };

    const handleDeleteCategory = async (id: number) => {
        if (!confirm("Are you sure you want to delete this category?")) return;
        startTransition(async () => {
            await deleteProductCategory(id);
            router.refresh();
        });
    };

    const openEdit = (item: any) => {
        setEditingItem(item);
        setImageUrl(item.imageUrl || "");
        setItemType(item.isService ? "Service" : "Stock");
        setActiveTab("details");
        setIsAddOpen(true);

        // Setup Branch Prices
        const bp = item.branchPrices || [];
        const initialBranchPrices = bp.reduce((acc: any, record: any) => {
            acc[record.branchId] = record.price.toString();
            return acc;
        }, {} as Record<number, string>);
        setBranchPrices(initialBranchPrices);

        // Fetch recipes if needed (lazy load or load here)
        startTransition(async () => {
            const recipes = await getProductRecipes(item.id);
            setCurrentRecipes(recipes);
        });
    }

    const handleAddIngredient = async () => {
        if (!editingItem || !recipeIngredientId) return;
        startTransition(async () => {
            await upsertRecipe(editingItem.id, Number(recipeIngredientId), Number(recipeQty));
            // Refresh local recipes
            const recipes = await getProductRecipes(editingItem.id);
            setCurrentRecipes(recipes);
            setRecipeIngredientId("");
            setRecipeQty(1);
        });
    }

    const handleDeleteIngredient = async (recipeId: number) => {
        startTransition(async () => {
            await deleteRecipe(recipeId);
            const recipes = await getProductRecipes(editingItem.id);
            setCurrentRecipes(recipes);
        });
    }

    // Helper to format restock date
    const formatDate = (date: Date) => {
        return new Date(date).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' });
    }

    return (
        <div className="max-w-7xl mx-auto">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Inventory & Products</h2>
                    <p className="text-gray-400">Kelola stok gudang, menu, dan jasa layanan</p>
                </div>
                <div className="flex gap-2">
                    <Link href="/admin/inventory/history" className="bg-[#1a1a20] hover:bg-[#25252b] text-white px-4 py-3 rounded-xl font-bold flex items-center gap-2 transition-all border border-white/10">
                        <ArrowUpRight size={20} className="text-gray-400" /> History
                    </Link>
                    <button
                        onClick={() => setIsCategoryModalOpen(true)}
                        className="bg-[#1a1a20] hover:bg-[#25252b] text-white px-4 py-3 rounded-xl font-bold flex items-center gap-2 transition-all border border-white/10"
                    >
                        <Edit size={20} className="text-gray-400" /> Manage Categories
                    </button>
                    <button
                        onClick={() => {
                            if (confirm("Sinkronisasi akan menyesuaikan Stok Global dengan total stok di seluruh gudang. Lanjutkan?")) {
                                startTransition(async () => {
                                    const res = await syncGlobalStock();
                                    if (res.success) {
                                        alert("Sinkronisasi stok berhasil!");
                                    } else {
                                        alert(res.message || "Gagal sinkronisasi.");
                                    }
                                });
                            }
                        }}
                        disabled={isPending}
                        className="bg-[#1a1a20] hover:bg-[#25252b] text-white px-4 py-3 rounded-xl font-bold flex items-center gap-2 transition-all border border-white/10"
                    >
                        {isPending ? <Loader2 size={20} className="animate-spin" /> : <TrendingUp size={20} className="text-green-400" />} Sync Stock
                    </button>
                    <button
                        onClick={() => { setEditingItem(null); setImageUrl(""); setActiveTab("details"); setIsAddOpen(true); }}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                    >
                        <Plus size={20} /> Add Product/Item
                    </button>
                </div>
            </header>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-[#1a1a20] p-6 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400"><Package size={20} /></div>
                        <span className="text-gray-400 text-sm">Total Items</span>
                    </div>
                    <div className="text-2xl font-bold text-white">{displayedInventory.length} Item</div>
                </div>
                <div className="bg-[#1a1a20] p-6 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-red-500/10 rounded-lg text-red-400"><AlertTriangle size={20} /></div>
                        <span className="text-gray-400 text-sm">Low Stock Alert</span>
                    </div>
                    <div className="text-2xl font-bold text-red-500">{lowStockItems.length} Item</div>
                </div>
                <div className="bg-[#1a1a20] p-6 rounded-xl border border-white/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-green-500/10 rounded-lg text-green-400"><TrendingUp size={20} /></div>
                        <span className="text-gray-400 text-sm">Total Asset Value</span>
                    </div>
                    <div className="text-2xl font-bold text-white">Rp {totalValue.toLocaleString('id-ID')}</div>
                </div>
            </div>

            {/* Low Stock Alert Banner */}
            {lowStockItems.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6 flex items-start gap-3">
                    <AlertTriangle className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
                    <div>
                        <div className="font-bold text-red-400">Stok Hampir Habis!</div>
                        <div className="text-red-400/80 text-sm">
                            {lowStockItems.map(i => i.name).join(", ")} - perlu segera di-restock.
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 flex flex-wrap gap-4">
                <div className="flex-1 relative min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                    <input
                        type="text"
                        placeholder="Cari item atau produk..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 text-white rounded-lg focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-colors"
                    />
                </div>
                <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="px-4 py-2 border border-white/10 rounded-lg bg-[#111116] text-white focus:outline-none focus:border-violet-500"
                >
                    <option value="all">All Categories</option>
                    {categories.map(c => <option key={c} value={c as string}>{c as string}</option>)}
                </select>
                <button
                    onClick={() => setShowLowStock(!showLowStock)}
                    className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors ${showLowStock ? 'bg-red-500/20 text-red-400 border border-red-500/20' : 'bg-white/5 text-gray-400 hover:bg-white/10 border border-white/5'}`}
                >
                    <AlertTriangle size={16} /> Low Stock Only
                </button>
            </div>

            {/* Inventory Table */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Item Name</th>
                            <th className="px-6 py-4">Type</th>
                            <th className="px-6 py-4">Stock</th>
                            <th className="px-6 py-4">Show in Cashier</th>
                            <th className="px-6 py-4">Prices (Modal/Jual)</th>
                            <th className="px-6 py-4">Last Update</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredInventory.map((item) => (
                            <tr key={item.id} className={`hover:bg-white/5 transition-colors group ${!item.isService && item.stock < item.minStock ? 'bg-red-500/5' : ''}`}>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 overflow-hidden flex-shrink-0">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-600">
                                                    <Package size={20} />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-bold text-white">{item.name}</div>
                                            <div className="text-xs text-gray-400">{item.category}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full border ${item.isService ? "bg-purple-500/10 text-purple-400 border-purple-500/20" : "bg-white/10 text-gray-400 border-white/10"}`}>
                                        {item.isService ? "Service" : "Stock"}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    {item.isService ? (
                                        <span className="text-gray-500 flex items-center gap-1"><Infinity size={16} /> Unlimited</span>
                                    ) : (
                                        <>
                                            <span className={`font-bold ${item.stock < item.minStock ? 'text-red-500' : 'text-white'}`}>
                                                {item.stock} {item.unit}
                                            </span>
                                            {item.stock < item.minStock && <TrendingDown size={14} className="inline ml-1 text-red-500" />}
                                        </>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <label className="flex items-center gap-2 cursor-pointer select-none">
                                        <div className="relative">
                                            <input
                                                type="checkbox"
                                                checked={item.showInCashier}
                                                onChange={() => handleToggleShow(item.id, item.showInCashier)}
                                                className="sr-only peer"
                                            />
                                            <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600"></div>
                                        </div>
                                        <span className={`text-sm font-medium ${item.showInCashier ? 'text-violet-400' : 'text-gray-500'}`}>
                                            {item.showInCashier ? <Store size={16} /> : "Hidden"}
                                        </span>
                                    </label>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col text-sm">
                                        <span className="text-gray-500" title="Harga Beli / Modal">M: Rp {item.cost.toLocaleString('id-ID')}</span>
                                        {item.showInCashier ? (
                                            <span className="font-bold text-green-400" title="Harga Jual">J: Rp {item.price.toLocaleString('id-ID')}</span>
                                        ) : (
                                            <span className="text-gray-600">-</span>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-500 text-sm">{formatDate(item.updatedAt)}</td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        {!item.isService && (
                                            <button onClick={() => { setSelectedItem(item); setIsRestockOpen(true); }} className="px-3 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-lg text-xs font-bold hover:bg-green-500/20 transition-colors">
                                                Restock
                                            </button>
                                        )}
                                        <button onClick={() => openEdit(item)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors opacity-0 group-hover:opacity-100"><Edit size={16} /></button>
                                        <button onClick={() => handleDelete(item.id)} className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={16} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Add Item Modal */}
            <Modal isOpen={isAddOpen} onClose={() => { setIsAddOpen(false); setEditingItem(null); setImageUrl(""); }} title={editingItem ? "Edit Product" : "Add Product / Item"}>
                <form className="space-y-4" onSubmit={handleCreateOrUpdate}>
                    {/* Tabs */}
                    {editingItem && (
                        <div className="flex border-b border-white/10 mb-4">
                            <button
                                type="button"
                                onClick={() => setActiveTab("details")}
                                className={`px-4 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === "details" ? "border-violet-500 text-white" : "border-transparent text-gray-400 hover:text-white"}`}
                            >
                                Product Details
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("recipe")}
                                className={`px-4 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === "recipe" ? "border-violet-500 text-white" : "border-transparent text-gray-400 hover:text-white"}`}
                            >
                                Recipe / Composition
                            </button>
                            {branches.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("branch-pricing")}
                                    className={`px-4 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === "branch-pricing" ? "border-violet-500 text-white" : "border-transparent text-gray-400 hover:text-white"}`}
                                >
                                    Branch Pricing
                                </button>
                            )}
                        </div>
                    )}

                    {activeTab === "details" && (
                        <>
                            {/* Data Type Selection */}
                            <div className="flex gap-4 p-2 bg-[#111116] rounded-lg border border-white/10">
                                <button
                                    type="button"
                                    onClick={() => setItemType("Stock")}
                                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${itemType === "Stock" ? "bg-[#1a1a20] shadow text-white border border-white/10" : "text-gray-500 hover:text-white"}`}
                                >
                                    Stock Item (Inventory)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setItemType("Service")}
                                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${itemType === "Service" ? "bg-[#1a1a20] shadow text-white border border-white/10" : "text-gray-500 hover:text-white"}`}
                                >
                                    Service / Jasa (Non-Stock)
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Name</label>
                                    <input name="name" defaultValue={editingItem?.name} type="text" placeholder={itemType === "Stock" ? "e.g. Coca Cola 1.5L" : "e.g. Jasa Pemandu Lagu"} className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" required />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Image URL</label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <input 
                                                name="imageUrl" 
                                                value={imageUrl} 
                                                onChange={(e) => setImageUrl(e.target.value)}
                                                type="text" 
                                                placeholder="https://example.com/image.jpg" 
                                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" 
                                            />
                                        </div>
                                        <label className="cursor-pointer bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 flex items-center justify-center transition-all group">
                                            <input 
                                                type="file" 
                                                className="hidden" 
                                                onChange={async (e) => {
                                                    const file = e.target.files?.[0];
                                                    if (!file) return;
                                                    setUploading(true);
                                                    const formData = new FormData();
                                                    formData.append("file", file);
                                                    try {
                                                        const res = await fetch("/api/upload/product", { method: "POST", body: formData });
                                                        const data = await res.json();
                                                        if (data.success) setImageUrl(data.path);
                                                        else alert(data.error || "Upload failed");
                                                    } catch (err) {
                                                        alert("Error uploading file");
                                                    } finally {
                                                        setUploading(false);
                                                    }
                                                }} 
                                                accept="image/*" 
                                            />
                                            {uploading ? (
                                                <Loader2 size={20} className="animate-spin text-violet-500" />
                                            ) : (
                                                <Upload size={20} className="text-gray-400 group-hover:text-white" />
                                            )}
                                        </label>
                                    </div>
                                    {imageUrl && (
                                        <div className="mt-2 w-20 h-20 rounded-lg overflow-hidden border border-white/10 bg-white/5 relative group">
                                            <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                                            <button 
                                                type="button"
                                                onClick={() => setImageUrl("")}
                                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Category</label>
                                    <select name="category" defaultValue={editingItem?.category} className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" required>
                                        <option value="">Select Category...</option>
                                        {initialCategories?.map(cat => (
                                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Unit</label>
                                    <input name="unit" defaultValue={editingItem?.unit} type="text" placeholder={itemType === "Stock" ? "e.g. botol, karung" : "e.g. jam, porsi"} className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" required />
                                </div>
                            </div>

                            {itemType === "Stock" && (
                                <div className="grid grid-cols-3 gap-4 bg-[#111116] p-3 rounded-lg border border-white/10">
                                    {/* Init stock only for new items, or we can allow edit but risky. Better separate restock. But user might want to fix stock. */}
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500">Initial Stock</label>
                                        <input name="stock" defaultValue={editingItem?.stock} type="number" placeholder="0" className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500">Min Stock</label>
                                        <input name="minStock" defaultValue={editingItem?.minStock} type="number" placeholder="10" className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500">Cost (Modal)</label>
                                        <input name="cost" defaultValue={editingItem?.cost} type="number" placeholder="15000" className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500" />
                                    </div>
                                </div>
                            )}

                            {itemType === "Service" && (
                                <div className="bg-purple-500/10 p-3 rounded-lg border border-purple-500/20 text-sm text-purple-400">
                                    💡 Jasa atau layanan tidak memiliki stok fisik. Anda hanya perlu mengatur harga modal (jika ada, misal komisi) dan harga jual.
                                </div>
                            )}

                            <div className="bg-blue-500/5 p-4 rounded-xl border border-blue-500/10 space-y-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-3">
                                        <Store className="text-blue-400" size={20} />
                                        <h4 className="font-bold text-white text-sm">Selling Settings</h4>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-400">Selling Price (Harga Jual)</label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-bold">Rp</span>
                                                <input name="price" defaultValue={editingItem?.price} type="number" placeholder="20000" className="w-full bg-[#111116] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white font-mono font-bold focus:outline-none focus:border-blue-500 transition-colors" required />
                                            </div>
                                        </div>

                                        <div className="flex gap-4">
                                            <label className="flex items-center gap-2 cursor-pointer bg-[#111116] p-3 rounded-lg border border-white/10 flex-1 hover:border-blue-500/50 transition-colors">
                                                <input type="checkbox" name="showInCashier" defaultChecked={editingItem ? editingItem.showInCashier : true} className="w-4 h-4 rounded border-gray-600 bg-[#1a1a20] text-blue-600 focus:ring-blue-600 ring-offset-gray-800" />
                                                <span className="text-sm font-bold text-gray-300">Show in Cashier</span>
                                            </label>
                                            <label className="flex items-center gap-2 cursor-pointer bg-[#111116] p-3 rounded-lg border border-white/10 flex-1 hover:border-blue-500/50 transition-colors">
                                                <input type="checkbox" name="showInCustomer" defaultChecked={editingItem ? editingItem.showInCustomer : true} className="w-4 h-4 rounded border-gray-600 bg-[#1a1a20] text-blue-600 focus:ring-blue-600 ring-offset-gray-800" />
                                                <span className="text-sm font-bold text-gray-300">Show to Customer</span>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                                <div className="border-t border-white/10 pt-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <DollarSign className="text-green-400" size={20} />
                                        <h4 className="font-bold text-white text-sm">Tax & Service</h4>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer bg-[#111116] p-3 rounded-lg border border-white/10 hover:border-green-500/50 transition-colors">
                                            <input type="checkbox" name="hasTax" defaultChecked={editingItem ? editingItem.hasTax : true} className="w-4 h-4 rounded border-gray-600 bg-[#1a1a20] text-green-500 focus:ring-green-500 ring-offset-gray-800" />
                                            <span className="text-sm font-bold text-gray-300">Charge Tax</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer bg-[#111116] p-3 rounded-lg border border-white/10 hover:border-green-500/50 transition-colors">
                                            <input type="checkbox" name="hasService" defaultChecked={editingItem ? editingItem.hasService : true} className="w-4 h-4 rounded border-gray-600 bg-[#1a1a20] text-green-500 focus:ring-green-500 ring-offset-gray-800" />
                                            <span className="text-sm font-bold text-gray-300">Charge Service</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer bg-[#111116] p-3 rounded-lg border border-white/10 hover:border-green-500/50 transition-colors">
                                            <input type="checkbox" name="isDiscountable" defaultChecked={editingItem ? editingItem.isDiscountable : true} className="w-4 h-4 rounded border-gray-600 bg-[#1a1a20] text-green-500 focus:ring-green-500 ring-offset-gray-800" />
                                            <span className="text-sm font-bold text-gray-300">Allow Discount</span>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => { setIsAddOpen(false); setEditingItem(null); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                                <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all shadow-lg shadow-violet-600/20">
                                    {isPending ? "Saving..." : (editingItem ? "Save Changes" : "Save Product")}
                                </button>
                            </div>
                        </>
                    )}

                    {activeTab === "recipe" && editingItem && (
                        <div className="space-y-6">
                            <div className="bg-blue-500/10 p-4 rounded-xl border border-blue-500/20 text-sm text-blue-300">
                                💡 Determine the raw materials used for this product. When this product is sold, the stock of the ingredients below will be deducted.
                            </div>

                            <div className="space-y-4">
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <select
                                            value={recipeIngredientId}
                                            onChange={(e) => setRecipeIngredientId(e.target.value)}
                                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                        >
                                            <option value="">Select Ingredient...</option>
                                            {displayedInventory
                                                .filter(i => editingItem && i.id !== editingItem.id) // Prevent self-reference
                                                .map(i => (
                                                    <option key={i.id} value={i.id}>{i.name} ({i.stock} {i.unit})</option>
                                                ))}
                                        </select>
                                    </div>
                                    <div className="w-24">
                                        <input
                                            type="number"
                                            value={recipeQty}
                                            onChange={(e) => setRecipeQty(Number(e.target.value))}
                                            placeholder="Qty"
                                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                            min="1"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAddIngredient}
                                        disabled={!recipeIngredientId}
                                        className="bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white px-4 rounded-xl font-bold transition-colors"
                                    >
                                        Add
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    <h4 className="font-bold text-gray-400 text-sm uppercase tracking-wide">Current Ingredients</h4>
                                    {currentRecipes.length === 0 ? (
                                        <p className="text-gray-600 italic text-sm">No ingredients configured.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {currentRecipes.map((recipe) => (
                                                <div key={recipe.id} className="flex items-center justify-between bg-[#111116] p-3 rounded-xl border border-white/5">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-gray-400">
                                                            <Package size={16} />
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-white">{recipe.ingredient.name}</div>
                                                            <div className="text-xs text-gray-500">Stock: {recipe.ingredient.stock} {recipe.ingredient.unit}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <div className="text-violet-400 font-bold bg-violet-500/10 px-3 py-1 rounded-lg">
                                                            {recipe.quantity} {recipe.ingredient.unit}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteIngredient(recipe.id)}
                                                            className="text-red-500 hover:bg-red-500/10 p-2 rounded-lg transition-colors"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === "branch-pricing" && editingItem && (
                        <div className="space-y-6">
                            <div className="bg-violet-500/10 p-4 rounded-xl border border-violet-500/20 text-sm text-violet-300 flex gap-3">
                                <GitBranch className="flex-shrink-0" size={20} />
                                <div>
                                    <strong className="block mb-1">Set Per-Branch Pricing Overrides</strong>
                                    Leave empty to use the global Selling Price: <span className="font-mono bg-white/10 px-1 rounded">Rp {editingItem.price.toLocaleString("id-ID")}</span>
                                </div>
                            </div>
                            
                            <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                                {branches.map((branch) => {
                                    const isOverridden = !!branchPrices[branch.id] && branchPrices[branch.id] !== "";
                                    return (
                                        <div key={branch.id} className="flex items-center justify-between bg-[#111116] p-3 rounded-xl border border-white/5 hover:bg-white/5 transition-colors">
                                            <div className="font-bold text-white text-sm">{branch.name}</div>
                                            <div className="flex items-center gap-3">
                                                {isOverridden && (
                                                    <span className="text-[10px] bg-violet-500/20 text-violet-400 px-2 py-1 rounded-md uppercase font-bold tracking-wider">Overridden</span>
                                                )}
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">Rp</span>
                                                    <input 
                                                        type="number"
                                                        value={branchPrices[branch.id] || ""}
                                                        onChange={(e) => setBranchPrices({...branchPrices, [branch.id]: e.target.value})}
                                                        placeholder={editingItem.price.toString()}
                                                        className={`pl-9 pr-3 py-2 w-32 bg-[#1a1a20] border rounded-lg text-white focus:outline-none focus:border-violet-500 transition-colors text-sm font-mono ${
                                                            isOverridden ? "border-violet-500/50" : "border-white/10"
                                                        }`}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => { setIsAddOpen(false); setEditingItem(null); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Close</button>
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
                                            // Refresh local item state? Optional, router.refresh handles DB
                                            setIsAddOpen(false);
                                            router.refresh();
                                        });
                                    }}
                                    className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all shadow-lg shadow-violet-600/20"
                                >
                                    {isPending ? "Saving..." : "Save Pricing Overrides"}
                                </button>
                            </div>
                        </div>
                    )}
                </form>
            </Modal>

            {/* Restock Modal */}
            <Modal isOpen={isRestockOpen} onClose={() => setIsRestockOpen(false)} title={`Restock: ${selectedItem?.name}`}>
                <form className="space-y-4" onSubmit={handleRestockSubmit}>
                    <div className="bg-[#111116] p-4 rounded-xl border border-white/10">
                        <div className="text-sm text-gray-400">Current Stock</div>
                        <div className="text-2xl font-bold text-white">{selectedItem?.stock} {selectedItem?.unit}</div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Add Quantity</label>
                        <input
                            type="number"
                            value={restockQty}
                            onChange={(e) => setRestockQty(Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-xl font-mono transition-colors"
                            min="1"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Latest Cost per Unit (Rp)</label>
                        <input
                            type="number"
                            value={restockCost || selectedItem?.cost} // Default to current cost
                            onChange={(e) => setRestockCost(Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                        />
                        <p className="text-xs text-gray-500">Updates the item's cost price.</p>
                    </div>
                    {/* <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700">Notes (optional)</label>
                        <input type="text" placeholder="e.g. Supplier: Toko ABC" className="w-full bg-white border border-gray-300 rounded-xl p-3 focus:outline-none focus:border-gray-900" />
                    </div> */}
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsRestockOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all shadow-lg shadow-green-600/20">
                            {isPending ? "Confirming..." : "Confirm Restock"}
                        </button>
                    </div>
                </form>
            </Modal>
            {/* Category Management Modal */}
            <Modal isOpen={isCategoryModalOpen} onClose={() => { setIsCategoryModalOpen(false); setEditingCategory(null); setCategoryName(""); }} title="Manage Product Categories">
                <div className="space-y-4">
                    <form onSubmit={handleSaveCategory} className="flex gap-2">
                        <input
                            type="text"
                            value={categoryName}
                            onChange={(e) => setCategoryName(e.target.value)}
                            placeholder="New category name..."
                            className="flex-1 bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            required
                        />
                        <button type="submit" disabled={isPending} className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50">
                            {editingCategory ? "Update" : "Add"}
                        </button>
                        {editingCategory && (
                            <button type="button" onClick={() => { setEditingCategory(null); setCategoryName(""); }} className="px-4 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all">
                                Cancel
                            </button>
                        )}
                    </form>

                    <div className="mt-6 border border-white/10 rounded-xl overflow-hidden bg-[#1a1a20]">
                        <ul className="divide-y divide-white/5 max-h-64 overflow-y-auto custom-scrollbar">
                            {initialCategories?.length === 0 && (
                                <li className="p-4 text-center text-gray-500 text-sm">No categories found.</li>
                            )}
                            {initialCategories?.map(cat => (
                                <li key={cat.id} className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                                    <span className="text-white font-bold">{cat.name}</span>
                                    <div className="flex gap-2">
                                        <button onClick={() => { setEditingCategory(cat); setCategoryName(cat.name); }} className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/10">
                                            <Edit size={16} />
                                        </button>
                                        <button onClick={() => handleDeleteCategory(cat.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-500/10">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
