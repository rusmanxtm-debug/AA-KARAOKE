"use client";

import { useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Shield, Key, Loader2, Music, Mic2, ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get("callbackUrl");
    
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            const res = await signIn("credentials", {
                username,
                password,
                redirect: false,
            });

            if (res?.error) {
                setError("Invalid credentials. Please check your username and password.");
            } else {
                // Wait for session to be fully populated/propagated
                let retries = 5;
                let finalRole = "";

                while (retries > 0) {
                    const session = await getSession();
                    finalRole = (session?.user as any)?.role;
                    if (finalRole) break;
                    await new Promise(r => setTimeout(r, 200));
                    retries--;
                }

                if (!finalRole) {
                    // Fallback to reload if role never appeared (unlikely)
                    window.location.reload();
                    return;
                }

                // If callbackUrl exists, go there
                if (callbackUrl) {
                    window.location.href = callbackUrl;
                    return;
                }

                if (finalRole === "SUPER_ADMIN" || finalRole === "ADMIN") {
                    window.location.href = "/admin";
                } else {
                    window.location.href = "/kasir";
                }
            }
        } catch (err) {
            setError("Something went wrong. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex bg-[#0a0a0f] relative">
            {/* Back Button */}
            <Link href="/" className="absolute top-8 left-8 z-50 p-3 bg-white/5 hover:bg-white/10 text-white rounded-full transition-all group border border-white/5 backdrop-blur-sm">
                <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
            </Link>

            {/* Left Side - Visuals (Hidden on mobile) */}
            <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-black">
                <Image
                    src="/login-bg.png"
                    alt="Karaoke Background"
                    fill
                    className="object-cover opacity-80"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 p-12 z-10">
                    <div className="mb-4 flex items-center gap-3">
                        <div className="w-12 h-12 bg-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-violet-600/30">
                            <Mic2 className="text-white" size={24} />
                        </div>
                        <h1 className="text-4xl font-bold text-white tracking-tight">AA Karaoke</h1>
                    </div>
                    <p className="text-gray-300 text-lg max-w-md leading-relaxed">
                        Experience the next generation of karaoke management.
                        Seamless sessions, powerful analytics, and premium member experiences.
                    </p>
                </div>
            </div>

            {/* Right Side - Login Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center lg:text-left">
                        <h2 className="text-3xl font-bold text-white mb-2">Welcome Back</h2>
                        <p className="text-gray-400">Please enter your details to sign in.</p>
                    </div>

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-xl text-sm flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300 ml-1">Username</label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent transition-all placeholder:text-gray-600"
                                placeholder="Enter your username"
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium text-gray-300 ml-1">Password</label>
                                <a href="#" className="text-xs text-violet-400 hover:text-violet-300 transition-colors">Forgot password?</a>
                            </div>
                            <div className="relative">
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-[#1a1a20] border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent transition-all pl-11 placeholder:text-gray-600"
                                    placeholder="Enter your password"
                                    required
                                />
                                <Key size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-600/20 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed transform hover:scale-[1.01] active:scale-[0.99]"
                        >
                            {isLoading ? <Loader2 size={20} className="animate-spin" /> : "Sign in to Dashboard"}
                        </button>
                    </form>

                    <div className="pt-6 text-center border-t border-white/5">
                        <p className="text-sm text-gray-500">
                            Don't have an account? <span className="text-violet-400 cursor-pointer hover:underline">Contact Administrator</span>
                        </p>
                        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-600">
                            <Shield size={12} />
                            <span>Secured by AA System v2.0</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
                <Loader2 className="animate-spin text-violet-500" size={48} />
            </div>
        }>
            <LoginContent />
        </Suspense>
    );
}
