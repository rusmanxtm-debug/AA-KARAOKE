"use client";

import React, { useState, useEffect, useTransition } from "react";
import { CreditCard, DollarSign, Loader2, ChevronRight, Search } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { getPiutangSessions, settlePiutang } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { PaymentMethod } from "@/types/kasir";

/** Piutang session shape returned from server */
type PiutangSession = {
    id: string;
    guestName: string | null;
    totalAmount: number;
    totalPaid: number;
    startTime: string | Date;
    endTime: string | Date | null;
    room: { name: string };
    member?: { name: string; phone: string } | null;
};

type Props = {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
};

export function PiutangModal({ isOpen, onClose, onSuccess, onError }: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [sessions, setSessions] = useState<PiutangSession[]>([]);
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState<PiutangSession | null>(null);
    const [settleMethod, setSettleMethod] = useState<PaymentMethod>("CASH");
    const [settleRef, setSettleRef] = useState("");
    const [settleAmount, setSettleAmount] = useState<string>("");
    const [searchTerm, setSearchTerm] = useState("");

    // Fetch on open
    useEffect(() => {
        if (!isOpen) return;
        setLoading(true);
        getPiutangSessions()
            .then((data) => setSessions(data as PiutangSession[]))
            .catch((e: unknown) => {
                const msg = e instanceof Error ? e.message : "Gagal fetch piutang";
                onError(msg);
            })
            .finally(() => setLoading(false));
    }, [isOpen, onError]);

    const remaining = selected ? selected.totalAmount - selected.totalPaid : 0;

    const handleSettle = () => {
        if (!selected) return;
        const amount = settleAmount ? parseFloat(settleAmount) : undefined;
        startTransition(async () => {
            try {
                await settlePiutang(selected.id, settleMethod, settleRef || undefined, amount);
                onSuccess("Nota piutang telah dilunasi.");
                setSelected(null);
                setSettleAmount("");
                setSettleRef("");
                // Refresh list
                const refreshed = await getPiutangSessions();
                setSessions(refreshed as PiutangSession[]);
                router.refresh();
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Gagal pelunasan";
                onError(msg);
            }
        });
    };

    const filteredSessions = sessions.filter((s) => {
        const query = searchTerm.toLowerCase();
        const matchGuest = s.guestName?.toLowerCase().includes(query);
        const matchId = s.id.toLowerCase().includes(query);
        const matchRoom = s.room.name.toLowerCase().includes(query);
        return matchGuest || matchId || matchRoom;
    });

    if (selected) {
        return (
            <Modal
                isOpen={isOpen}
                onClose={() => { setSelected(null); onClose(); }}
                title={`Pelunasan — ${selected.guestName || "Guest"}`}
            >
                <div className="space-y-4">
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-400">Room</span>
                            <span className="text-white font-bold">{selected.room.name}</span>
                        </div>
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-400">Total Bill</span>
                            <span className="text-white font-mono">Rp {selected.totalAmount.toLocaleString("id-ID")}</span>
                        </div>
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-400">Sudah Dibayar</span>
                            <span className="text-green-400 font-mono">Rp {selected.totalPaid.toLocaleString("id-ID")}</span>
                        </div>
                        <div className="flex justify-between text-sm font-bold border-t border-white/10 pt-2 mt-2">
                            <span className="text-amber-400">Sisa</span>
                            <span className="text-amber-400 font-mono">Rp {remaining.toLocaleString("id-ID")}</span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Metode Pembayaran</label>
                        <div className="flex gap-2">
                            {(["CASH", "QRIS", "EDC", "TRANSFER"] as PaymentMethod[]).map((m) => (
                                <button
                                    key={m}
                                    onClick={() => setSettleMethod(m)}
                                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                                        settleMethod === m
                                            ? "bg-violet-600 border-violet-500 text-white"
                                            : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                    }`}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                    </div>

                    {(settleMethod === "EDC" || settleMethod === "TRANSFER") && (
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Referensi</label>
                            <input
                                type="text"
                                value={settleRef}
                                onChange={(e) => setSettleRef(e.target.value)}
                                placeholder="No. referensi..."
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-sm"
                            />
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Jumlah Bayar (kosongkan = lunas penuh)</label>
                        <input
                            type="number"
                            value={settleAmount}
                            onChange={(e) => setSettleAmount(e.target.value)}
                            placeholder={remaining.toString()}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-sm font-mono"
                        />
                    </div>

                    <button
                        onClick={handleSettle}
                        disabled={isPending}
                        className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                    >
                        {isPending ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
                        Bayar
                    </button>
                </div>
            </Modal>
        );
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Daftar Piutang">
            <div className="space-y-4">
                {/* Search Bar */}
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Cari nomor nota, nama, atau room..."
                        className="w-full bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 py-3 text-white focus:outline-none focus:border-violet-500 text-sm transition-all"
                    />
                </div>

                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1 custom-scrollbar">
                    {loading && (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 size={24} className="animate-spin text-violet-400" />
                        </div>
                    )}
                    {!loading && filteredSessions.length === 0 && (
                        <div className="text-center text-gray-500 py-8 text-sm">
                            <DollarSign size={32} className="mx-auto mb-2 opacity-50" />
                            {searchTerm ? "Nota tidak ditemukan" : "Tidak ada piutang"}
                        </div>
                    )}
                    {filteredSessions.map((s) => (
                        <button
                            key={s.id}
                            onClick={() => setSelected(s)}
                            className="w-full p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-left transition-all flex items-center justify-between group"
                        >
                            <div>
                                <div className="text-sm font-bold text-white">{s.guestName || "Guest"}</div>
                                <div className="text-xs text-gray-500 mt-0.5">
                                    {s.room.name} • {new Date(s.endTime || s.startTime).toLocaleDateString("id-ID")}
                                </div>
                                <div className="text-xs text-amber-400 font-mono mt-1">
                                    Sisa: Rp {(s.totalAmount - s.totalPaid).toLocaleString("id-ID")}
                                </div>
                                <div className="text-[10px] text-gray-600 font-mono mt-1 truncate max-w-[240px]">
                                    ID: {s.id}
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-600 group-hover:text-violet-400 transition-colors" />
                        </button>
                    ))}
                </div>
            </div>
        </Modal>
    );
}
