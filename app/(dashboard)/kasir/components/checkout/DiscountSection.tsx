import React from "react";
import { Lock } from "lucide-react";

type Props = {
    manualDiscountPercent: string;
    setManualDiscountPercent: (val: string) => void;
    manualDiscount: number;
    setManualDiscount: (val: number) => void;
    maxDiscountable: number;
    isDiscountUnlocked: boolean;
    setIsPinModalOpen: (open: boolean) => void;
};

export function DiscountSection({
    manualDiscountPercent,
    setManualDiscountPercent,
    manualDiscount,
    setManualDiscount,
    maxDiscountable,
    isDiscountUnlocked,
    setIsPinModalOpen
}: Props) {
    return (
        <div className="pt-4 border-t border-white/10 space-y-4 relative mt-4">
            {!isDiscountUnlocked && (
                <div onClick={() => setIsPinModalOpen(true)} className="absolute inset-0 z-10 bg-black/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl cursor-not-allowed hover:bg-black/60 transition-colors mt-4">
                    <div className="flex flex-col items-center text-white font-bold drop-shadow-md">
                        <Lock size={24} className="mb-1" />
                        <span className="text-xs">ADMIN PIN REQUIRED</span>
                    </div>
                </div>
            )}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-xs font-bold text-gray-500 mb-1 block uppercase">Manual Discount (%)</label>
                    <input
                        type="number"
                        value={manualDiscountPercent}
                        onChange={(e) => {
                            const val = e.target.value;
                            setManualDiscountPercent(val);
                            if (val === "") setManualDiscount(0);
                            else {
                                const pct = parseFloat(val);
                                if (!isNaN(pct)) setManualDiscount(Math.floor((pct / 100) * maxDiscountable));
                            }
                        }}
                        placeholder="0%"
                        className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-right font-mono focus:outline-none focus:border-violet-500 transition-colors"
                    />
                </div>
                <div>
                    <label className="text-xs font-bold text-gray-500 mb-1 block uppercase">Manual Discount (Rp)</label>
                    <input
                        type="number"
                        value={manualDiscount || ""}
                        onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val < 0) return;
                            setManualDiscount(val);
                            if (maxDiscountable > 0) setManualDiscountPercent(((val / maxDiscountable) * 100).toFixed(2).replace(/\.00$/, ""));
                        }}
                        placeholder="0"
                        className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-right font-mono focus:outline-none focus:border-violet-500 transition-colors"
                    />
                    <div className="text-[10px] text-gray-500 mt-1 text-right">
                        Max: Rp {maxDiscountable.toLocaleString("id-ID")}
                    </div>
                </div>
            </div>
        </div>
    );
}
