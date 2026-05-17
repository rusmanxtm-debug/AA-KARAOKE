"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {

    const handleForceLogout = async () => {
        try {
            await fetch('/api/custom-logout', { cache: 'no-store' });
            window.location.href = "/login";
        } catch (e) {
            console.error(e);
            window.location.href = "/login";
        }
    };

    return (
        <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center text-white p-6 text-center">
            <div className="bg-red-500/10 p-6 rounded-full mb-6 ring-1 ring-red-500/20">
                <ShieldAlert size={64} className="text-red-500" />
            </div>

            <h1 className="text-4xl font-bold mb-4">Access Denied</h1>
            <p className="text-xl text-gray-400 max-w-md mb-8">
                You do not have permission to access this page.
                <br />
                <span className="text-sm text-gray-500 mt-2 block">
                    (Your session might be using old permissions)
                </span>
            </p>

            <div className="flex gap-4">
                <button
                    onClick={handleForceLogout}
                    className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-xl font-bold transition-colors shadow-lg shadow-red-600/20 flex items-center gap-2 cursor-pointer"
                >
                    🔁 Force Logout & Retry
                </button>

                <Link
                    href="/"
                    className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-xl font-bold transition-colors border border-white/10"
                >
                    Go Home
                </Link>
            </div>
        </div>
    );
}
