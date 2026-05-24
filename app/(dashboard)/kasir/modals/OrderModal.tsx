"use client";

import React, { useState, useTransition, useEffect } from "react";
import { Search, Plus, Minus, Send, Coffee, Utensils, X, User, Package, Star } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { createOrder, applyPromoToSession } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import PackageChoiceModal from "@/components/pos/PackageChoiceModal";

interface OrderItem {
    productId?: number;
    promoId?: number;
    isPackage?: boolean;
    qty: number;
    name: string;
    price: number;
    imageUrl?: string;
    selections?: any[];
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    activeRoom: any;
    activeSession: any;
    products: any[];
    promos: any[];
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
}

export function OrderModal({
    isOpen,
    onClose,
    activeRoom,
    activeSession,
    products,
    promos,
    onSuccess,
    onError
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState("");
    const [cart, setCart] = useState<OrderItem[]>([]);
    const [category, setCategory] = useState("ALL");
    const [isPackageChoiceOpen, setIsPackageChoiceOpen] = useState(false);
    const [currentPackageChoices, setCurrentPackageChoices] = useState<any[]>([]);
    const [selectedPromoId, setSelectedPromoId] = useState<number | null>(null);

    // Reset state on open/close
    useEffect(() => {
        if (isOpen) {
            setCart([]);
            setSearch("");
            setCategory("ALL");
        }
    }, [isOpen]);

    if (!activeRoom || !activeSession) return null;

    // Unified list of products and active promos
    const unifiedItems = [
        ...products.map(p => ({ ...p, itemType: "PRODUCT" })),
        ...promos.filter((p: any) => p.active && (p.type === "PACKAGE" || p.type === "FREEBIE")).map(p => ({ ...p, itemType: "PROMO" }))
    ];

    const categories = ["ALL", ...Array.from(new Set(unifiedItems.map((p: any) => p.category || "PROMO")))];

    const filteredItems = unifiedItems.filter((p: any) => {
        const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
        const matchCat = category === "ALL" || (p.category || "PROMO") === category;
        return matchSearch && matchCat;
    });

    const addToCart = (product: any) => {
        setCart(prev => {
            const exists = prev.find(i => i.productId === product.id && !i.isPackage);
            if (exists) {
                return prev.map(i => i.productId === product.id && !i.isPackage ? { ...i, qty: i.qty + 1 } : i);
            }
            return [...prev, { productId: product.id, qty: 1, name: product.name, price: product.price, imageUrl: product.imageUrl }];
        });
    };

    const handleItemClick = (item: any) => {
        if (item.itemType === "PROMO") {
            if (item.packageChoices) {
                try {
                    const choices = JSON.parse(item.packageChoices);
                    const validGroups = Array.isArray(choices) ? choices.filter(g => g.products?.length > 0 && g.maxQty > 0) : [];
                    if (validGroups.length > 0) {
                        setCurrentPackageChoices(validGroups.map(g => ({
                            category: g.category || "Produk Paket",
                            qty: g.maxQty,
                            productIds: g.products.map((p: any) => p.id)
                        })));
                        setSelectedPromoId(item.id);
                        setIsPackageChoiceOpen(true);
                        return;
                    }
                } catch (e) {
                    console.error("Failed to parse package choices", e);
                }
            }

            setCart(prev => {
                const existing = prev.find(i => i.promoId === item.id && i.isPackage);
                if (existing) {
                    return prev.map(i => (i.promoId === item.id && i.isPackage) ? { ...i, qty: i.qty + 1 } : i);
                }
                return [...prev, { promoId: item.id, qty: 1, name: item.name, price: item.value || 0, imageUrl: item.imageUrl, isPackage: true }];
            });
        } else {
            addToCart(item);
        }
    };

    const handleApplyPackageWithChoices = (selections: { productId: number, qty: number }[]) => {
        if (!selectedPromoId) return;
        const promo = promos.find((p: any) => p.id === selectedPromoId);
        if (!promo) return;

        setCart(prev => {
            return [...prev, { promoId: promo.id, qty: 1, name: promo.name, price: promo.value || 0, imageUrl: promo.imageUrl, isPackage: true, selections }];
        });

        setIsPackageChoiceOpen(false);
        setSelectedPromoId(null);
    };

    const handleSubmitOrder = () => {
        if (cart.length === 0) return;

        startTransition(async () => {
            try {
                const regularProducts = cart.filter(i => !i.isPackage);
                const packages = cart.filter(i => i.isPackage);

                if (regularProducts.length > 0) {
                    await createOrder(activeSession.id, regularProducts.map(i => ({ productId: i.productId!, qty: i.qty })));
                }

                for (const pkg of packages) {
                    for (let n = 0; n < pkg.qty; n++) {
                        await applyPromoToSession(activeSession.id, pkg.promoId!, pkg.selections || []);
                    }
                }

                onSuccess(`Pesanan kamar ${activeRoom.name} berhasil dikirim ke dapur.`);
                setCart([]);
                onClose();
                router.refresh();
            } catch (e: any) {
                console.error("Order submission failed:", e);
                onError(e.message || "Gagal memproses pesanan kamar.");
            }
        });
    };

    const totalItems = cart.reduce((a, b) => a + b.qty, 0);
    const subtotal = cart.reduce((a, b) => a + (b.price * b.qty), 0);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Order F&B / Paket — ${activeRoom.name}`} maxWidth="max-w-6xl">
            {isPackageChoiceOpen && (
                <PackageChoiceModal
                    products={products}
                    onClose={() => setIsPackageChoiceOpen(false)}
                    choices={currentPackageChoices}
                    onConfirm={handleApplyPackageWithChoices}
                />
            )}

            <div className="h-[650px] flex flex-col gap-6">
                {/* Header: Search & Categories */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex gap-2 overflow-x-auto pb-2 w-full md:w-auto scrollbar-hide">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setCategory(cat)}
                                className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                                    category === cat
                                        ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20"
                                        : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full md:w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input
                            type="text"
                            placeholder="Cari menu..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-full pl-12 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-all"
                        />
                    </div>
                </div>

                {/* Main Content Pane */}
                <div className="flex-1 flex gap-8 min-h-0">
                    {/* Left: Item Grid */}
                    <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar">
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredItems.map((item) => {
                                const isPromo = item.itemType === "PROMO";
                                const isDrink = item.category === "BEVERAGE" || item.category === "MINUMAN";
                                const isFood = item.category === "FOOD" || item.category === "MAKANAN";

                                let icon = <Utensils opacity={0.5} size={32} />;
                                let bgGradient = "from-gray-800 to-gray-900";
                                if (isPromo) {
                                    icon = <Package opacity={0.6} size={32} />;
                                    bgGradient = "from-amber-950/40 to-slate-900/50";
                                } else if (isDrink) {
                                    icon = <Coffee opacity={0.6} size={32} />;
                                    bgGradient = "from-blue-950/40 to-slate-900/50";
                                } else if (isFood) {
                                    icon = <Utensils opacity={0.6} size={32} />;
                                    bgGradient = "from-orange-950/40 to-slate-900/50";
                                }

                                const itemPrice = item.price ? item.price : (item.value || 0);

                                return (
                                    <div
                                        key={`${item.itemType}-${item.id}`}
                                        onClick={() => handleItemClick(item)}
                                        className={`bg-[#1a1a20] border rounded-2xl p-5 hover:bg-violet-500/5 cursor-pointer transition-all group flex flex-col justify-between shadow-sm hover:shadow-lg active:scale-[0.98] ${
                                            isPromo ? "border-amber-500/30 hover:border-amber-500/50" : "border-white/10 hover:border-violet-500/50"
                                        }`}
                                    >
                                        <div className="w-full aspect-square bg-white/5 rounded-xl mb-4 overflow-hidden border border-white/5 transition-all relative">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-all duration-500" />
                                            ) : (
                                                <div className={`w-full h-full bg-gradient-to-br ${bgGradient} flex items-center justify-center text-white/20 transition-transform group-hover:scale-110 duration-700`}>
                                                    {icon}
                                                </div>
                                            )}
                                            {isPromo && (
                                                <div className="absolute top-2 right-2 bg-amber-500 text-black text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg">
                                                    PAKET
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-200 text-xs md:text-sm line-clamp-2 mb-2 group-hover:text-white transition-colors">
                                                {item.name}
                                            </h4>
                                            <div className="flex items-center justify-between">
                                                <span className={`font-mono text-xs md:text-sm font-bold ${isPromo ? "text-amber-400" : "text-violet-400"}`}>
                                                    Rp {itemPrice.toLocaleString()}
                                                </span>
                                                <div className={`w-6 h-6 md:w-8 md:h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 transition-all ${isPromo ? "group-hover:bg-amber-500 group-hover:text-black" : "group-hover:bg-violet-600 group-hover:text-white"}`}>
                                                    <Plus size={12} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {filteredItems.length === 0 && (
                                <div className="col-span-full py-20 text-center text-gray-500 italic">
                                    Menu tidak ditemukan
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: Cart Sidebar */}
                    <div className="w-80 flex flex-col bg-[#16161c] rounded-2xl border border-white/5 overflow-hidden">
                        <div className="p-4 border-b border-white/5 bg-white/5">
                            <h4 className="font-bold text-white flex items-center gap-2 text-sm">
                                Keranjang Pesanan
                                <span className="bg-violet-600 text-white text-xs px-2 py-0.5 rounded-full">{totalItems}</span>
                            </h4>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                            {cart.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-gray-600 space-y-2">
                                    <Utensils size={36} opacity={0.3} />
                                    <p className="text-xs">Keranjang masih kosong</p>
                                </div>
                            ) : (
                                cart.map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between bg-black/20 p-3 rounded-xl border border-white/5">
                                        <div className="flex-1 min-w-0 pr-3">
                                            <div className="text-white font-bold truncate text-xs">{item.name}</div>
                                            <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                                                Rp {(item.price * item.qty).toLocaleString()}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 bg-black rounded-lg p-0.5 border border-white/5">
                                            <button
                                                onClick={() => {
                                                    setCart(prev => prev.map((i, index) => {
                                                        if (index === idx) return { ...i, qty: Math.max(0, i.qty - 1) };
                                                        return i;
                                                    }).filter(i => i.qty > 0));
                                                }}
                                                className="p-1 hover:bg-white/10 hover:text-red-400 rounded transition-colors text-gray-400"
                                            >
                                                <Minus size={10} />
                                            </button>
                                            <span className="text-white font-bold w-4 text-center text-[10px]">{item.qty}</span>
                                            <button
                                                onClick={() => {
                                                    if (item.isPackage) {
                                                        const promo = promos.find((p: any) => p.id === item.promoId);
                                                        if (promo) handleItemClick({ ...promo, itemType: "PROMO" });
                                                    } else {
                                                        addToCart({ id: item.productId, name: item.name, price: item.price, imageUrl: item.imageUrl });
                                                    }
                                                }}
                                                className="p-1 hover:bg-white/10 hover:text-green-400 rounded transition-colors text-gray-400"
                                            >
                                                <Plus size={10} />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="p-4 border-t border-white/5 bg-black/40 space-y-4">
                            <div className="flex justify-between items-center text-sm font-bold">
                                <span className="text-gray-400">Total</span>
                                <span className="text-white text-base">Rp {subtotal.toLocaleString()}</span>
                            </div>
                            <button
                                onClick={handleSubmitOrder}
                                disabled={cart.length === 0 || isPending}
                                className="w-full py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.98]"
                            >
                                {isPending ? (
                                    <span className="animate-pulse">Mengirim ke Dapur...</span>
                                ) : (
                                    <>
                                        Kirim ke Dapur <Send size={14} />
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
