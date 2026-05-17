import React from "react";
import { getSmartCashSuggestions, calculateDenominations } from "../../utils/paymentUtils";

type Props = {
    paymentMethod: string;
    amountTendered: string;
    setAmountTendered: (val: string) => void;
    totalToPay: number;
    isSplitPayment?: boolean;
};

export function CashInputSection({ paymentMethod, amountTendered, setAmountTendered, totalToPay, isSplitPayment }: Props) {
    if (isSplitPayment || paymentMethod !== "CASH") return null;

    const amountNum = parseFloat(amountTendered) || 0;
    const change = amountNum - totalToPay;

    return (
        <div className="space-y-4 mt-4">
            <div className="text-left">
                <label className="text-xs font-bold text-gray-500 mb-1 block uppercase">Uang Diterima (Cash)</label>
                <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-mono text-lg">Rp</span>
                    <input
                        type="number"
                        value={amountTendered}
                        onChange={(e) => setAmountTendered(e.target.value)}
                        placeholder="0"
                        className="w-full bg-black/20 border border-white/10 rounded-xl pl-12 pr-4 py-4 text-white font-mono text-2xl focus:outline-none focus:border-violet-500 transition-colors"
                    />
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                    {getSmartCashSuggestions(totalToPay).map((s, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setAmountTendered(s.toString())}
                            className={`px-4 py-2 rounded-lg border text-sm font-bold transition-all ${
                                amountNum === s 
                                    ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20" 
                                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                            }`}
                        >
                            {s === totalToPay ? "Uang Pas" : s.toLocaleString("id-ID")}
                        </button>
                    ))}
                </div>
            </div>

            {amountNum >= totalToPay && totalToPay > 0 && (
                <div className="p-4 bg-green-600/10 border border-green-600/20 rounded-xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex justify-between items-center">
                        <span className="text-green-400 text-sm font-bold uppercase">Kembalian</span>
                        <span className="text-2xl font-bold text-white font-mono">
                            Rp {change.toLocaleString("id-ID")}
                        </span>
                    </div>
                    {change > 0 && (
                        <div className="pt-2 border-t border-green-600/20">
                            <div className="text-[10px] text-gray-500 font-bold uppercase mb-2">Prediksi Pecahan:</div>
                            <div className="flex flex-wrap gap-2">
                                {calculateDenominations(change).map((den, idx) => (
                                    <div key={idx} className="bg-black/40 border border-white/5 rounded-lg px-2 py-1 flex items-center gap-1.5">
                                        <span className="text-white font-mono text-xs">{den.label}</span>
                                        <span className="text-green-500 text-[10px] font-bold">x{den.count}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
