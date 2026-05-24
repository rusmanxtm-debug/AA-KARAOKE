"use client";

import { useState, useTransition, useEffect } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Search, Plus, Minus, Send, Coffee, Utensils, X, User, MapPin, Grid, Layers, History, ChevronRight, Mic2, Star, Martini, Beer, Package } from "lucide-react";
import PemanduAssignContent from "@/components/pemandu/PemanduAssignContent";
import Modal from "@/components/ui/Modal";
import { createOrder, applyPromoToSession } from "@/app/actions/cashier";
import { assignPemanduToSession, removePemanduFromSession, finishPemanduAssignment } from "@/app/actions/pemandu";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext"; // Added
import PackageChoiceModal from "@/components/pos/PackageChoiceModal";

export default function StationClient({ 
    rooms, 
    products, 
    floors,
    initialPemandu = [],
    initialCategories = [],
    promos = []
}: { 
    rooms: any[], 
    products: any[], 
    floors: any[],
    initialPemandu?: any[],
    initialCategories?: any[],
    promos?: any[]
}) {
    const { t } = useLanguage();
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [cart, setCart] = useState<{ productId?: number; promoId?: number; isPackage?: boolean; qty: number; name: string; price: number; imageUrl?: string; selections?: any[] }[]>([]);
    const [isOrderOpen, setIsOrderOpen] = useState(false);
    const [category, setCategory] = useState("ALL");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [activeFloorId, setActiveFloorId] = useState<number | null>(floors[0]?.id || null);

    // New State for View Mode & History Tab
    const [viewMode, setViewMode] = useState<'GRID' | 'MAP' | 'PL'>(
        (searchParams.get('view') as 'GRID' | 'MAP' | 'PL') || 'MAP'
    );
    const [activeTab, setActiveTab] = useState<'MENU' | 'HISTORY' | 'PL' | 'PAKET'>('MENU');
    const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
    const [pemandu, setPemandu] = useState(initialPemandu);
    const [pemanduCategories, setPemanduCategories] = useState(initialCategories);
    const [isPemanduAssignOpen, setIsPemanduAssignOpen] = useState(false);
    const [isPromoOpen, setIsPromoOpen] = useState(false);
    const [isPackageChoiceOpen, setIsPackageChoiceOpen] = useState(false);
    const [currentPackageChoices, setCurrentPackageChoices] = useState<any[]>([]);
    const [selectedPromoId, setSelectedPromoId] = useState<number | null>(null);

    // --- NOTIFICATION STATE ---
    const [notification, setNotification] = useState<{ isOpen: boolean; title: string; message: string; type: 'info' | 'error' | 'success' }>({
        isOpen: false,
        title: "",
        message: "",
        type: 'info'
    });

    const activeRoom = rooms.find(r => r.id === selectedRoomId);
    const activeSession = activeRoom?.sessions[0];

    // Unified State (Products + Package/Freebie Promos)
    const unifiedItems = [
        ...products.map(p => ({ ...p, itemType: 'PRODUCT' })),
        ...promos.filter((p: any) => p.active && (p.type === 'PACKAGE' || p.type === 'FREEBIE')).map(p => ({ ...p, itemType: 'PROMO' }))
    ];

    const categories = ["ALL", ...Array.from(new Set(unifiedItems.map((p: any) => p.category || 'PROMO')))];
    
    const filteredItems = unifiedItems.filter((p: any) => {
        const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
        const matchCat = category === "ALL" || (p.category || 'PROMO') === category;
        return matchSearch && matchCat;
    });

    const handleItemClick = (item: any) => {
        if (item.itemType === 'PROMO') {
            if (!activeSession) return;
            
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
                } catch (e) {}
            }

            setCart(prev => {
                const existing = prev.find(i => i.promoId === item.id && i.isPackage);
                if (existing) {
                    return prev.map(i => (i.promoId === item.id && i.isPackage) ? { ...i, qty: i.qty + 1 } : i);
                }
                return [...prev, { promoId: item.id, qty: 1, name: item.name, price: item.value || 0, imageUrl: item.imageUrl, isPackage: true }];
            });
            showNotification("Added", `${item.name} added to cart`, "success");
            return;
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
        showNotification("Added", `${promo.name} with choices added to cart`, "success");
    };

    const showNotification = (title: string, message: string, type: 'info' | 'error' | 'success' = 'info') => {
        setNotification({ isOpen: true, title, message, type });
    };

    const closeNotification = () => {
        setNotification(prev => ({ ...prev, isOpen: false }));
    };

    // Force Grid View on Mobile
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 768) {
                setViewMode('GRID');
            }
        };
        handleResize(); // Initial check
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleRoomClick = (room: any) => {
        if (room.status !== "OCCUPIED" || !room.sessions[0]) {
            showNotification("Room Locked", "This room is currently available. Please ask the Cashier to check-in explicitly.", "info");
            return;
        }
        setSelectedRoomId(room.id);
        setIsOrderOpen(true);
        setCart([]);
        setCategory("ALL");
        setSearch("");
        setActiveTab("MENU");
        setIsMobileCartOpen(false);
    };

    const addToCart = (product: any) => {
        setCart(prev => {
            const exists = prev.find(i => i.productId === product.id && !i.isPackage);
            if (exists) {
                return prev.map(i => i.productId === product.id && !i.isPackage ? { ...i, qty: i.qty + 1 } : i);
            }
            return [...prev, { productId: product.id, qty: 1, name: product.name, price: product.price, imageUrl: product.imageUrl }];
        });
    };

    const handleSubmitOrder = () => {
        if (!activeSession || cart.length === 0) return;

        startTransition(async () => {
            try {
                const products = cart.filter(i => !i.isPackage);
                const packages = cart.filter(i => i.isPackage);

                if (products.length > 0) {
                    await createOrder(activeSession.id, products.map(i => ({ productId: i.productId!, qty: i.qty })));
                }

                for (const pkg of packages) {
                    for (let n = 0; n < pkg.qty; n++) {
                        await applyPromoToSession(activeSession.id, pkg.promoId!, pkg.selections || []);
                    }
                }

                showNotification("Success", "Order and Packages sent successfully!", "success");
                
                // Clear state immediately on success
                setCart([]);
                setIsOrderOpen(false);
                setSelectedRoomId(null);
                
                setTimeout(async () => {
                    await signOut({ redirect: false });
                    window.location.href = "/station/login";
                }, 1500);
            } catch (e: any) {
                console.error("Order Submission Error:", e);
                showNotification("Order Failed", e.message || "Could not process order.", "error");
            }
        });
    };

    const handleLogout = async () => {
        await signOut({ redirect: false });
        window.location.href = "/station/login";
    };

    const handlePemanduAssign = async (pId: number) => {
        if (!activeSession) return;
        startTransition(async () => {
            try {
                await assignPemanduToSession(activeSession.id, pId);
                router.refresh();
            } catch (e: any) {
                showNotification("Gagal", e.message, "error");
            }
        });
    };

    const handlePemanduRemove = async (pId: number) => {
        if (!activeSession) return;
        const assignment = activeSession.pemanduAssignments?.find((a: any) => a.pemanduId === pId);
        if (!assignment) return;
        
        startTransition(async () => {
            try {
                await removePemanduFromSession(activeSession.id, pId);
                router.refresh();
            } catch (e: any) {
                showNotification("Gagal", e.message, "error");
            }
        });
    };

    const handlePemanduFinish = async (aId: string) => {
        startTransition(async () => {
            try {
                await finishPemanduAssignment(aId);
                router.refresh();
                showNotification("Sukses", "PL telah tersedia kembali.", "success");
            } catch (e: any) {
                showNotification("Gagal", e.message, "error");
            }
        });
    };

    const totalItems = cart.reduce((a, b) => a + b.qty, 0);

    return (
        <div className="min-h-screen bg-[#050508] flex flex-col font-sans text-gray-100 selection:bg-violet-500/30">
            {isOrderOpen && activeRoom && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-8 animate-in fade-in duration-200">
                {isPackageChoiceOpen && (
                    <PackageChoiceModal products={products} onClose={() => setIsPackageChoiceOpen(false)} choices={currentPackageChoices} onConfirm={handleApplyPackageWithChoices} />
                )}
                <div className="bg-[#0f0f13] w-full h-full md:max-w-7xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border-0 md:border border-white/10 ring-1 ring-white/5 relative">
                    <div className="h-20 bg-gradient-to-r from-[#1a1a20] to-[#111] border-b border-white/5 flex items-center justify-between px-4 md:px-8 shrink-0 z-20 relative">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-violet-500/20 shrink-0">
                                <span className="font-bold text-sm md:text-lg">{activeRoom.name}</span>
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-lg md:text-xl font-bold text-white tracking-tight truncate">{activeRoom.name} Order</h1>
                                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-400">
                                    <User size={12} />
                                    <span className="truncate max-w-[100px] md:max-w-none">{activeSession?.guestName || "Guest"}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 md:gap-4 shrink-0">
                            <div className={`bg-black/40 p-1 md:p-1.5 rounded-xl border border-white/5 flex gap-1 ${isMobileCartOpen ? 'hidden md:flex' : 'flex'} overflow-x-auto scrollbar-hide`}>
                                <button
                                    onClick={() => setActiveTab('MENU')}
                                    className={`px-3 md:px-5 py-2 md:py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center gap-1 md:gap-2 whitespace-nowrap ${activeTab === 'MENU' ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
                                >
                                    <Utensils size={14} /> <span className="hidden sm:inline">{t('common.menu')}</span>
                                </button>
                                <button
                                    onClick={() => setActiveTab('HISTORY')}
                                    className={`px-3 md:px-5 py-2 md:py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center gap-1 md:gap-2 whitespace-nowrap ${activeTab === 'HISTORY' ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
                                >
                                    <History size={14} /> <span className="hidden sm:inline">History</span>
                                </button>
                                <button
                                    onClick={() => setActiveTab('PL')}
                                    className={`px-3 md:px-5 py-2 md:py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center gap-1 md:gap-2 whitespace-nowrap ${activeTab === 'PL' ? 'bg-violet-600/20 text-violet-400' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
                                >
                                    <Mic2 size={14} /> <span className="hidden sm:inline">PL</span>
                                </button>
                            </div>

                            <button
                                onClick={() => setIsOrderOpen(false)}
                                className="w-10 h-10 rounded-full bg-white/5 hover:bg-red-500/20 hover:text-red-500 flex items-center justify-center transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 flex overflow-hidden relative">
                        <div className="flex-1 flex flex-col bg-[#050508] relative w-full">
                            {activeTab === 'MENU' ? (
                                <>
                                    <div className="p-4 md:p-6 sticky top-0 z-10 bg-[#050508]/95 backdrop-blur-xl border-b border-white/5 space-y-4">
                                        <div className="relative group">
                                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-violet-500 transition-colors" size={20} />
                                            <input
                                                value={search}
                                                onChange={e => setSearch(e.target.value)}
                                                placeholder={t('common.search')}
                                                className="w-full bg-[#15151a] border border-white/10 rounded-2xl pl-12 pr-4 py-3 md:py-4 text-white focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 focus:outline-none transition-all placeholder:text-gray-600"
                                            />
                                        </div>

                                        <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-hide mask-fade-right">
                                            {categories.map(cat => (
                                                <button
                                                    key={cat}
                                                    onClick={() => setCategory(cat as string)}
                                                    className={`px-4 py-2 rounded-xl font-bold text-xs md:text-sm whitespace-nowrap border transition-all ${category === cat
                                                        ? 'bg-white text-black border-white shadow-lg shadow-white/10'
                                                        : 'bg-[#15151a] border-white/5 text-gray-400 hover:bg-[#202025] hover:text-white'
                                                        }`}
                                                >
                                                    {cat as string}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex-1 overflow-y-auto p-4 md:p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4 content-start pb-32 md:pb-24">
                                        {filteredItems.map((item: any) => {
                                            const isPromo = item.itemType === 'PROMO';
                                            const isDrink = item.category === 'BEVERAGE' || item.category === 'MINUMAN';
                                            const isFood = item.category === 'FOOD' || item.category === 'MAKANAN';

                                            let icon = <Utensils opacity={0.5} size={32} />;
                                            let bgGradient = "from-gray-800 to-gray-900";
                                            if (isPromo) {
                                                icon = <Package opacity={0.6} size={32} />;
                                                bgGradient = "from-amber-900/30 to-slate-900/50";
                                            } else if (isDrink) {
                                                icon = <Coffee opacity={0.6} size={32} />;
                                                bgGradient = "from-blue-900/30 to-slate-900/50";
                                            } else if (isFood) {
                                                icon = <Utensils opacity={0.6} size={32} />;
                                                bgGradient = "from-orange-900/30 to-slate-900/50";
                                            }

                                            return (
                                                <button
                                                    key={`${item.itemType}-${item.id}`}
                                                    onClick={() => handleItemClick(item)}
                                                    className={`group relative bg-[#15151a] border rounded-2xl overflow-hidden hover:shadow-xl transition-all text-left flex flex-col h-[180px] md:h-[220px] ${isPromo ? 'border-amber-500/30 hover:border-amber-500/50 hover:shadow-amber-500/5' : 'border-white/5 hover:border-violet-500/30 hover:shadow-violet-500/5'}`}
                                                >
                                                    <div className="h-[90px] md:h-[120px] w-full overflow-hidden relative bg-[#1a1a20]">
                                                        {item.imageUrl ? (
                                                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                                                        ) : (
                                                            <div className={`w-full h-full bg-gradient-to-br ${bgGradient} flex items-center justify-center text-white/20 transition-transform group-hover:scale-110 duration-700`}>
                                                                {icon}
                                                            </div>
                                                        )}
                                                        {isPromo && (
                                                            <div className="absolute top-2 right-2 bg-amber-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-lg">
                                                                PAKET
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="p-3 md:p-4 flex flex-col flex-1">
                                                        <h3 className="font-bold text-gray-200 line-clamp-2 text-xs md:text-sm group-hover:text-white transition-colors">{item.name}</h3>
                                                        <div className="mt-auto pt-2 flex items-center justify-between">
                                                            <span className={`${isPromo ? 'text-amber-400' : 'text-violet-400'} font-mono font-bold text-xs md:text-sm`}>Rp {item.price ? item.price.toLocaleString() : item.value.toLocaleString()}</span>
                                                            <div className={`w-6 h-6 md:w-8 md:h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 transition-all ${isPromo ? 'group-hover:bg-amber-500 group-hover:text-black' : 'group-hover:bg-violet-600 group-hover:text-white'}`}>
                                                                <Plus size={14} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                        {filteredItems.length === 0 && (
                                            <div className="col-span-full h-40 flex items-center justify-center text-gray-500 italic">
                                                Item tidak ditemukan
                                            </div>
                                        )}
                                    </div>
                                </>
                             ) : activeTab === 'HISTORY' ? (
                                <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 md:space-y-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-bold text-lg md:text-xl text-white">Riwayat Pesanan</h3>
                                        <div className="px-3 py-1 bg-white/5 rounded-full text-xs text-gray-400">Sesi Saat Ini</div>
                                    </div>

                                    {activeSession?.orders && activeSession.orders.length > 0 ? (
                                        activeSession.orders
                                            .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                                            .map((order: any) => (
                                                <div key={order.id} className="bg-[#15151a] border border-white/5 rounded-2xl p-4 md:p-5 shadow-lg relative overflow-hidden">
                                                    <div className="absolute top-0 right-0 p-3 opacity-10">
                                                        <History size={60} />
                                                    </div>
                                                    <div className="flex justify-between items-start mb-4 relative z-10">
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <div className="font-bold text-white text-base md:text-lg">Order #{order.id.slice(-4)}</div>
                                                                <span className="text-[10px] text-gray-500 bg-black/30 px-2 py-0.5 rounded-md">
                                                                    {new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <span className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${order.status === 'COMPLETED' ? 'bg-green-500/10 border-green-500/20 text-green-500' :
                                                            order.status === 'CANCELLED' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                                                                'bg-yellow-500/10 border-yellow-500/20 text-yellow-500'
                                                            }`}>
                                                            {order.status}
                                                        </span>
                                                    </div>

                                                    <div className="space-y-3 relative z-10">
                                                        {order.type?.startsWith('PACKAGE: ') ? (
                                                            <div className="bg-amber-500/5 rounded-xl border border-amber-500/10 p-3">
                                                                <div className="text-xs font-black text-amber-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                                                    <Package size={12} /> {order.type.replace('PACKAGE: ', '')}
                                                                </div>
                                                                {order.items.map((item: any, idx: number) => (
                                                                    <div key={idx} className="flex justify-between items-center text-sm py-1">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-gray-400 font-medium">{item.qty}x</span>
                                                                            <span className="text-gray-300 text-xs">{item.product?.name || item.name}</span>
                                                                        </div>
                                                                        <span className="text-[10px] font-bold text-green-500">FREE</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            order.items.map((item: any, idx: number) => (
                                                                <div key={idx} className="flex justify-between items-center text-sm py-2 border-b border-white/5 last:border-0">
                                                                    <div className="flex items-center gap-3">
                                                                        <span className="font-bold text-white bg-white/10 w-6 h-6 rounded flex items-center justify-center text-xs">{item.qty}</span>
                                                                        <span className="text-gray-300 line-clamp-1">{item.product?.name || item.name}</span>
                                                                    </div>
                                                                    <div className="text-gray-500 font-mono text-xs">Rp {(item.price * item.qty).toLocaleString()}</div>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>

                                                    <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-center relative z-10">
                                                        <span className="text-gray-400 text-xs font-medium">Total Pesanan</span>
                                                        <span className="font-bold text-white text-base">Rp {order.total.toLocaleString()}</span>
                                                    </div>
                                                </div>
                                            ))
                                    ) : (
                                        <div className="flex flex-col items-center justify-center p-20 text-gray-500 border border-dashed border-white/10 rounded-3xl bg-white/5">
                                            <History size={40} className="mb-4 opacity-50" />
                                            <p>Belum ada pesanan</p>
                                        </div>
                                    )}
                                </div>
                            ) : activeTab === 'PL' ? (
                                <div className="flex-1 overflow-y-auto p-4 md:p-8">
                                    <div className="mb-6">
                                        <h3 className="font-bold text-lg md:text-xl text-white">Manage Pemandu Lagu</h3>
                                        <p className="text-sm text-gray-400">Assign atau hapus PL untuk room ini</p>
                                    </div>
                                    {activeSession && (
                                        <PemanduAssignContent 
                                            pemandu={pemandu}
                                            categories={pemanduCategories}
                                            onAssign={handlePemanduAssign}
                                            onRemove={handlePemanduRemove}
                                            onFinish={handlePemanduFinish}
                                            activeAssignments={activeSession.pemanduAssignments || []}
                                            isPending={isPending}
                                        />
                                    )}
                                </div>
                            ) : (
                                <div className="flex-1 overflow-y-auto p-4 md:p-8">
                                    <div className="mb-6 flex justify-between items-center">
                                        <div>
                                            <h3 className="font-bold text-lg md:text-xl text-white">Paket Promo Tersedia</h3>
                                            <p className="text-sm text-gray-400">Terapkan paket promo ke sesi ini</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {promos.filter((p: any) => p.active && (!p.packageRoomType || p.packageRoomType === activeRoom?.type)).length === 0 ? (
                                            <div className="col-span-full text-center py-10 text-gray-500">Tidak ada paket promo tersedia untuk tipe ruangan ini.</div>
                                        ) : (
                                            promos
                                                .filter((p: any) => p.active && (!p.packageRoomType || p.packageRoomType === activeRoom?.type))
                                                .map((promo: any) => (
                                                    <div key={promo.id} className="bg-[#15151a] border border-white/5 rounded-2xl p-5 hover:bg-white/5 transition-all">
                                                        <div className="flex justify-between items-start mb-3">
                                                            <div>
                                                                <h3 className="font-bold text-white text-lg">{promo.name}</h3>
                                                                <p className="text-gray-400 text-sm">{promo.description || 'Pilih paket ini'}</p>
                                                            </div>
                                                            <span className="bg-amber-500/10 text-amber-400 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-amber-500/20">
                                                                {promo.type}
                                                            </span>
                                                        </div>

                                                        {promo.type === 'PACKAGE' && (
                                                            <div className="grid grid-cols-2 gap-4 mb-4 p-3 bg-black/40 rounded-xl border border-white/5">
                                                                <div>
                                                                    <div className="text-[10px] text-gray-500 uppercase font-bold">Durasi Room</div>
                                                                    <div className="text-white font-bold">{promo.packageDuration} Jam</div>
                                                                </div>
                                                                <div>
                                                                    <div className="text-[10px] text-gray-500 uppercase font-bold">Harga Paket</div>
                                                                    <div className="text-green-400 font-bold">Rp {promo.value.toLocaleString()}</div>
                                                                </div>
                                                            </div>
                                                        )}

                                                        <button
                                                            onClick={() => handleItemClick({ ...promo, itemType: 'PROMO' })}
                                                            disabled={isPending}
                                                            className="w-full py-3 bg-amber-600/20 hover:bg-amber-600 text-amber-400 hover:text-white border border-amber-600/30 rounded-xl font-bold transition-all active:scale-95"
                                                        >
                                                            {isPending ? "Memproses..." : "Tambahkan ke Keranjang"}
                                                        </button>
                                                    </div>
                                                ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className={`
                            md:w-[400px] md:static md:flex md:flex-col md:border-l md:border-white/10 md:bg-[#111]
                            fixed inset-0 z-40 bg-[#111] flex flex-col transition-transform duration-300
                            ${isMobileCartOpen ? 'translate-y-0' : 'translate-y-full md:translate-y-0'}
                        `}>
                            <div className="flex p-4 border-b border-white/10 items-center justify-between md:hidden bg-[#15151a]">
                                <h2 className="text-lg font-bold text-white">Keranjang Anda</h2>
                                <button onClick={() => setIsMobileCartOpen(false)} className="p-2 bg-white/5 rounded-full">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="hidden md:block p-6 border-b border-white/10 bg-[#15151a]">
                                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                    Daftar Pesanan
                                    <span className="bg-violet-600 text-white text-xs px-2 py-0.5 rounded-full">{totalItems}</span>
                                </h2>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#111]">
                                {cart.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-gray-600 space-y-4">
                                        <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center">
                                            <Utensils size={32} opacity={0.4} />
                                        </div>
                                        <p className="text-sm font-medium">{t('pos.empty_cart')}</p>
                                    </div>
                                ) : (
                                    cart.map((item, idx) => (
                                        <div key={idx} className="group flex items-center justify-between bg-[#1a1a20] p-3 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-colors">
                                            <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                                                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/5 overflow-hidden flex-shrink-0">
                                                    <div className="w-full h-full flex items-center justify-center text-gray-700 bg-gradient-to-br from-white/5 to-white/10">
                                                        {item.isPackage ? <Package size={20} /> : <Utensils size={20} />}
                                                    </div>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-white font-bold truncate text-sm">{item.name}</div>
                                                    <div className="text-xs text-gray-400 font-mono mt-1">Rp {(item.price * item.qty).toLocaleString()}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 bg-black rounded-xl p-1 border border-white/10">
                                                <button onClick={() => {
                                                    setCart(prev => prev.map((i, index) => {
                                                        const match = index === idx;
                                                        if (match) return { ...i, qty: Math.max(0, i.qty - 1) };
                                                        return i;
                                                    }).filter(i => i.qty > 0));
                                                }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 hover:text-red-400 transition-colors text-gray-400">
                                                    <Minus size={14} />
                                                </button>
                                                <span className="text-white font-bold w-4 text-center text-sm">{item.qty}</span>
                                                <button onClick={() => {
                                                    if (item.isPackage) {
                                                        const promo = promos.find((p: any) => p.id === item.promoId);
                                                        if (promo) handleItemClick({ ...promo, itemType: 'PROMO' });
                                                    } else {
                                                        addToCart({ id: item.productId, name: item.name, price: item.price, imageUrl: item.imageUrl });
                                                    }
                                                }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 hover:text-green-400 transition-colors text-gray-400">
                                                    <Plus size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Cart Footer */}
                            <div className="p-6 bg-[#15151a] border-t border-white/10 space-y-4 pb-10 md:pb-6">
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between text-gray-400">
                                        <span>{t('pos.subtotal')}</span>
                                        <span>Rp {cart.reduce((a, b) => a + (b.price * b.qty), 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-white font-bold text-xl pt-2 border-t border-white/10">
                                        <span>{t('pos.total')}</span>
                                        <span>Rp {cart.reduce((a, b) => a + (b.price * b.qty), 0).toLocaleString()}</span>
                                    </div>
                                </div>
                                <button
                                    onClick={handleSubmitOrder}
                                    disabled={cart.length === 0 || isPending}
                                    className="w-full py-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:from-gray-800 disabled:to-gray-800 disabled:text-gray-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 text-lg shadow-xl shadow-violet-900/20 active:scale-95 transition-all"
                                >
                                    {isPending ? (
                                        <span className="animate-pulse">Mengirim Pesanan...</span>
                                    ) : (
                                        <>Kirim ke Dapur <Send size={18} /></>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Mobile Floating Action Button (Only visible on mobile when items in cart) */}
                        {!isMobileCartOpen && totalItems > 0 && (
                            <div className="absolute bottom-6 left-0 right-0 px-6 z-30 md:hidden">
                                <button
                                    onClick={() => setIsMobileCartOpen(true)}
                                    className="w-full py-4 bg-violet-600 text-white rounded-2xl shadow-2xl shadow-violet-600/40 flex items-center justify-between px-6 font-bold active:scale-95 transition-transform"
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-sm">{totalItems}</div>
                                        <span>Lihat Keranjang</span>
                                    </div>
                                    <span>Rp {cart.reduce((a, b) => a + (b.price * b.qty), 0).toLocaleString()}</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            )}

            {/* Main Header */}
            <header className="bg-black/40 backdrop-blur-md border-b border-white/5 p-3 md:p-4 flex items-center justify-between z-40 sticky top-0 md:px-8 h-16 md:h-20">
                <div className="flex items-center gap-2 md:gap-4">
                    <div className="w-8 h-8 md:w-10 md:h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 rotate-3">
                        <Utensils className="text-white" size={16} />
                    </div>
                    <div>
                        <h1 className="text-lg md:text-xl font-black text-white tracking-tight uppercase">Station<span className="text-indigo-500">POS</span></h1>
                        <p className="text-[10px] text-green-400 flex items-center gap-1.5 font-bold tracking-widest uppercase opacity-80 hidden md:flex">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse box-glow-green"></span> System Online
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 md:gap-4">
                    {/* View Switcher - HIDDEN ON MOBILE */}
                    <div className="hidden md:flex bg-white/5 p-1 rounded-xl border border-white/10 backdrop-blur-sm">
                        <button
                            onClick={() => setViewMode('GRID')}
                            className={`flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-lg font-bold text-[10px] md:text-xs transition-all ${viewMode === 'GRID' ? 'bg-white text-black shadow-lg shadow-white/10' : 'text-gray-400 hover:text-white'}`}
                        >
                            <Grid size={12} /> <span className="hidden sm:inline">Grid</span>
                        </button>
                        <button
                            onClick={() => setViewMode('MAP')}
                            className={`flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-lg font-bold text-[10px] md:text-xs transition-all ${viewMode === 'MAP' ? 'bg-white text-black shadow-lg shadow-white/10' : 'text-gray-400 hover:text-white'}`}
                        >
                            <MapPin size={12} /> <span className="hidden sm:inline">Map</span>
                        </button>
                        <button
                            onClick={() => setViewMode('PL')}
                            className={`flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-lg font-bold text-[10px] md:text-xs transition-all ${viewMode === 'PL' ? 'bg-white text-black shadow-lg shadow-white/10' : 'text-gray-400 hover:text-white'}`}
                        >
                            <Mic2 size={12} /> <span className="hidden sm:inline">PL Status</span>
                        </button>
                    </div>

                    <div className="h-6 w-px bg-white/10 mx-1 hidden md:block"></div>

                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 px-3 py-1.5 md:px-5 md:py-2.5 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 hover:text-white font-bold transition-all border border-red-500/20 hover:border-red-500 text-xs md:text-sm"
                    >
                        <LogOut size={14} /> <span className="hidden sm:inline">{t('common.logout')}</span>
                    </button>
                </div>
            </header>

            {/* Floor Filter Tabs */}
            <div className="px-4 md:px-8 py-6 flex gap-3 overflow-x-auto bg-[#050508] z-30 sticky top-16 md:top-20 mask-fade-right">
                {floors.map((f: any) => (
                    <button
                        key={f.id}
                        onClick={() => setActiveFloorId(f.id)}
                        className={`group relative px-6 py-3 rounded-2xl font-bold transition-all whitespace-nowrap text-sm flex items-center gap-2 ${activeFloorId === f.id
                            ? 'bg-white text-black pl-5 pr-6 shadow-xl shadow-white/5 scale-105'
                            : 'bg-[#15151a] text-gray-500 border border-white/5 hover:bg-[#202025] hover:text-gray-200'
                            }`}
                    >
                        <Layers size={14} className={activeFloorId === f.id ? "text-violet-600" : "text-gray-600"} />
                        {f.name}
                        {activeFloorId === f.id && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1/2 h-0.5 bg-black/20 rounded-full"></span>}
                    </button>
                ))}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 overflow-hidden relative">
                {viewMode === 'PL' && (
                    <div className="p-4 md:p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 h-full overflow-y-auto custom-scrollbar">
                        {pemanduCategories.map(cat => {
                            const plInCategory = pemandu.filter((p: any) => p.categoryId === cat.id);
                            if (plInCategory.length === 0) return null;

                            return (
                                <div key={cat.id} className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-px flex-1 bg-white/5"></div>
                                        <span 
                                            className="text-[10px] font-black uppercase tracking-[0.3em] py-1 px-4 rounded-full border border-white/5 bg-white/5" 
                                            style={{ color: cat.color }}
                                        >
                                            {cat.name} — Rp {cat.commission.toLocaleString("id-ID")}
                                        </span>
                                        <div className="h-px flex-1 bg-white/5"></div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                                        {plInCategory.map((p: any) => {
                                            const activeAssignment = p.sessionAssignments?.[0];
                                            const isBusy = !!activeAssignment;
                                            const roomName = activeAssignment?.session?.room?.name;

                                            return (
                                                <div 
                                                    key={p.id}
                                                    className={`group relative aspect-[3/4] rounded-2xl overflow-hidden border transition-all ${isBusy ? 'border-orange-500/50 opacity-80' : 'border-white/5 bg-[#111116] hover:border-violet-500/50 hover:shadow-2xl hover:shadow-violet-500/10'}`}
                                                >
                                                    {p.photo ? (
                                                        <img src={p.photo} alt={p.namaAlias} className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-700" />
                                                    ) : (
                                                        <div className="w-full h-full bg-[#1a1a20] flex items-center justify-center text-gray-800">
                                                            <Mic2 size={40} />
                                                        </div>
                                                    )}
                                                    
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent flex flex-col justify-end p-4">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <div className={`w-1.5 h-1.5 rounded-full ${isBusy ? 'bg-orange-500 animate-pulse' : 'bg-green-500'}`}></div>
                                                            <span className="text-[8px] font-black uppercase tracking-widest text-gray-200">
                                                                {isBusy ? 'Busy' : 'Available'}
                                                            </span>
                                                        </div>
                                                        <h4 className="text-sm font-bold text-white truncate">{p.namaAlias}</h4>
                                                        {isBusy && (
                                                            <div className="mt-1 text-[9px] font-bold text-orange-400 bg-orange-400/10 px-1.5 py-0.5 rounded w-fit uppercase">
                                                                Room {roomName}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}

                        {pemandu.length === 0 && (
                            <div className="text-center py-20 bg-white/5 rounded-3xl border-2 border-dashed border-white/5">
                                <Mic2 className="mx-auto h-12 w-12 text-gray-600 mb-4 opacity-20" />
                                <p className="text-gray-500 italic">Tidak ada Pemandu Lagu yang aktif saat ini.</p>
                            </div>
                        )}
                    </div>
                )}

                {viewMode === 'MAP' ? (
                    <div className="w-full h-full bg-[#050508] overflow-auto flex items-center justify-center relative touch-pan-x touch-pan-y custom-cursor">
                        {/* Improved Grid Background */}
                        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
                            backgroundImage: `
                                linear-gradient(to right, #ffffff 1px, transparent 1px),
                                linear-gradient(to bottom, #ffffff 1px, transparent 1px)
                            `,
                            backgroundSize: '40px 40px',
                            minWidth: '100%',
                            minHeight: '100%'
                        }} />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#050508] to-transparent h-40 bottom-0 pointer-events-none"></div>

                        {/* Render Rooms on Map */}
                        {(() => {
                            // Dynamic Map Sizing
                            const currentFloorRooms = rooms.filter(r => r.floorId === activeFloorId);
                            let maxX = 0;
                            let maxY = 0;

                            currentFloorRooms.forEach(r => {
                                const right = (r.x || 0) + (r.width || 100);
                                const bottom = (r.y || 0) + (r.height || 100);
                                if (right > maxX) maxX = right;
                                if (bottom > maxY) maxY = bottom;
                            });

                            // Add padding
                            const mapWidth = Math.max(1000, maxX + 200);
                            const mapHeight = Math.max(600, maxY + 200);

                            return (
                                <div className="relative shadow-2xl shadow-black rounded-3xl bg-[#0a0a0f] border border-white/5 transition-all duration-300"
                                    style={{
                                        width: `${mapWidth}px`,
                                        height: `${mapHeight}px`,
                                        transform: 'scale(1)',
                                        transformOrigin: 'center'
                                    }}>
                                    {currentFloorRooms.map(room => {
                                        const isOccupied = room.status === "OCCUPIED" && room.sessions && room.sessions.length > 0;
                                        const width = room.width || 100;
                                        const height = room.height || 100;

                                        return (
                                            <div
                                                key={room.id}
                                                onClick={() => handleRoomClick(room)}
                                                style={{
                                                    position: 'absolute',
                                                    left: room.x || 0,
                                                    top: room.y || 0,
                                                    width: width,
                                                    height: height,
                                                    borderRadius: room.shape === 'ROUND' || room.type === 'TABLE' ? '9999px' : '16px',
                                                }}
                                                className={`group cursor-pointer transition-all duration-300 hover:scale-[1.03] hover:-translate-y-1 flex flex-col items-center justify-center z-10
                                                    ${isOccupied
                                                        ? 'bg-gradient-to-br from-violet-600 to-indigo-900 border-2 border-white/20 text-white shadow-xl shadow-violet-600/30'
                                                        : 'bg-[#15151a] border-2 border-cyan-500/30 text-cyan-400/80 shadow-[0_0_15px_rgba(6,182,212,0.15)] hover:border-cyan-400 hover:shadow-[0_0_25px_rgba(6,182,212,0.4)] hover:text-cyan-100 hover:scale-[1.05]'
                                                    }
                                                `}
                                            >
                                                <div className="flex flex-col items-center gap-1">
                                                    <span className={`font-black text-sm uppercase tracking-wide px-2 py-0.5 rounded ${isOccupied ? 'bg-black/20 backdrop-blur-sm' : ''}`}>{room.name}</span>
                                                    {isOccupied && (
                                                        <div className="flex items-center gap-1 text-[10px] bg-white text-black px-2 py-0.5 rounded-full font-bold shadow-sm">
                                                            <User size={8} />
                                                            <span className="max-w-[60px] truncate">{room.sessions[0].guestName}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            );
                        })()}
                    </div>
                ) : (
                    /* Grid View Clone */
                    <div className="h-full p-8 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 content-start overflow-y-auto pb-40">
                        {rooms.filter(r => r.floorId === activeFloorId).map((room: any) => {
                            const isOccupied = room.status === "OCCUPIED" && room.sessions && room.sessions.length > 0;
                            return (
                                <button
                                    key={room.id}
                                    onClick={() => handleRoomClick(room)}
                                    className={`relative aspect-square p-6 rounded-3xl border-2 flex flex-col items-center justify-center gap-3 transition-all duration-300 group
                                        ${isOccupied
                                            ? 'bg-gradient-to-br from-violet-600/40 to-indigo-900/40 border-violet-500/50 hover:bg-violet-600/50 backdrop-blur-sm shadow-lg shadow-violet-500/20'
                                            : 'bg-[#15151a] border-cyan-500/20 text-cyan-100/70 hover:border-cyan-400 hover:bg-[#1a1a22] hover:shadow-[0_0_20px_rgba(6,182,212,0.2)]'
                                        }`}
                                >
                                    <span className={`text-2xl font-black ${isOccupied ? 'text-white' : 'text-gray-600 group-hover:text-gray-400'}`}>{room.name}</span>
                                    {isOccupied ? (
                                        <div className="flex items-center gap-1.5 text-violet-200 text-sm bg-violet-500/20 px-3 py-1 rounded-full border border-violet-500/30">
                                            <User size={12} /> <span className="max-w-[80px] truncate">{room.sessions[0].guestName}</span>
                                        </div>
                                    ) : (
                                        <span className="text-xs font-bold text-cyan-500/50 uppercase tracking-widest group-hover:text-cyan-400">Available</span>
                                    )}

                                    {isOccupied && <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.5)]"></span>}
                                </button>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Simple Footer/Status Bar */}
            <div className="h-8 bg-black/80 text-[10px] text-gray-600 flex items-center justify-center border-t border-white/5 tracking-widest uppercase">
                AA Karaoke System v2.0 &bull; Licensed
            </div>

            {/* NOTIFICATION MODAL */}
            {notification.isOpen && (
                <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-[#15151a] border border-white/10 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative overflow-hidden">
                        <div className={`absolute top-0 left-0 right-0 h-1.5 ${notification.type === 'success' ? 'bg-green-500' :
                            notification.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
                            }`} />

                        <div className="text-center mb-6 pt-2">
                            <div className={`w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center ${notification.type === 'success' ? 'bg-green-500/20 text-green-500' :
                                notification.type === 'error' ? 'bg-red-500/20 text-red-500' : 'bg-blue-500/20 text-blue-500'
                                }`}>
                                {notification.type === 'success' && <Utensils size={32} />}
                                {notification.type === 'error' && <X size={32} />}
                                {notification.type === 'info' && <User size={32} />}
                            </div>

                            <h3 className="text-xl font-bold text-white mb-2">{notification.title}</h3>
                            <p className="text-gray-400 text-sm leading-relaxed">{notification.message}</p>
                        </div>

                        <button
                            onClick={closeNotification}
                            className="w-full py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Package Choice Modal */}
            <Modal
                isOpen={isPackageChoiceOpen}
                onClose={() => {
                    setIsPackageChoiceOpen(false);
                    setSelectedPromoId(null);
                }}
                title="Pilih Item Paket"
            >
                <PackageChoiceModal 
                    choices={currentPackageChoices}
                    products={products}
                    onConfirm={(selections) => {
                        handleApplyPackageWithChoices(selections);
                    }}
                    onClose={() => {
                        setIsPackageChoiceOpen(false);
                        setSelectedPromoId(null);
                    }}
                />
            </Modal>
        </div>
    );
}
