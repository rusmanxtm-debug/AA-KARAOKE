"use client";

import { CheckCircle, AlertTriangle, XCircle, Info, X } from "lucide-react";
import { useEffect } from "react";

export type AlertType = 'success' | 'error' | 'warning' | 'info';

interface AlertModalProps {
    isOpen: boolean;
    onClose: () => void;
    type?: AlertType;
    title: string;
    description: React.ReactNode;
    confirmText?: string;
    onConfirm?: () => void;
    cancelText?: string; // If provided, shows cancel button
}

export default function AlertModal({
    isOpen,
    onClose,
    type = 'info',
    title,
    description,
    confirmText = "OK",
    onConfirm,
    cancelText
}: AlertModalProps) {
    useEffect(() => {
        if (isOpen) document.body.style.overflow = "hidden";
        else document.body.style.overflow = "unset";
        return () => { document.body.style.overflow = "unset"; };
    }, [isOpen]);

    if (!isOpen) return null;

    const config = {
        success: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/20", button: "bg-green-600 hover:bg-green-700" },
        error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/20", button: "bg-red-600 hover:bg-red-700" },
        warning: { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20", button: "bg-amber-600 hover:bg-amber-700" },
        info: { icon: Info, color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-500/20", button: "bg-blue-600 hover:bg-blue-700" }
    }[type];

    const Icon = config.icon;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200" onClick={onClose} />

            <div className="relative bg-[#1a1a20]/95 backdrop-blur-xl border border-white/10 w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/5 flex flex-col items-center text-center">

                <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${config.bg} ${config.color} shadow-[0_0_30px_-5px_currentColor] border ${config.border}`}>
                    <Icon size={40} className="drop-shadow-lg" />
                </div>

                <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
                <div className="text-gray-400 text-sm mb-8 leading-relaxed">
                    {description}
                </div>

                <div className="flex gap-3 w-full">
                    {cancelText && (
                        <button
                            onClick={onClose}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors border border-white/5"
                        >
                            {cancelText}
                        </button>
                    )}
                    <button
                        onClick={() => {
                            if (onConfirm) onConfirm();
                            onClose();
                        }}
                        className={`flex-1 py-3 text-white rounded-xl font-bold transition-all shadow-lg shadow-black/20 ${config.button} ${!cancelText ? 'w-full' : ''}`}
                    >
                        {confirmText}
                    </button>
                </div>

                <button onClick={onClose} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors">
                    <X size={20} />
                </button>
            </div>
        </div>
    );
}
