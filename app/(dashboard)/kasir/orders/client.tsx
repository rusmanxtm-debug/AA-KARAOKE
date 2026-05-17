"use client";

import { useState, useEffect } from "react";
import { Coffee, Clock, Check, ChefHat, AlertCircle, Search } from "lucide-react";
import { useRouter } from "next/navigation";

export default function OrderMonitorClient({ initialOrders }: { initialOrders: any[] }) {
    const [orders, setOrders] = useState(initialOrders);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setOrders(initialOrders);
        setIsRefreshing(false);
    }, [initialOrders]);

    // Socket.IO Realtime Updates
    useEffect(() => {
        // Dynamic import to avoid SSR issues with socket.io-client
        let socket: any;
        const initSocket = async () => {
            const { io } = await import("socket.io-client");
            const socketUrl = `http://${window.location.hostname}`;
            socket = io(socketUrl);

            socket.on("connect", () => {
                console.log("[OrderMonitor] Connected to socket");
            });

            socket.on("new-order", () => {
                console.log("[OrderMonitor] New order received");
                router.refresh();
            });

            socket.on("order-update", () => {
                console.log("[OrderMonitor] Order updated");
                router.refresh();
            });
        };
        initSocket();

        return () => {
            if (socket) socket.disconnect();
        };
    }, [router]);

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
                        F&B Order Status
                        {isRefreshing && (
                            <span className="text-[10px] font-normal text-violet-400 animate-pulse px-2 py-0.5 bg-violet-400/10 rounded-full border border-violet-400/20 uppercase tracking-widest">
                                Updating...
                            </span>
                        )}
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">Cashier Watchlist (View Only)</p>
                </div>

                <div className="flex gap-4 items-center">
                    <div className="text-xs font-bold text-gray-500 flex items-center gap-2 mr-4">
                        <div className="w-2 h-2 rounded-full bg-violet-500 animate-pulse"></div>
                        LIVE MONITORING
                    </div>
                </div>
            </header>

            {/* Kanban Board - READ ONLY */}
            <div className="flex-1 flex gap-8 min-h-0">
                {/* Column: PENDING */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center justify-between mb-6 px-1">
                        <div className="flex items-center gap-2 text-yellow-500 uppercase text-xs font-black tracking-widest">
                            <AlertCircle size={14} /> PENDING APPROVAL
                        </div>
                        <span className="bg-yellow-500/10 text-yellow-500 text-[10px] px-2 py-0.5 rounded-full font-bold">{pendingOrders.length}</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {pendingOrders.map(order => (
                            <MonitorCard key={order.id} order={order} borderColor="border-yellow-500/10" timeAgo={getTimeAgo(order.createdAt)} />
                        ))}
                        {pendingOrders.length === 0 && <EmptyState text="No pending orders" />}
                    </div>
                </div>

                {/* Column: PREPARING */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center justify-between mb-6 px-1">
                        <div className="flex items-center gap-2 text-blue-500 uppercase text-xs font-black tracking-widest">
                            <ChefHat size={14} /> PREPARING
                        </div>
                        <span className="bg-blue-500/10 text-blue-500 text-[10px] px-2 py-0.5 rounded-full font-bold">{preparingOrders.length}</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {preparingOrders.map(order => (
                            <MonitorCard key={order.id} order={order} borderColor="border-blue-500/10" timeAgo={getTimeAgo(order.createdAt)} />
                        ))}
                        {preparingOrders.length === 0 && <EmptyState text="No orders preparing" />}
                    </div>
                </div>

                {/* Column: READY */}
                <div className="flex-1 flex flex-col min-w-[350px]">
                    <div className="flex items-center justify-between mb-6 px-1">
                        <div className="flex items-center gap-2 text-green-500 uppercase text-xs font-black tracking-widest">
                            <Check size={14} /> READY TO SERVE
                        </div>
                        <span className="bg-green-500/10 text-green-500 text-[10px] px-2 py-0.5 rounded-full font-bold">{readyOrders.length}</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {readyOrders.map(order => (
                            <MonitorCard key={order.id} order={order} borderColor="border-green-500/10" timeAgo={getTimeAgo(order.createdAt)} />
                        ))}
                        {readyOrders.length === 0 && <EmptyState text="No orders ready" />}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MonitorCard({ order, borderColor, timeAgo }: any) {
    if (!order) return null;

    return (
        <div className={`bg-[#0f0f13] border ${borderColor} rounded-xl p-5 shadow-sm`}>
            <div className="flex justify-between items-start mb-3">
                <h3 className="text-lg font-bold text-white">
                    {order.session?.room?.name || order.room?.name || "Direct Order"}
                </h3>
                <div className="text-[10px] text-gray-600 bg-white/5 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Clock size={10} /> {timeAgo}
                </div>
            </div>

            <div className="text-xs text-gray-500 mb-4 mt-[-4px]">
                {order.session?.guestName || "Walk-in Guest"}
            </div>

            <div className="space-y-2">
                {order.items?.map((item: any) => (
                    <div key={item.id} className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                        <div className="text-xs font-medium text-gray-300 truncate pr-2">
                            {item.product?.name || "Unknown Product"}
                        </div>
                        <div className="text-[10px] font-black text-white bg-white/10 px-2 py-1 rounded">
                            x{item.qty}
                        </div>
                    </div>
                ))}
                {(!order.items || order.items.length === 0) && (
                    <div className="text-[10px] text-gray-700 italic">No items in order</div>
                )}
            </div>
        </div>
    );
}

function EmptyState({ text }: { text: string }) {
    return (
        <div className="h-32 border border-dashed border-white/5 rounded-2xl flex items-center justify-center text-gray-800 text-xs italic">
            {text}
        </div>
    );
}
