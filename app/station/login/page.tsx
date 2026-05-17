"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Delete, Loader2, LogIn, Utensils, Lock } from "lucide-react";

export default function StationLoginPage() {
    const [pin, setPin] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const router = useRouter();

    const handleNumberClick = (num: number) => {
        if (pin.length < 6) {
            setPin(prev => prev + num);
            setError("");
        }
    };

    const handleDelete = () => {
        setPin(prev => prev.slice(0, -1));
        setError("");
    };

    const handleSubmit = async () => {
        if (!pin) return;
        setLoading(true);
        setError("");

        try {
            const res = await signIn("pin-login", {
                pin,
                redirect: false
            });

            if (res?.error) {
                setError("Invalid PIN");
                setPin("");
            } else {
                router.push("/station");
                router.refresh();
            }
        } catch (e) {
            setError("Login Failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050508] flex items-center justify-center p-4 relative overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
                backgroundImage: `
                    linear-gradient(to right, #ffffff 1px, transparent 1px),
                    linear-gradient(to bottom, #ffffff 1px, transparent 1px)
                `,
                backgroundSize: '40px 40px'
            }} />
            <div className="absolute top-0 left-0 w-96 h-96 bg-violet-600/20 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-600/20 rounded-full blur-[100px] pointer-events-none" />

            <div className="w-full max-w-sm relative z-10">
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-violet-500/30 mx-auto mb-6 rotate-3">
                        <Utensils className="text-white" size={32} />
                    </div>
                    <h1 className="text-3xl font-black text-white mb-2 tracking-tight uppercase">Station<span className="text-indigo-500">POS</span></h1>
                    <p className="text-gray-400 text-sm">Authorized Personnel Only</p>
                </div>

                {/* Main Card */}
                <div className="bg-[#15151a]/80 backdrop-blur-xl rounded-3xl p-6 border border-white/10 shadow-2xl ring-1 ring-white/5">

                    {/* PIN Display */}
                    <div className="bg-black/40 rounded-2xl p-6 mb-6 border border-white/5 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12 translate-x-[-200%] group-hover:animate-shimmer" />

                        <div className="h-12 flex items-center justify-center gap-3">
                            {[0, 1, 2, 3, 4, 5].map((i) => (
                                <div key={i} className="relative w-4 h-4 flex items-center justify-center">
                                    {pin[i] ? (
                                        <motion.div
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            className="w-3 h-3 rounded-full bg-violet-400 box-neon"
                                        />
                                    ) : (
                                        <div className="w-2 h-2 rounded-full bg-white/10" />
                                    )}
                                </div>
                            ))}
                        </div>

                        {pin.length === 0 && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <span className="text-indigo-400/30 text-xs font-bold tracking-[0.2em] uppercase">Enter Access PIN</span>
                            </div>
                        )}

                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="absolute bottom-2 left-0 right-0 text-center text-red-400 text-[10px] font-bold uppercase tracking-wider"
                            >
                                {error}
                            </motion.div>
                        )}
                    </div>

                    {/* Numpad */}
                    <div className="grid grid-cols-3 gap-3">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                            <button
                                key={num}
                                onClick={() => handleNumberClick(num)}
                                className="h-16 bg-[#1a1a20] hover:bg-white/10 active:bg-violet-600 text-white text-xl font-bold rounded-xl transition-all border border-white/5 shadow-lg active:scale-95 group relative overflow-hidden"
                            >
                                <span className="relative z-10">{num}</span>
                            </button>
                        ))}
                        <button
                            onClick={handleDelete}
                            className="h-16 bg-red-500/10 hover:bg-red-500/20 active:bg-red-500 text-red-500 hover:text-red-400 active:text-white rounded-xl transition-all border border-red-500/10 flex items-center justify-center active:scale-95"
                        >
                            <Delete size={20} />
                        </button>
                        <button
                            onClick={() => handleNumberClick(0)}
                            className="h-16 bg-[#1a1a20] hover:bg-white/10 active:bg-violet-600 text-white text-xl font-bold rounded-xl transition-all border border-white/5 shadow-lg active:scale-95"
                        >
                            0
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={loading || pin.length === 0}
                            className="h-16 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:from-gray-800 disabled:to-gray-800 disabled:text-gray-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-900/20 flex items-center justify-center active:scale-95"
                        >
                            {loading ? <Loader2 className="animate-spin" /> : <div className="flex items-center gap-2"><Lock size={18} /> <span className="text-sm">LOGIN</span></div>}
                        </button>
                    </div>
                </div>

                <div className="mt-8 text-center">
                    <p className="text-[10px] text-gray-600 uppercase tracking-widest">AA Karaoke System v2.0</p>
                </div>
            </div>
        </div>
    );
}

// Ensure .box-neon is available globally per previous steps
