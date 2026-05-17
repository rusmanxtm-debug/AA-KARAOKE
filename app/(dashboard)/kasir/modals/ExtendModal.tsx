"use client";

import React, { useTransition } from "react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import { extendSession } from "@/app/actions/cashier";
import { useRouter } from "next/navigation";
import type { RoomSession } from "@/types/kasir";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    activeSession: RoomSession | undefined;
    roomName: string | undefined;
};

export function ExtendModal({ isOpen, onClose, activeSession, roomName }: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const handleExtend = (hours: number) => {
        if (!activeSession) return;
        startTransition(async () => {
            await extendSession(activeSession.id, hours);
            onClose();
            router.refresh();
        });
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Extend Session — ${roomName ?? ""}`}>
            <div className="space-y-4">
                <p className="text-gray-400 text-sm">Tambah waktu ke sesi yang sedang berjalan.</p>
                <div className="flex gap-3">
                    {[1, 2, 3].map((h) => (
                        <button
                            key={h}
                            onClick={() => handleExtend(h)}
                            disabled={isPending}
                            className="flex-1 py-4 bg-white/5 hover:bg-violet-600 border border-white/10 rounded-xl font-bold text-white transition-all disabled:opacity-50"
                        >
                            +{h} Jam
                        </button>
                    ))}
                </div>
            </div>
        </Modal>
    );
}
