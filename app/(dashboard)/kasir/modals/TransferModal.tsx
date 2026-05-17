"use client";

import React, { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { transferRoom } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { Room, RoomSession } from "@/types/kasir";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    activeSession: RoomSession | undefined;
    rooms: Room[];
    currentRoomId: string | null;
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
};

export function TransferModal({
    isOpen,
    onClose,
    activeSession,
    rooms,
    currentRoomId,
    onSuccess,
    onError,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [selectedTransferRoomId, setSelectedTransferRoomId] = useState("");

    const availableRooms = rooms.filter(
        (r) => r.id !== currentRoomId && r.status === "AVAILABLE"
    );

    const handleTransfer = () => {
        if (!activeSession || !selectedTransferRoomId) return;
        startTransition(async () => {
            try {
                await transferRoom(activeSession.id, selectedTransferRoomId);
                setSelectedTransferRoomId("");
                onClose();
                onSuccess("Sesi berhasil dipindahkan ke room baru.");
                router.refresh();
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Gagal memindahkan room";
                onError(msg);
            }
        });
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Transfer Room">
            <div className="space-y-4">
                <p className="text-sm text-gray-400">Pilih room tujuan yang tersedia:</p>
                <div className="grid grid-cols-2 gap-3 max-h-60 overflow-y-auto">
                    {availableRooms.length === 0 ? (
                        <p className="col-span-2 text-center text-gray-500 text-sm py-4">
                            Tidak ada room tersedia
                        </p>
                    ) : (
                        availableRooms.map((r) => (
                            <button
                                key={r.id}
                                onClick={() => setSelectedTransferRoomId(r.id)}
                                className={`p-3 rounded-xl border text-left transition-all ${
                                    selectedTransferRoomId === r.id
                                        ? "bg-violet-600 border-violet-500 text-white"
                                        : "bg-white/5 border-white/10 text-gray-300 hover:border-violet-500/50"
                                }`}
                            >
                                <div className="font-bold text-sm">{r.name}</div>
                                <div className="text-xs opacity-60">{r.type}</div>
                            </button>
                        ))
                    )}
                </div>
                <button
                    onClick={handleTransfer}
                    disabled={!selectedTransferRoomId || isPending}
                    className="w-full py-3 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                >
                    {isPending ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                    Pindahkan Sesi
                </button>
            </div>
        </Modal>
    );
}
