"use client";

import React from "react";
import { X } from "lucide-react";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    maxWidth?: string;
    children: React.ReactNode;
};

export function Modal({ isOpen, onClose, title, maxWidth = "max-w-lg", children }: Props) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
            <div className={`relative w-full ${maxWidth} bg-[#16161c] border border-white/10 rounded-2xl shadow-2xl`}>
                <div className="flex items-center justify-between p-6 border-b border-white/10">
                    <h3 className="font-bold text-white text-lg">{title}</h3>
                    <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors">
                        <X size={18} />
                    </button>
                </div>
                <div className="p-6">{children}</div>
            </div>
        </div>
    );
}
