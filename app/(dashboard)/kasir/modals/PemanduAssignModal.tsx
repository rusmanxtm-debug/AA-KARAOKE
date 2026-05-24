"use client";

import React, { useTransition } from "react";
import Modal from "@/components/ui/Modal";
import PemanduAssignContent from "@/components/pemandu/PemanduAssignContent";
import { assignPemanduToSession, removePemanduFromSession, finishPemanduAssignment } from "@/app/actions/pemandu";
import { useRouter } from "next/navigation";

interface Props {
    isOpen: boolean;
    onClose: () => void;
    activeRoom: any;
    activeSession: any;
    pemandu: any[];
    categories: any[];
    onSuccess: (msg: string) => void;
    onError: (msg: string) => void;
}

export function PemanduAssignModal({
    isOpen,
    onClose,
    activeRoom,
    activeSession,
    pemandu,
    categories,
    onSuccess,
    onError
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    if (!activeRoom || !activeSession) return null;

    const handleAssign = async (pId: number) => {
        startTransition(async () => {
            try {
                const res = await assignPemanduToSession(activeSession.id, pId);
                if (res.success) {
                    onSuccess(`PL berhasil ditambahkan ke ${activeRoom.name}`);
                    router.refresh();
                }
            } catch (e: any) {
                console.error("Assign PL Error:", e);
                onError(e.message || "Gagal menambahkan PL.");
            }
        });
    };

    const handleRemove = async (pId: number) => {
        startTransition(async () => {
            try {
                await removePemanduFromSession(activeSession.id, pId);
                onSuccess(`PL berhasil dihapus dari ${activeRoom.name}`);
                router.refresh();
            } catch (e: any) {
                console.error("Remove PL Error:", e);
                onError(e.message || "Gagal menghapus PL.");
            }
        });
    };

    const handleFinish = async (aId: string) => {
        startTransition(async () => {
            try {
                const res = await finishPemanduAssignment(aId);
                if (res.success) {
                    onSuccess(`Durasi PL telah selesai dan tersedia kembali.`);
                    router.refresh();
                }
            } catch (e: any) {
                console.error("Finish PL Error:", e);
                onError(e.message || "Gagal menyelesaikan sesi PL.");
            }
        });
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Manage Pemandu Lagu (PL) — ${activeRoom.name}`}
            maxWidth="max-w-6xl"
        >
            <div className="py-4">
                <PemanduAssignContent
                    pemandu={pemandu}
                    categories={categories}
                    onAssign={handleAssign}
                    onRemove={handleRemove}
                    onFinish={handleFinish}
                    activeAssignments={activeSession.pemanduAssignments || []}
                    isPending={isPending}
                />
            </div>
        </Modal>
    );
}
