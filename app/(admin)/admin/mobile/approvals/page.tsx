"use client";

import { useState, useEffect, useTransition } from "react";
import { getPendingApprovals, approveOrderAction } from "@/app/actions/approvals";
import { approvePurchaseOrder } from "@/app/actions/purchasing";
import { Check, X, AlertCircle, ShoppingCart, User, Clock, Package, DollarSign } from "lucide-react";

export default function MobileApprovalsPage() {
    const [approvals, setApprovals] = useState<any>({ purchaseOrders: [], orders: [] });
    const [isPending, startTransition] = useTransition();

    const loadData = async () => {
        const data = await getPendingApprovals();
        setApprovals(data);
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleApprovePO = async (id: string) => {
        startTransition(async () => {
            await approvePurchaseOrder(id);
            await loadData();
        });
    };

    const handleApproveOrder = async (id: string, action: 'VOID' | 'REJECT') => {
        startTransition(async () => {
            await approveOrderAction(id, action);
            await loadData();
        });
    };

    const totalCount = approvals.purchaseOrders.length + approvals.orders.length;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">Pusat Persetujuan</h2>
                    <p className="text-xs text-gray-500 uppercase font-bold tracking-widest">{totalCount} Permintaan Menunggu</p>
                </div>
                {totalCount > 0 && (
                    <div className="w-10 h-10 bg-amber-500/20 rounded-2xl flex items-center justify-center text-amber-500 border border-amber-500/30 animate-pulse">
                        <AlertCircle size={20} />
                    </div>
                )}
            </div>

            {totalCount === 0 && (
                <div className="text-center py-20 bg-[#111116] rounded-[2.5rem] border border-dashed border-white/10">
                    <Check size={48} className="mx-auto text-green-500/50 mb-4" />
                    <p className="text-gray-500 font-medium">Semua permintaan sudah diproses!</p>
                </div>
            )}

            {/* Section: Order Voids */}
            {approvals.orders.length > 0 && (
                <div className="space-y-4">
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em] ml-2">Pembatalan Pesanan (Void)</h3>
                    {approvals.orders.map((order: any) => (
                        <div key={order.id} className="bg-[#111116] border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/2">
                                <div className="flex items-center gap-2">
                                    <ShoppingCart size={16} className="text-violet-400" />
                                    <span className="text-xs font-bold text-white uppercase">{order.session?.room?.name || "Direct Sale"}</span>
                                </div>
                                <span className="text-[10px] text-gray-500 font-mono">#{order.id.slice(-6)}</span>
                            </div>
                            <div className="p-4 space-y-4">
                                <div>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase mb-2">Alasan Pembatalan:</p>
                                    <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-2xl text-red-200 text-xs italic">
                                        "{order.voidReason || 'Tidak ada alasan spesifik'}"
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    {order.items.map((item: any) => (
                                        <div key={item.id} className="flex justify-between text-xs">
                                            <span className="text-gray-400">{item.qty}x {item.product.name}</span>
                                            <span className="text-white font-mono">Rp {item.price.toLocaleString("id-ID")}</span>
                                        </div>
                                    ))}
                                    <div className="pt-2 border-t border-white/5 flex justify-between">
                                        <span className="text-sm font-bold text-white">Total</span>
                                        <span className="text-sm font-bold text-green-400">Rp {order.total.toLocaleString("id-ID")}</span>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => handleApproveOrder(order.id, 'REJECT')}
                                        disabled={isPending}
                                        className="flex-1 py-3 bg-white/5 rounded-2xl text-gray-400 font-bold text-xs active:scale-95 transition-all"
                                    >
                                        Tolak
                                    </button>
                                    <button 
                                        onClick={() => handleApproveOrder(order.id, 'VOID')}
                                        disabled={isPending}
                                        className="flex-1 py-3 bg-red-600 rounded-2xl text-white font-bold text-xs shadow-lg shadow-red-600/20 active:scale-95 transition-all"
                                    >
                                        Setujui Void
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Section: Purchase Orders */}
            {approvals.purchaseOrders.length > 0 && (
                <div className="space-y-4">
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em] ml-2">Purchase Orders</h3>
                    {approvals.purchaseOrders.map((po: any) => (
                        <div key={po.id} className="bg-[#111116] border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/2">
                                <div className="flex items-center gap-2">
                                    <Package size={16} className="text-blue-400" />
                                    <span className="text-xs font-bold text-white uppercase">{po.supplier?.name}</span>
                                </div>
                                <span className="text-[10px] text-gray-500 font-mono">PO-#{po.id.slice(-6)}</span>
                            </div>
                            <div className="p-4 space-y-4">
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-2 text-xs text-gray-400">
                                        <DollarSign size={14} />
                                        <span>Total Belanja:</span>
                                    </div>
                                    <span className="text-sm font-bold text-green-400">Rp {po.totalAmount.toLocaleString("id-ID")}</span>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Items:</p>
                                    {po.items.map((item: any, idx: number) => (
                                        <div key={idx} className="text-[10px] text-gray-400 flex justify-between">
                                            <span>• {item.itemName}</span>
                                            <span>{item.quantity} pcs</span>
                                        </div>
                                    ))}
                                </div>
                                <button 
                                    onClick={() => handleApprovePO(po.id)}
                                    disabled={isPending}
                                    className="w-full py-3 bg-violet-600 rounded-2xl text-white font-bold text-xs shadow-lg shadow-violet-600/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    <Check size={16} />
                                    Setujui Pesanan
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
