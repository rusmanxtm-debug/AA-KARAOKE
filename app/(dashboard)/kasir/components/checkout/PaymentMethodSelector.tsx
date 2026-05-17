import React from "react";
import type { PaymentMethod } from "@/types/kasir";

type Props = {
    paymentMethod: PaymentMethod | "PIUTANG";
    setPaymentMethod: (method: PaymentMethod | "PIUTANG") => void;
    setIsPinModalOpen: (open: boolean) => void;
    isSplitPayment?: boolean;
};

export function PaymentMethodSelector({ paymentMethod, setPaymentMethod, setIsPinModalOpen, isSplitPayment }: Props) {
    if (isSplitPayment) return null;

    const methods = ["CASH", "QRIS", "EDC", "TRANSFER", "PIUTANG"];

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 mt-4 mb-4">
            {methods.map(method => (
                <button
                    key={method}
                    type="button"
                    onClick={() => {
                        if (method === "PIUTANG") setIsPinModalOpen(true);
                        setPaymentMethod(method as any);
                    }}
                    className={`py-3 rounded-xl font-bold border transition-all text-xs ${
                        paymentMethod === method 
                            ? "bg-violet-600 border-violet-500 text-white" 
                            : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                    }`}
                >
                    {method}
                </button>
            ))}
        </div>
    );
}
