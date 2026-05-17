"use client";

import React, { useTransition } from "react";
import { Search, X, Loader2, Crown } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { startSession } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { Room, Promo, RoomType } from "@/types/kasir";
import { useCheckinState } from "@/app/(dashboard)/kasir/hooks/useCheckinState";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    activeRoom: Room | undefined;
    promos: Promo[];
    roomTypes: RoomType[];
    products: { id: number; name: string; price: number }[];
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
    onShiftError: () => void;
};

export function StartSessionModal({
    isOpen,
    onClose,
    activeRoom,
    promos,
    roomTypes,
    products,
    onSuccess,
    onError,
    onShiftError,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const {
        guestName, setGuestName,
        selectedDuration, setSelectedDuration,
        selectedCheckinPromo, 
        selectedMember, setSelectedMember,
        memberSearch, setMemberSearch,
        memberResults, 
        selectedPackageItems, setSelectedPackageItems,
        packageChoiceGroups, 
        isPackageChoiceOpen, 
        handlePromoChange,
        handleSelectMember,
        resetCheckinState
    } = useCheckinState(promos);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeRoom) return;

        startTransition(async () => {
            try {
                await startSession(
                    activeRoom.id,
                    guestName,
                    selectedDuration,
                    selectedMember?.id,
                    selectedCheckinPromo ? parseInt(selectedCheckinPromo) : undefined,
                    selectedPackageItems
                );
                resetCheckinState();
                onClose();
                router.refresh();
                onSuccess(`Sesi berhasil dimulai untuk kamar ${activeRoom.name}`);
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Unknown error";
                if (msg.includes("Shift belum dibuka")) {
                    onShiftError();
                } else {
                    onError(msg);
                }
            }
        });
    };

    const isTimeBased = !activeRoom || roomTypes.find((rt) => rt.name === activeRoom.type)?.isTimeBased;

    return (
        <Modal isOpen={isOpen} onClose={() => { resetCheckinState(); onClose(); }} title={`Check-in Room ${activeRoom?.name ?? ""}`}>
            <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Member Search */}
                <div className="space-y-2 relative">
                    <label className="text-sm font-bold text-gray-400">Search Member (Optional)</label>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                        <input
                            type="text"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Search by name or phone..."
                            className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-3 py-2 text-white focus:outline-none focus:border-violet-500 text-sm"
                        />
                    </div>
                    {memberResults.length > 0 && (
                        <div className="absolute z-50 w-full mt-1 bg-[#1a1a20] border border-white/10 rounded-xl shadow-xl max-h-40 overflow-y-auto">
                            {memberResults.map((m) => (
                                <div
                                    key={m.id}
                                    onClick={() => handleSelectMember(m)}
                                    className="p-3 hover:bg-white/5 cursor-pointer flex justify-between items-center border-b border-white/5 last:border-0"
                                >
                                    <div>
                                        <div className="text-sm font-bold text-white">{m.name}</div>
                                        <div className="text-xs text-gray-500">{m.phone}</div>
                                    </div>
                                    <div className="text-[10px] bg-violet-500/20 text-violet-400 px-2 py-0.5 rounded font-bold uppercase">
                                        {m.tier}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Selected Member */}
                {selectedMember && (
                    <div className="p-3 bg-violet-600/10 border border-violet-600/20 rounded-xl flex justify-between items-center">
                        <div>
                            <div className="text-xs text-violet-400 font-bold uppercase mb-1 flex items-center gap-1">
                                <Crown size={12} /> Selected Member
                            </div>
                            <div className="text-sm font-bold text-white">{selectedMember.name}</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => { setSelectedMember(null); setGuestName(""); }}
                            className="text-gray-500 hover:text-white"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {/* Guest Name */}
                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-400">Guest Name</label>
                    <input
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        type="text"
                        placeholder="e.g. John Doe"
                        className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        required
                    />
                </div>

                {/* Promo Selector */}
                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-400">Promo / Package (Optional)</label>
                    <select
                        value={selectedCheckinPromo}
                        onChange={(e) => handlePromoChange(e.target.value)}
                        className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                    >
                        <option value="">— Standard Rate —</option>
                        {promos.filter((p) => p.active).map((promo) => {
                            if (promo.packageRoomType && activeRoom && promo.packageRoomType !== activeRoom.type) return null;
                            let label = promo.name;
                            if (promo.type === "PACKAGE") {
                                const itemCount = promo.packageItems ? JSON.parse(promo.packageItems).length : 0;
                                label += ` (${promo.packageDuration}h + ${itemCount} items)`;
                            } else if (promo.type === "DISCOUNT") {
                                label += ` (Discount Rp ${promo.value.toLocaleString()})`;
                            }
                            return <option key={promo.id} value={promo.id}>{label}</option>;
                        })}
                    </select>
                </div>

                {/* Duration */}
                {isTimeBased && (
                    <div>
                        <label className="text-sm font-bold text-gray-400 block mb-2">Duration (Hours)</label>
                        <div className="flex gap-2">
                            {[1, 2, 3, 4].map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => setSelectedDuration(d)}
                                    className={`flex-1 py-2 rounded-lg font-bold border ${
                                        selectedDuration === d
                                            ? "bg-violet-600 border-violet-500 text-white"
                                            : "bg-white/5 border-white/10 text-gray-400"
                                    }`}
                                >
                                    {d}h
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Package Choice Groups */}
                {isPackageChoiceOpen && packageChoiceGroups.length > 0 && (
                    <div className="space-y-3 border border-amber-500/20 rounded-xl p-4 bg-amber-500/5">
                        <div className="text-xs font-bold text-amber-400 uppercase">Pilih Item Paket</div>
                        {packageChoiceGroups.map((group, gi) => (
                            <div key={gi} className="space-y-2">
                                <div className="text-sm text-gray-300 font-bold">
                                    {group.category} (max {group.qty})
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    {group.productIds.map((pid) => {
                                        const product = products.find((p) => p.id === pid);
                                        if (!product) return null;
                                        const isSelected = selectedPackageItems.some((s) => s.productId === pid);
                                        return (
                                            <button
                                                key={pid}
                                                type="button"
                                                onClick={() => {
                                                    if (isSelected) {
                                                        setSelectedPackageItems((prev) => prev.filter((s) => s.productId !== pid));
                                                    } else {
                                                        const currentGroupCount = selectedPackageItems.filter((s) =>
                                                            group.productIds.includes(s.productId)
                                                        ).length;
                                                        if (currentGroupCount < group.qty) {
                                                            setSelectedPackageItems((prev) => [...prev, { productId: pid, qty: 1 }]);
                                                        }
                                                    }
                                                }}
                                                className={`p-2 rounded-lg text-xs font-bold border transition-all text-left ${
                                                    isSelected
                                                        ? "bg-amber-600 border-amber-500 text-white"
                                                        : "bg-white/5 border-white/10 text-gray-300 hover:border-amber-500/50"
                                                }`}
                                            >
                                                {product.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="pt-4">
                    <button
                        type="submit"
                        disabled={isPending}
                        className="w-full py-3 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
                    >
                        {isPending && <Loader2 size={16} className="animate-spin" />}
                        Start Session
                    </button>
                </div>
            </form>
        </Modal>
    );
}
