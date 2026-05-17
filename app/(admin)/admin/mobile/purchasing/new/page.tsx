"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getSuppliers, createPurchaseOrder } from "@/app/actions/purchasing";
import { 
    ChevronLeft, 
    Plus, 
    Trash2, 
    ShoppingCart, 
    User, 
    Calendar, 
    Package, 
    Search,
    Check
} from "lucide-react";

export default function NewPurchaseOrderMobile() {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    
    // Data
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    
    // Form State
    const [supplierId, setSupplierId] = useState<string>("");
    const [expectedDate, setExpectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [items, setItems] = useState<any[]>([
        { productId: "", name: "", qty: 1, price: 0 }
    ]);
    const [notes, setNotes] = useState("");

    // Search Modal State
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [prodSearch, setProdSearch] = useState("");

    useEffect(() => {
        getSuppliers().then(setSuppliers);
        fetch("/api/inventory")
            .then(res => res.json())
            .then(data => {
                // Filter: Hanya produk stok fisik, bukan jasa/service/room
                const stockOnly = data.filter((p: any) => !p.isService);
                setProducts(stockOnly);
            });
    }, []);

    const addItem = () => {
        setItems([...items, { productId: "", name: "", qty: 1, price: 0 }]);
    };

    const removeItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const openSearch = (index: number) => {
        setActiveIndex(index);
        setIsSearchOpen(true);
        setProdSearch("");
    };

    const selectProduct = (product: any) => {
        if (activeIndex === null) return;
        const newItems = [...items];
        newItems[activeIndex] = {
            productId: product.id,
            name: product.name,
            qty: items[activeIndex].qty || 1,
            price: product.cost || 0
        };
        setItems(newItems);
        setIsSearchOpen(false);
        setActiveIndex(null);
    };

    const updateItem = (index: number, field: string, value: any) => {
        const newItems = [...items];
        newItems[index][field] = value;
        setItems(newItems);
    };

    const filteredProducts = products.filter(p => 
        p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
        p.category.toLowerCase().includes(prodSearch.toLowerCase())
    );

    const total = items.reduce((sum, item) => sum + (item.qty * (item.price || 0)), 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!supplierId) return alert("Pilih Supplier terlebih dahulu");
        if (items.some(i => !i.productId || i.qty <= 0)) return alert("Lengkapi data item belanja");

        startTransition(async () => {
            try {
                await createPurchaseOrder({
                    supplierId: Number(supplierId),
                    expectedDate: new Date(expectedDate),
                    notes,
                    items: items.map(i => ({
                        productId: Number(i.productId),
                        name: i.name,
                        qty: Number(i.qty),
                        price: Number(i.price)
                    }))
                });
                router.push("/admin/mobile/purchasing");
                router.refresh();
            } catch (err) {
                alert("Gagal membuat PO. Pastikan semua data valid.");
            }
        });
    };

    return (
        <div className="flex flex-col min-h-screen bg-[#050508] pb-32 font-sans">
            <header className="sticky top-0 z-40 bg-[#050508]/80 backdrop-blur-md border-b border-white/5 p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2 hover:bg-white/5 rounded-full">
                        <ChevronLeft size={24} />
                    </button>
                    <h1 className="font-bold text-lg">Buat PO Baru</h1>
                </div>
                <div className="text-[10px] font-bold text-violet-400 bg-violet-400/10 px-3 py-1 rounded-full border border-violet-400/20 uppercase tracking-tighter">
                   Step 1 of 2
                </div>
            </header>

            <form onSubmit={handleSubmit} className="p-4 space-y-6">
                {/* Header Info */}
                <section className="bg-[#111116] border border-white/5 rounded-[2.5rem] p-6 space-y-5 shadow-2xl">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-violet-600/20 rounded-xl flex items-center justify-center text-violet-400">
                           <User size={16} />
                        </div>
                        <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Informasi Supplier</h3>
                    </div>
                    
                    <div className="space-y-1">
                        <select 
                            value={supplierId}
                            onChange={(e) => setSupplierId(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-violet-500 appearance-none text-sm font-medium"
                            required
                        >
                            <option value="">-- Pilih Supplier --</option>
                            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] text-gray-500 font-bold ml-1 uppercase tracking-widest">Estimasi Datang</label>
                        <div className="relative">
                            <input 
                                type="date"
                                value={expectedDate}
                                onChange={(e) => setExpectedDate(e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-sm text-white outline-none"
                            />
                            <Calendar size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none" />
                        </div>
                    </div>
                </section>

                {/* Items Section */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-2">
                            <ShoppingCart size={16} className="text-violet-400" />
                            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Daftar Belanja</h3>
                        </div>
                        <button 
                            type="button"
                            onClick={addItem}
                            className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 text-white rounded-full text-[10px] font-bold shadow-lg shadow-violet-600/20 active:scale-95 transition-all"
                        >
                            <Plus size={14} /> TAMBAH BARANG
                        </button>
                    </div>

                    <div className="space-y-3">
                        {items.map((item, index) => (
                            <div key={index} className="bg-[#111116] border border-white/5 rounded-[2rem] p-5 space-y-4 relative overflow-hidden shadow-xl">
                                <button 
                                    type="button"
                                    onClick={() => removeItem(index)}
                                    className="absolute top-4 right-4 p-2 text-gray-600 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={18} />
                                </button>

                                <div className="space-y-1">
                                    <label className="text-[10px] text-gray-500 font-bold ml-1 uppercase tracking-widest">PILIH BARANG</label>
                                    <button
                                        type="button"
                                        onClick={() => openSearch(index)}
                                        className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-left text-sm text-white outline-none flex items-center justify-between"
                                    >
                                        <span className={item.name ? "text-white font-bold" : "text-gray-500"}>
                                            {item.name || "-- Pilih Produk --"}
                                        </span>
                                        <Search size={16} className="text-gray-600" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] text-gray-500 font-bold ml-1 uppercase tracking-widest">JUMLAH (QTY)</label>
                                        <input 
                                            type="number"
                                            value={item.qty}
                                            onChange={(e) => updateItem(index, "qty", e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-sm text-white outline-none font-mono font-bold"
                                            placeholder="0"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] text-gray-500 font-bold ml-1 uppercase tracking-widest">HARGA SATUAN</label>
                                        <input 
                                            type="number"
                                            value={item.price}
                                            onChange={(e) => updateItem(index, "price", e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-sm text-green-400 outline-none font-mono font-bold"
                                            placeholder="0"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Notes */}
                <section className="bg-[#111116] border border-white/5 rounded-[2rem] p-5">
                   <div className="flex items-center gap-2 mb-3">
                        <Package size={14} className="text-gray-500" />
                        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Catatan Tambahan</h3>
                    </div>
                    <textarea 
                        placeholder="Tulis catatan di sini..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-sm text-gray-300 outline-none h-24 focus:border-violet-500 transition-colors"
                    />
                </section>
            </form>

            {/* Search Modal */}
            {isSearchOpen && (
                <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex flex-col animate-in fade-in duration-300">
                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold text-white font-sans">Cari Produk</h3>
                            <button onClick={() => setIsSearchOpen(false)} className="p-2 bg-white/5 rounded-full text-gray-400">
                                <ChevronLeft size={24} />
                            </button>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                            <input 
                                autoFocus
                                type="text"
                                placeholder="Ketik nama barang..."
                                value={prodSearch}
                                onChange={(e) => setProdSearch(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white outline-none focus:border-violet-500 font-sans"
                            />
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                        {filteredProducts.map(p => (
                            <button
                                key={p.id}
                                onClick={() => selectProduct(p)}
                                className="w-full bg-[#111116] border border-white/5 p-4 rounded-3xl flex items-center justify-between text-left active:bg-violet-600/20 transition-all"
                            >
                                <div>
                                    <p className="font-bold text-white text-sm">{p.name}</p>
                                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mt-0.5">{p.category} • Stok: {p.stock} {p.unit}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest leading-none mb-1">Estimasi Modal</p>
                                    <p className="text-xs font-bold text-green-400 font-mono">Rp {p.cost.toLocaleString("id-ID")}</p>
                                </div>
                            </button>
                        ))}

                        {filteredProducts.length === 0 && (
                            <div className="text-center py-20 text-gray-600">
                                <Search size={40} className="mx-auto mb-4 opacity-10" />
                                <p className="text-sm font-medium">Barang tidak ditemukan atau kategori jasa.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Sticky Action Footer */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#0f0f13]/80 backdrop-blur-xl border-t border-white/5 z-[60]">
                <div className="max-w-md mx-auto space-y-4">
                    <div className="flex justify-between items-center px-4">
                        <span className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Total Belanja</span>
                        <span className="text-xl font-bold text-green-400 font-mono">Rp {total.toLocaleString("id-ID")}</span>
                    </div>
                    <button 
                        onClick={handleSubmit}
                        disabled={isPending}
                        className="w-full py-4 bg-violet-600 rounded-2xl text-white font-bold shadow-xl shadow-violet-600/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                        {isPending ? "Processing..." : (
                            <>
                                <Check size={20} />
                                SIMPAN PURCHASE ORDER
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
