import React from "react";
import type { SplitPayment } from "@/types/kasir";

type Props = {
    isSplitPayment: boolean;
    setIsSplitPayment: (val: boolean) => void;
    splitPayments: SplitPayment[];
    setSplitPayments: (val: SplitPayment[]) => void;
    totalToPay: number;
    splitTotal: number;
};

export function SplitPaymentSection({
    isSplitPayment,
    setIsSplitPayment,
    splitPayments,
    setSplitPayments,
    totalToPay,
    splitTotal
}: Props) {
    return (
        <>
            {/* Split Payment Toggle */}
            <div className="flex items-center justify-between p-3 bg-white/5 border border-white/10 rounded-xl mt-4">
                <span className="text-sm font-bold text-white">Split Payment (Multi-Tender)</span>
                <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={isSplitPayment} onChange={(e) => setIsSplitPayment(e.target.checked)} />
                    <div className="w-11 h-6 bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600"></div>
                </label>
            </div>

            {/* Split Payment Form */}
            {isSplitPayment && (
                <div className="space-y-4 p-4 border border-white/10 rounded-xl bg-white/5 mt-4">
                    {splitPayments.map((sp, idx) => (
                        <div key={idx} className="flex gap-2 items-start">
                            <div className="flex-1 space-y-2">
                                <select
                                    value={sp.method}
                                    onChange={(e) => {
                                        const newSp = [...splitPayments];
                                        newSp[idx].method = e.target.value;
                                        setSplitPayments(newSp);
                                    }}
                                    className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm"
                                >
                                    {["CASH", "EDC", "TRANSFER", "PIUTANG"].map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                                {(sp.method === "EDC" || sp.method === "TRANSFER" || sp.method === "PIUTANG") && (
                                    <input
                                        type="text"
                                        value={sp.reference}
                                        onChange={(e) => {
                                            const newSp = [...splitPayments];
                                            newSp[idx].reference = e.target.value;
                                            setSplitPayments(newSp);
                                        }}
                                        placeholder="Ref..."
                                        className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm"
                                    />
                                )}
                            </div>
                            <div className="w-1/2 relative">
                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-xs">Rp</span>
                                <input
                                    type="number"
                                    value={sp.amount || ""}
                                    onChange={(e) => {
                                        const newSp = [...splitPayments];
                                        newSp[idx].amount = parseFloat(e.target.value) || 0;
                                        setSplitPayments(newSp);
                                    }}
                                    className="w-full bg-black/20 border border-white/10 rounded-lg pl-8 pr-2 py-2 text-white text-right font-mono text-sm"
                                />
                            </div>
                            {splitPayments.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => setSplitPayments(splitPayments.filter((_, i) => i !== idx))}
                                    className="p-2 text-gray-500 hover:text-red-400"
                                >
                                    x
                                </button>
                            )}
                        </div>
                    ))}
                    <button
                        type="button"
                        onClick={() => setSplitPayments([...splitPayments, { method: "CASH", amount: 0, reference: "" }])}
                        className="w-full py-2 border border-dashed border-white/20 text-gray-400 rounded-lg text-sm hover:text-white"
                    >
                        + Tambah Metode Pembayaran
                    </button>
                    <div className={`p-3 rounded-lg text-sm font-bold flex justify-between ${splitTotal === totalToPay ? "bg-green-600/20 text-green-400" : "bg-amber-500/20 text-amber-400"}`}>
                        <span>Total Split:</span>
                        <span>Rp {splitTotal.toLocaleString("id-ID")}</span>
                    </div>
                </div>
            )}
        </>
    );
}
