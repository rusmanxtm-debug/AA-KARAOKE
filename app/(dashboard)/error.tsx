"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCcw } from "lucide-react";

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("Dashboard Error:", error);
    }, [error]);

    return (
        <div className="flex items-center justify-center min-h-screen bg-[#0a0a0f] p-6">
            <div className="bg-[#111116] p-8 rounded-2xl border border-red-500/20 max-w-md w-full text-center shadow-xl shadow-red-500/5">
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-500 mb-6">
                    <AlertCircle size={32} />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">Dashboard Error (v101)</h1>
                <p className="text-gray-400 mb-8">
                    {error.message || "An unexpected error occurred in the cashier dashboard."}
                </p>
                <div className="flex flex-col gap-3">
                    <button
                        onClick={() => reset()}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700 transition-all shadow-lg shadow-violet-600/20"
                    >
                        <RefreshCcw size={18} /> Reload Section
                    </button>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-6 py-3 bg-white/5 text-gray-400 rounded-xl font-bold hover:bg-white/10 transition-all"
                    >
                        Full Page Refresh
                    </button>
                </div>
            </div>
        </div>
    );
}
