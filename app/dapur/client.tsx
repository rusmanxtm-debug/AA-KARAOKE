"use client";

import { useState, useTransition, useEffect } from "react";
import { ChefHat, Clock, Check, Play, X, Bell, Coffee, GlassWater, Utensils, AlertCircle, Lock, RefreshCcw } from "lucide-react";
import { updateOrderStatus, declineOrder, declineOrderItem, updateOrderItemQuantity } from "@/app/actions/kitchen";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Pencil } from "lucide-react"; // Import Pencil icon // Added

export default function KitchenClient({ initialOrders }: { initialOrders: any[] }) {
    const { t } = useLanguage(); // Added hook
    const [orders, setOrders] = useState(initialOrders);
    const [isPending, startTransition] = useTransition();
    const [isRefreshing, setIsRefreshing] = useState(false);
    const router = useRouter();

    const refreshData = () => {
        setIsRefreshing(true);
        startTransition(() => {
            router.refresh();
            setTimeout(() => setIsRefreshing(false), 1000); // Visual delay
        });
    };

    // Polling Fallback (every 15s)
    useEffect(() => {
        const interval = setInterval(() => {
            console.log("[Kitchen] Polling for updates...");
            startTransition(() => router.refresh());
        }, 15000);
        return () => clearInterval(interval);
    }, [router]);

    // Auth Modal State
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [selectedItemId, setSelectedItemId] = useState<string | null>(null); // New state for Item Decline
    const [selectedItemQty, setSelectedItemQty] = useState<number>(0); // Current Qty of selected item
    const [newQty, setNewQty] = useState<string>(""); // Input for new qty
    const [isEditMode, setIsEditMode] = useState(false); // Flag for Edit vs Decline
    const [pin, setPin] = useState("");
    const [reason, setReason] = useState("");
    const [authError, setAuthError] = useState("");

    useEffect(() => {
        setOrders(initialOrders);
        setIsRefreshing(false);
    }, [initialOrders]);

    // Socket.IO Realtime Updates
    useEffect(() => {
        let socket: any;
        const initSocket = async () => {
            const { io } = await import("socket.io-client");
            const socketUrl = `http://${window.location.hostname}`;
            socket = io(socketUrl);

            socket.on("connect", () => console.log("[Kitchen] Connected to socket"));

            socket.on("new-order", () => {
                console.log("[Kitchen] New order received");
                startTransition(() => router.refresh());
            });

            socket.on("order-update", () => {
                console.log("[Kitchen] Order updated");
                startTransition(() => router.refresh());
            });
        };
        initSocket();

        return () => {
            if (socket) socket.disconnect();
        }
    }, [router]);

    // ... handleUpdateStatus ...
    const handleUpdateStatus = (orderId: string, status: "PENDING" | "PREPARING" | "READY_TO_SERVE" | "COMPLETED" | "CANCELLED") => {
        if (status === "CANCELLED") {
            setSelectedOrderId(orderId);
            setSelectedItemId(null); // Reset item selection for full order decline
            setPin("");
            setReason("");
            setAuthError("");
            setIsAuthModalOpen(true);
            return;
        }

        startTransition(async () => {
            await updateOrderStatus(orderId, status);
            router.refresh();
        });
    };

    // ... rest of handlers ...
    const handleDeclineItem = (orderId: string, itemId: string) => {
        setSelectedOrderId(orderId);
        setSelectedItemId(itemId);
        setIsEditMode(false);
        setPin("");
        setReason("");
        setAuthError("");
        setIsAuthModalOpen(true);
    }

    const handleEditItem = (orderId: string, itemId: string, currentQty: number) => {
        setSelectedOrderId(orderId);
        setSelectedItemId(itemId);
        setSelectedItemQty(currentQty);
        setNewQty(currentQty.toString());
        setIsEditMode(true);
        setPin("");
        setReason("");
        setAuthError("");
        setIsAuthModalOpen(true);
    }

    const handleDeclineConfirm = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedOrderId) return;

        startTransition(async () => {
            let result;
            if (isEditMode && selectedItemId) {
                // Partial Update
                const qty = parseInt(newQty);
                if (isNaN(qty) || qty < 0 || qty >= selectedItemQty) {
                    setAuthError("Invalid Quantity");
                    return;
                }
                result = await updateOrderItemQuantity(selectedOrderId, selectedItemId, qty, pin, reason);

            } else if (selectedItemId) {
                // Decline Single Item
                result = await declineOrderItem(selectedOrderId, selectedItemId, pin, reason);
            } else {
                // Decline Full Order
                result = await declineOrder(selectedOrderId, pin, reason);
            }

            if (result.error) {
                setAuthError(result.error);
            } else {
                setIsAuthModalOpen(false);
                setIsAuthModalOpen(false);
                setSelectedOrderId(null);
                setSelectedItemId(null);
                setIsEditMode(false);
                setPin("");
                setReason("");
                router.refresh();
            }
        });
    };

    const pendingOrders = orders.filter(o => o.status === "PENDING" || o.status === "PENDING_KITCHEN");
    const preparingOrders = orders.filter(o => o.status === "PREPARING");
    const readyOrders = orders.filter(o => o.status === "READY_TO_SERVE");

    const getTimeAgo = (date: Date) => {
        const diff = Math.floor((new Date().getTime() - new Date(date).getTime()) / 60000);
        if (diff < 1) return "Just now";
        return `${diff}m ago`;
    };

    return (
        <div className="p-8 h-screen flex flex-col bg-[#050508] text-white overflow-hidden">
            {/* Header */}
            <header className="flex items-center justify-between mb-10 shrink-0">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                        {t('kitchen.title')}
                        {isRefreshing && (
                            <span className="text-[10px] font-normal text-violet-400 animate-pulse px-2 py-0.5 bg-violet-400/10 rounded-full border border-violet-400/20 uppercase tracking-widest">
                                Syncing...
                            </span>
                        )}
                        <button
                            onClick={refreshData}
                            className="ml-2 p-2 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-all"
                            title="Force Refresh"
                        >
                            <RefreshCcw size={18} className={isRefreshing ? "animate-spin" : ""} />
                        </button>
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">{t('kitchen.subtitle')}</p>
                </div>

                <div className="flex gap-3">
                    <div className="px-4 py-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-xl font-bold flex items-center gap-2">
                        <span className="text-lg">{pendingOrders.length}</span>
                        <span className="text-xs uppercase tracking-tighter">{t('kitchen.pending')}</span>
                    </div>
                    <div className="px-4 py-2 bg-blue-500/10 border border-blue-500/20 text-blue-500 rounded-xl font-bold flex items-center gap-2">
                        <span className="text-lg">{preparingOrders.length}</span>
                        <span className="text-xs uppercase tracking-tighter">{t('kitchen.cooking')}</span>
                    </div>
                </div>
            </header>

            {/* Kanban Board */}
            <div className="flex-1 flex gap-8 min-h-0">
                {/* Column: PENDING */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center gap-2 mb-6 text-yellow-500 uppercase text-xs font-black tracking-widest px-1">
                        <AlertCircle size={14} /> {t('kitchen.pending_approval')}
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {pendingOrders.map(order => (
                            <OrderCard
                                key={order.id}
                                order={order}
                                borderColor="border-yellow-500/30"
                                timeAgo={getTimeAgo(order.createdAt)}
                                onItemDecline={handleDeclineItem} // Pass handler
                                onItemEdit={handleEditItem}
                                canDeclineItems={true}
                            >
                                <div className="flex gap-2 mt-4 pt-4 border-t border-white/5">
                                    <button
                                        onClick={() => handleUpdateStatus(order.id, "CANCELLED")}
                                        disabled={isPending}
                                        className="flex-1 py-2 text-red-500 hover:bg-red-500/10 border border-red-500/20 rounded-lg text-sm font-bold transition-all"
                                    >
                                        {t('common.cancel')}
                                    </button>
                                    <button
                                        onClick={() => handleUpdateStatus(order.id, "PREPARING")}
                                        disabled={isPending}
                                        className="flex-[2] py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition-all"
                                    >
                                        {t('kitchen.accept')}
                                    </button>
                                </div>
                            </OrderCard>
                        ))}
                        {pendingOrders.length === 0 && <EmptyState text="No pending requests" />}
                    </div>
                </div>

                {/* Column: PREPARING */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center gap-2 mb-6 text-blue-500 uppercase text-xs font-black tracking-widest px-1">
                        <ChefHat size={14} /> {t('kitchen.preparing')}
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {preparingOrders.map(order => (
                            <OrderCard
                                key={order.id}
                                order={order}
                                borderColor="border-blue-500/30"
                                timeAgo={getTimeAgo(order.createdAt)}
                            >
                                <div className="mt-4 pt-4 border-t border-white/5">
                                    <button
                                        onClick={() => handleUpdateStatus(order.id, "READY_TO_SERVE")}
                                        disabled={isPending}
                                        className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-bold transition-all"
                                    >
                                        {t('kitchen.mark_ready')}
                                    </button>
                                </div>
                            </OrderCard>
                        ))}
                        {preparingOrders.length === 0 && <EmptyState text="Nothing cooking" />}
                    </div>
                </div>

                {/* Column: READY */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center gap-2 mb-6 text-green-500 uppercase text-xs font-black tracking-widest px-1">
                        <Check size={14} /> {t('kitchen.ready_serve')}
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {readyOrders.map(order => (
                            <OrderCard
                                key={order.id}
                                order={order}
                                borderColor="border-green-500/30"
                                timeAgo={getTimeAgo(order.createdAt)}
                            >
                                <div className="mt-4 pt-4 border-t border-white/5">
                                    <button
                                        onClick={() => handleUpdateStatus(order.id, "COMPLETED")}
                                        disabled={isPending}
                                        className="w-full py-2 text-green-500 hover:bg-green-500/10 border border-green-500/20 rounded-lg text-sm font-bold transition-all"
                                    >
                                        {t('kitchen.mark_served')}
                                    </button>
                                </div>
                            </OrderCard>
                        ))}
                        {readyOrders.length === 0 && <EmptyState text="No ready items" />}
                    </div>
                </div>
            </div>

            {/* Auth Modal */}
            <Modal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} title="Manager Authorization">
                <form onSubmit={handleDeclineConfirm} className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-start gap-3">
                        <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={20} />
                        <div>
                            <h4 className="font-bold text-red-500 text-sm">Warning: Irreversible Action</h4>
                            <p className="text-gray-400 text-xs mt-1">
                                {isEditMode
                                    ? `Adjusting quantity from ${selectedItemQty} to ${newQty}. Stock will be restored for the difference.`
                                    : (selectedItemId
                                        ? "Declining this ITEM will remove it from the bill and restore stock."
                                        : "Declining this ORDER will revert the transaction amount and restore inventory stock.")}
                                Action requires Manager PIN.
                            </p>
                        </div>
                    </div>

                    {isEditMode && (
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">New Quantity (Max {selectedItemQty - 1})</label>
                            <input
                                type="number"
                                value={newQty}
                                onChange={(e) => setNewQty(e.target.value)}
                                max={selectedItemQty - 1}
                                min={0}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                    )}

                    {!isEditMode && selectedItemId && (
                        <div className="bg-white/5 p-3 rounded-lg flex justify-between items-center text-sm border border-white/10">
                            <span className="text-gray-400">Decline Target:</span>
                            <span className="font-bold text-white">Single Item</span>
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Reason (Optional)</label>
                        <input
                            type="text"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="w-full bg-[#111116] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            placeholder="e.g. Sold out, Guest cancelled, Mistake"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Enter Manager PIN / Password</label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                            <input
                                type="password"
                                value={pin}
                                onChange={(e) => setPin(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-violet-500 transition-colors font-mono tracking-widest text-center text-lg"
                                placeholder="••••••••"
                                autoFocus
                            />
                        </div>
                        {authError && <p className="text-red-500 text-xs font-bold text-center animate-pulse">{authError}</p>}
                    </div>

                    <div className="pt-2 flex gap-3">
                        <button
                            type="button"
                            onClick={() => setIsAuthModalOpen(false)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isPending || pin.length < 4}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isPending
                                ? "Verifying..."
                                : isEditMode
                                    ? "Confirm Adjustment"
                                    : (selectedItemId ? "Confirm Item Decline" : "Confirm Full Decline")
                            }
                        </button>
                    </div>
                </form>
            </Modal>
        </div >
    );
}

function OrderCard({ order, borderColor, timeAgo, children, onItemDecline, onItemEdit, canDeclineItems }: any) {
    return (
        <div className={`bg-[#0f0f13] border ${borderColor} rounded-xl p-5 shadow-lg group hover:bg-[#15151b] transition-all`}>
            <div className="flex justify-between items-start mb-3">
                <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                    {order.session?.room?.name || "Direct Order"}
                </h3>
                <div className="text-[10px] text-gray-600 bg-white/5 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Clock size={10} /> {timeAgo}
                </div>
            </div>

            <div className="text-xs text-gray-500 mb-4 mt-[-4px]">
                {order.session?.guestName || "Walk-in Guest"}
            </div>

            <div className="space-y-3">
                {order.items.map((item: any) => (
                    <div key={item.id} className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5 group/item">
                        <div className="flex items-center gap-2 overflow-hidden">
                            {canDeclineItems && (
                                <div className="flex gap-1">
                                    <button
                                        onClick={() => onItemEdit(order.id, item.id, item.qty)}
                                        className="text-gray-600 hover:text-blue-400 transition-colors p-1"
                                        title="Edit Quantity"
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        onClick={() => onItemDecline(order.id, item.id)}
                                        className="text-gray-600 hover:text-red-500 transition-colors p-1"
                                        title="Decline Item"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                            <div className="text-sm font-medium text-gray-300 truncate pr-2">
                                {item.product.name}
                            </div>
                        </div>
                        <div className="text-xs font-black text-white bg-white/10 px-2 py-1 rounded">
                            x{item.qty}
                        </div>
                    </div>
                ))}
            </div>

            {children}
        </div>
    );
}

function EmptyState({ text }: { text: string }) {
    return (
        <div className="h-32 border border-dashed border-white/5 rounded-2xl flex items-center justify-center text-gray-700 text-sm italic">
            {text}
        </div>
    );
}

