"use client";

import React, { useTransition, useEffect } from "react";
import { Loader2, CreditCard } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { endSession } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { Room, RoomSession, Promo, PaymentMethod } from "@/types/kasir";
import type { ReceiptData, BillTotals } from "@/types/receipt";
import { usePaymentState } from "@/app/(dashboard)/kasir/hooks/usePaymentState";
import { buildCheckoutReceipt } from "@/app/(dashboard)/kasir/utils/receiptBuilder";

// UI Components
import { PaymentMethodSelector } from "../components/checkout/PaymentMethodSelector";
import { CashInputSection } from "../components/checkout/CashInputSection";
import { DiscountSection } from "../components/checkout/DiscountSection";
import { SplitPaymentSection } from "../components/checkout/SplitPaymentSection";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    activeRoom: Room | undefined;
    activeSession: RoomSession | undefined;
    totals: BillTotals;
    roomBill: number;
    promos: Promo[];
    
    // Global deps
    calculateQrisFee: (amount: number) => number;
    checkoutMaxDiscountable: number;
    currentTime: number;
    currentUser: any;
    
    // Actions
    onQrisTrigger: (orderId: string, amount: number, session: RoomSession) => void;
    onReceiptReady: (receipt: ReceiptData) => void;
    onError: (msg: string) => void;
};

export function CheckoutModal(props: Props) {
    const {
        isOpen, onClose, activeRoom, activeSession, totals, roomBill, promos,
        calculateQrisFee, checkoutMaxDiscountable, currentTime, currentUser,
        onQrisTrigger, onReceiptReady, onError
    } = props;

    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    // Localized Payment State
    const {
        paymentMethod, setPaymentMethod,
        paymentRef, setPaymentRef,
        amountTendered, setAmountTendered,
        isSplitPayment, setIsSplitPayment,
        splitPayments, setSplitPayments,
        manualDiscount, setManualDiscount,
        manualDiscountPercent, setManualDiscountPercent,
        isDiscountUnlocked, setIsPinModalOpen,
        resetPaymentState
    } = usePaymentState();

    // Reset state when modal closes
    useEffect(() => {
        if (!isOpen) {
            resetPaymentState();
        }
    }, [isOpen]);

    const finalGrandTotal = totals.grandTotal - manualDiscount;

    const totalToPay = isSplitPayment 
        ? finalGrandTotal 
        : (paymentMethod === 'QRIS' ? finalGrandTotal + calculateQrisFee(finalGrandTotal) : finalGrandTotal);

    const splitTotal = splitPayments.reduce((sum, p) => sum + p.amount, 0);

    const handleCheckout = async () => {
        if (!activeSession || !activeRoom) return;

        const promoName = activeSession.promoName;

        const qrisFee = paymentMethod === 'QRIS' ? calculateQrisFee(finalGrandTotal) : 0;
        const totalWithQrisFee = finalGrandTotal + qrisFee;

        const totalTenderedAmount = isSplitPayment 
            ? splitTotal
            : (parseFloat(amountTendered) || totalWithQrisFee);

        const finalTotals = {
            ...totals,
            discount: totals.discount + manualDiscount,
            grandTotal: finalGrandTotal
        };

        const rData = buildCheckoutReceipt(
            activeRoom,
            activeSession,
            finalTotals,
            roomBill,
            promoName || null,
            qrisFee,
            totalWithQrisFee,
            totalTenderedAmount,
            paymentMethod,
            splitPayments,
            isSplitPayment,
            paymentRef,
            currentTime,
            currentUser
        );

        if (paymentMethod === 'QRIS') {
            onReceiptReady(rData);
            onQrisTrigger("MIDTRANS", totalWithQrisFee, activeSession);
            return;
        }

        startTransition(async () => {
            try {
                const finalPayments = isSplitPayment 
                    ? splitPayments.filter(p => p.amount > 0) 
                    : [{ method: paymentMethod as string, amount: totalTenderedAmount, reference: paymentRef }];
                    
                const isPiutang = paymentMethod === 'PIUTANG';
                const methodToSave = isPiutang ? 'CASH' : (paymentMethod as PaymentMethod);

                const result = await endSession(
                    activeSession.id, 
                    activeRoom.id, 
                    methodToSave, 
                    paymentRef, 
                    finalTotals.discount, 
                    promoName || undefined, 
                    0, 
                    isPiutang, 
                    finalPayments
                );
                
                rData.invoiceId = result?.sessionId ? result.sessionId.slice(-6).toUpperCase() : '---';
                
                onReceiptReady(rData);
                onClose();
                router.refresh();
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Gagal Checkout";
                onError(msg);
            }
        });
    };

    if (!activeSession) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Checkout — ${activeRoom?.name}`}>
            <div className="space-y-6">
                {/* Total Display */}
                <div className="bg-white/5 rounded-2xl p-6 text-center border border-white/10 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4">
                        <CreditCard className="text-violet-500/20 w-32 h-32 absolute -top-8 -right-8 transform rotate-12" />
                    </div>
                    <div className="relative z-10">
                        <div className="text-gray-400 font-bold mb-2 uppercase tracking-widest text-sm">Grand Total</div>
                        <div className="text-5xl font-black text-white font-mono tracking-tight drop-shadow-lg">
                            Rp {totalToPay.toLocaleString('id-ID')}
                        </div>
                    </div>
                </div>

                <DiscountSection 
                    manualDiscount={manualDiscount}
                    setManualDiscount={setManualDiscount}
                    manualDiscountPercent={manualDiscountPercent}
                    setManualDiscountPercent={setManualDiscountPercent}
                    maxDiscountable={checkoutMaxDiscountable}
                    isDiscountUnlocked={isDiscountUnlocked}
                    setIsPinModalOpen={setIsPinModalOpen}
                />

                <SplitPaymentSection 
                    isSplitPayment={isSplitPayment}
                    setIsSplitPayment={setIsSplitPayment}
                    splitPayments={splitPayments}
                    setSplitPayments={setSplitPayments}
                    totalToPay={totalToPay}
                    splitTotal={splitTotal}
                />

                <PaymentMethodSelector 
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    setIsPinModalOpen={setIsPinModalOpen}
                    isSplitPayment={isSplitPayment}
                />

                <CashInputSection 
                    paymentMethod={paymentMethod}
                    amountTendered={amountTendered}
                    setAmountTendered={setAmountTendered}
                    totalToPay={totalToPay}
                    isSplitPayment={isSplitPayment}
                />

                {/* Single Reference Input */}
                {!isSplitPayment && (paymentMethod === 'EDC' || paymentMethod === 'TRANSFER' || paymentMethod === 'PIUTANG') && (
                    <div className="text-left">
                        <label className="text-xs font-bold text-gray-500 mb-1 block uppercase">
                            {paymentMethod === 'PIUTANG' ? 'Nama Penjamin' : 'No. Referensi'}
                        </label>
                        <input
                            type="text"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            placeholder={paymentMethod === 'PIUTANG' ? 'Nama...' : 'Ref...'}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            required={paymentMethod === 'PIUTANG'}
                        />
                    </div>
                )}

                {/* Submit Action */}
                <button
                    onClick={handleCheckout}
                    disabled={isPending || (isSplitPayment ? splitTotal !== totalToPay : (paymentMethod === 'CASH' && parseFloat(amountTendered) < totalToPay))}
                    className="w-full py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-600/20 active:scale-95 flex justify-center items-center gap-2 mt-6"
                >
                    {isPending ? <Loader2 size={20} className="animate-spin" /> : "Checkout & Cetak Struk"}
                </button>
            </div>
        </Modal>
    );
}
