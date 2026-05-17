"use client";

import { X } from "lucide-react";
import { useEffect } from "react";

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    maxWidth?: string;
}

export default function Modal({ isOpen, onClose, title, children, footer, maxWidth = "max-w-lg" }: ModalProps) {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[110] flex items-start justify-center p-4 sm:items-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                onClick={onClose}
            ></div>

            {/* Modal Content - Premium Glassmorphism */}
            <div className={`relative bg-[#1a1a20]/98 backdrop-blur-xl border border-white/10 w-full ${maxWidth} rounded-[2rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/5 flex flex-col max-h-[85vh]`}>
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-white/5 bg-white/2 flex-none">
                    <h3 className="text-xl font-bold text-white tracking-wide">{title}</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-white hover:bg-white/10 p-2 rounded-xl transition-all"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Body - Scrollable */}
                <div className="p-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
                    {children}
                </div>

                {/* Footer - Fixed at bottom of modal */}
                {footer && (
                    <div className="p-5 border-t border-white/10 bg-black/20 flex-none">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
