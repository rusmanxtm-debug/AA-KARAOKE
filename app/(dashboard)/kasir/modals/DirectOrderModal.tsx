"use client";

import React, { useTransition, useEffect } from "react";
import { Search, Plus, Package, Loader2 } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { createDirectOrder } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { PaymentMethod } from "@/types/kasir";
import type { ReceiptData, DirectOrderSnapshot } from "@/types/receipt";

// New Refactored Pieces
import { usePaymentState } from "@/app/(dashboard)/kasir/hooks/usePaymentState";
import { calculateDirectOrderTotals } from "@/app/(dashboard)/kasir/utils/cartCalculator";
import { buildDirectOrderReceipt } from "@/app/(dashboard)/kasir/utils/receiptBuilder";

// UI Components
import { PaymentMethodSelector } from "../components/checkout/PaymentMethodSelector";
import { CashInputSection } from "../components/checkout/CashInputSection";
import { DiscountSection } from "../components/checkout/DiscountSection";

type CartItem = any;

type Props = {
    isOpen: boolean;
    onClose: () => void;
    products: any[];
    promos: any[];
    // Cart
    orderItems: CartItem[];
    addToOrder: (item: any) => void;
    removeFromOrder: (id: number, isPackage?: boolean) => void;
    addPackageToOrder: (promo: any, selections?: any) => void;
    clearCart: () => void;
    // UI State
    orderSearchTerm: string;
    setOrderSearchTerm: (term: string) => void;
    activeOrderCategory: string;
    setActiveOrderCategory: (cat: string) => void;
    // Global deps
    taxRate: number;
    serviceRate: number;
    calculateQrisFee: (amount: number) => number;
    currentUser: any;
    // Output
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
    onQrisTrigger: (orderId: string, totalAmount: number, directData: DirectOrderSnapshot) => void;
    onReceiptReady: (receipt: ReceiptData) => void;
};

export function DirectOrderModal(props: Props) {
    const {
        isOpen, onClose, products, promos,
        orderItems, addToOrder, removeFromOrder, addPackageToOrder, clearCart,
        orderSearchTerm, setOrderSearchTerm, activeOrderCategory, setActiveOrderCategory,
        taxRate, serviceRate, calculateQrisFee, currentUser,
        onSuccess, onError, onQrisTrigger, onReceiptReady
    } = props;

    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    // Localized Payment State
    const {
        paymentMethod, setPaymentMethod,
        paymentRef, setPaymentRef,
        amountTendered, setAmountTendered,
        manualDiscount, setManualDiscount,
        manualDiscountPercent, setManualDiscountPercent,
        isDiscountUnlocked, setIsPinModalOpen,
        resetPaymentState
    } = usePaymentState();

    useEffect(() => {
        if (!isOpen) resetPaymentState();
    }, [isOpen]);

    // Unified Items
    const unifiedItems = [
        ...products.map((p) => ({ ...p, itemType: "PRODUCT" })),
        ...promos.filter((p) => p.active && (p.type === "PACKAGE" || p.type === "FREEBIE"))
            .map((p) => ({ ...p, itemType: "PROMO", price: p.value }))
    ];

    const filteredItems = unifiedItems.filter((item) => {
        const matchesSearch = item.name.toLowerCase().includes(orderSearchTerm.toLowerCase());
        const matchesCategory = activeOrderCategory === "ALL" || (item.category || "PROMO") === activeOrderCategory;
        return matchesSearch && matchesCategory;
    });

    const itemCategories = ["ALL", ...Array.from(new Set(unifiedItems.map((p) => p.category || "PROMO")))];

    const handleItemClick = (item: any) => {
        if (item.itemType === "PROMO") {
            addPackageToOrder(item);
        } else {
            addToOrder(item);
        }
    };

    const totals = calculateDirectOrderTotals(orderItems, products, taxRate, serviceRate, manualDiscount);

    const handleSubmit = async () => {
        if (orderItems.length === 0) return;

        const regularItems = orderItems.filter((i) => !i.isPackage && i.productId !== undefined).map((i) => ({ productId: i.productId as number, qty: i.qty }));
        const packageItems = orderItems.filter((i) => i.isPackage && i.promoId !== undefined).map((i) => ({ promoId: i.promoId as number, qty: i.qty, selections: i.selections }));

        const qrisFee = paymentMethod === "QRIS" ? calculateQrisFee(totals.grandTotal) : 0;
        const finalTotal = totals.grandTotal + qrisFee;

        const { receiptData, directData } = buildDirectOrderReceipt(
            orderItems, products, totals, qrisFee, finalTotal, paymentMethod, amountTendered, currentUser
        );

        if (paymentMethod === "QRIS") {
            onQrisTrigger("MIDTRANS", finalTotal, directData);
            return;
        }

        startTransition(async () => {
            try {
                const isPiutang = paymentMethod === "PIUTANG";
                const method = isPiutang ? "CASH" : (paymentMethod as PaymentMethod);
                
                const result = await createDirectOrder(
                    regularItems,
                    packageItems,
                    method,
                    paymentRef,
                    totals.discount,
                    qrisFee
                ) as any;

                receiptData.invoiceId = result?.id ? result.id.slice(-6).toUpperCase() : "---";

                onReceiptReady(receiptData);
                clearCart();
                onClose();
                onSuccess("Pesanan direct order berhasil dibuat.");
                router.refresh();
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Gagal Direct Order";
                onError(msg);
            }
        });
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Direct Order (Non-Room)" maxWidth="max-w-6xl">
            <div className="h-[650px] flex flex-col gap-6">
                {/* Header: Categories & Search */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex gap-2 overflow-x-auto pb-2 w-full md:w-auto scrollbar-hide">
                        {itemCategories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setActiveOrderCategory(cat)}
                                className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                                    activeOrderCategory === cat
                                        ? "bg-green-600 border-green-500 text-white shadow-lg shadow-green-600/20"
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
                            placeholder="Search items..."
                            value={orderSearchTerm}
                            onChange={(e) => setOrderSearchTerm(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-full pl-12 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-all"
                        />
                    </div>
                </div>

                <div className="flex-1 flex gap-8 min-h-0">
                    {/* Left Side: Product Grid */}
                    <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar">
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredItems.map((item) => {
                                const isPromo = item.itemType === "PROMO";
                                return (
                                    <div
                                        key={`${item.itemType}-${item.id}`}
                                        onClick={() => handleItemClick(item)}
                                        className={`bg-[#1a1a20] border rounded-2xl p-5 hover:bg-green-500/5 cursor-pointer transition-all group flex flex-col justify-between shadow-sm hover:shadow-lg active:scale-[0.98] ${
                                            isPromo ? "border-amber-500/30 hover:border-amber-500/50" : "border-white/10 hover:border-green-500/50"
                                        }`}
                                    >
                                        <div className="w-full aspect-square bg-white/5 rounded-xl mb-4 overflow-hidden border border-white/5 transition-all relative">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-all duration-500" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-700">
                                                    <Package size={32} className={`transition-colors ${isPromo ? "group-hover:text-amber-500/50" : "group-hover:text-green-500/50"}`} />
                                                </div>
                                            )}
                                            <div className="absolute top-2 right-2">
                                                {isPromo ? (
                                                    <div className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/20 backdrop-blur-md">PAKET</div>
                                                ) : (
                                                    <div className={`text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-md border ${item.stock < 10 ? "bg-red-500/20 text-red-400 border-red-500/20" : "bg-green-500/20 text-green-400 border-green-500/20"}`}>
                                                        {item.stock} {item.unit}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mb-4">
                                            <div className={`font-bold mb-1 transition-colors uppercase text-xs leading-tight line-clamp-2 h-8 ${isPromo ? "text-amber-400 group-hover:text-amber-300" : "text-white group-hover:text-green-400"}`}>{item.name}</div>
                                            <div className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">{item.category || "PROMO"}</div>
                                        </div>
                                        <div className="flex items-center justify-between mt-auto">
                                            <div className={`${isPromo ? "text-amber-500" : "text-green-400"} font-mono font-bold text-lg`}>Rp {item.price.toLocaleString("id-ID")}</div>
                                            <div className={`bg-white/5 p-1.5 rounded-lg text-gray-500 transition-colors ${isPromo ? "group-hover:text-amber-400" : "group-hover:text-green-400"}`}>
                                                <Plus size={14} />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Side: Quick Cart */}
                    <div className="w-80 bg-white/5 rounded-2xl p-5 flex flex-col border border-white/10 shadow-xl overflow-y-auto custom-scrollbar">
                        <h4 className="font-bold text-white mb-4 flex items-center gap-2 flex-shrink-0">
                            <Plus size={18} className="text-green-400" /> Quick Order
                        </h4>
                        <div className="space-y-3 mb-6 pr-2 flex-shrink-0">
                            {orderItems.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50 py-10">
                                    <p className="text-xs italic">Cart is empty</p>
                                </div>
                            ) : (
                                orderItems.map((item) => (
                                    <div key={item.productId} className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 group">
                                        <div className="w-10 h-10 rounded-lg bg-black/20 border border-white/5 overflow-hidden flex-shrink-0">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-700"><Package size={16} /></div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-[10px] font-bold text-white uppercase truncate">{item.name}</div>
                                            <div className="flex justify-between items-center mt-1">
                                                <div className="text-[10px] text-gray-500 font-mono">Rp {item.price.toLocaleString("id-ID")}</div>
                                                <div className="flex items-center gap-3 bg-black/20 rounded-lg p-1">
                                                    <button onClick={() => removeFromOrder(item.isPackage ? item.promoId! : item.productId!, item.isPackage)} className="w-6 h-6 flex items-center justify-center hover:bg-red-500/20 text-red-400 rounded transition-colors">-</button>
                                                    <span className="text-white font-mono text-xs w-4 text-center">{item.qty}</span>
                                                    <button onClick={() => item.isPackage ? addPackageToOrder(promos.find((p) => p.id === item.promoId), item.selections) : addToOrder({ id: item.productId, name: item.name, price: item.price, imageUrl: item.imageUrl })} className="w-6 h-6 flex items-center justify-center hover:bg-green-500/20 text-green-400 rounded transition-colors">+</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Totals & Discounts */}
                        <div className="flex-shrink-0">
                            <DiscountSection 
                                manualDiscount={manualDiscount}
                                setManualDiscount={setManualDiscount}
                                manualDiscountPercent={manualDiscountPercent}
                                setManualDiscountPercent={setManualDiscountPercent}
                                maxDiscountable={totals.maxDiscountable}
                                isDiscountUnlocked={isDiscountUnlocked}
                                setIsPinModalOpen={setIsPinModalOpen}
                            />

                            <PaymentMethodSelector 
                                paymentMethod={paymentMethod}
                                setPaymentMethod={setPaymentMethod}
                                setIsPinModalOpen={setIsPinModalOpen}
                            />

                            <CashInputSection 
                                paymentMethod={paymentMethod}
                                amountTendered={amountTendered}
                                setAmountTendered={setAmountTendered}
                                totalToPay={totals.grandTotal}
                            />

                            {/* Reference Input */}
                            {(paymentMethod === "EDC" || paymentMethod === "TRANSFER" || paymentMethod === "PIUTANG") && (
                                <div className="text-left mt-4">
                                    <label className="text-xs font-bold text-gray-500 mb-1 block uppercase">No. Referensi / Nama</label>
                                    <input
                                        type="text"
                                        value={paymentRef}
                                        onChange={(e) => setPaymentRef(e.target.value)}
                                        placeholder={paymentMethod === "PIUTANG" ? "Nama Penjamin..." : "No. Referensi..."}
                                        className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-green-500"
                                        required={paymentMethod === "PIUTANG"}
                                    />
                                </div>
                            )}

                            <div className="pt-4 border-t border-white/10 space-y-4 mt-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-gray-400 font-bold uppercase tracking-wider">Total Due</span>
                                    <span className="text-2xl font-bold text-green-400 font-mono">Rp {totals.grandTotal.toLocaleString("id-ID")}</span>
                                </div>
                                <button
                                    onClick={handleSubmit}
                                    disabled={orderItems.length === 0 || isPending || (paymentMethod === "CASH" && parseFloat(amountTendered) < totals.grandTotal)}
                                    className="w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 hover:opacity-90 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-lg shadow-green-600/20 active:scale-95 text-sm uppercase tracking-widest flex justify-center items-center gap-2"
                                >
                                    {isPending ? <Loader2 size={16} className="animate-spin" /> : "Confirm Order & Pay"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
