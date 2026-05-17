import { useState } from "react";
import type { PaymentMethod, SplitPayment } from "@/types/kasir";

const DEFAULT_SPLIT_PAYMENTS: SplitPayment[] = [
    { method: "CASH", amount: 0, reference: "" },
    { method: "TRANSFER", amount: 0, reference: "" },
];

export function usePaymentState() {
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "PIUTANG">("CASH");
    const [paymentRef, setPaymentRef] = useState("");
    const [amountTendered, setAmountTendered] = useState("");
    
    // Split payment
    const [isSplitPayment, setIsSplitPayment] = useState(false);
    const [splitPayments, setSplitPayments] = useState<SplitPayment[]>(DEFAULT_SPLIT_PAYMENTS);
    
    // Discounts
    const [manualDiscount, setManualDiscount] = useState(0);
    const [manualDiscountPercent, setManualDiscountPercent] = useState("");
    const [isDiscountUnlocked, setIsDiscountUnlocked] = useState(false);
    
    // PIN Modal
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);

    const resetPaymentState = () => {
        setPaymentMethod("CASH");
        setPaymentRef("");
        setAmountTendered("");
        setIsSplitPayment(false);
        setSplitPayments(DEFAULT_SPLIT_PAYMENTS);
        setManualDiscount(0);
        setManualDiscountPercent("");
        setIsDiscountUnlocked(false);
    };

    return {
        paymentMethod, setPaymentMethod,
        paymentRef, setPaymentRef,
        amountTendered, setAmountTendered,
        isSplitPayment, setIsSplitPayment,
        splitPayments, setSplitPayments,
        manualDiscount, setManualDiscount,
        manualDiscountPercent, setManualDiscountPercent,
        isDiscountUnlocked, setIsDiscountUnlocked,
        isPinModalOpen, setIsPinModalOpen,
        resetPaymentState
    };
}
