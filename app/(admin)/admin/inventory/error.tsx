"use client";

import { useEffect } from "react";

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <div className="p-8 text-center bg-[#1a1a20] rounded-xl border border-red-500/20 m-4">
            <h2 className="text-xl font-bold text-red-500 mb-4">Inventory Module Error</h2>
            <p className="text-gray-400 mb-4">{error.message || "Failed to load inventory data."}</p>
            <button
                onClick={() => reset()}
                className="px-6 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
            >
                Retry Loading
            </button>
        </div>
    );
}
