"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
    LayoutDashboard, 
    Package, 
    CheckSquare, 
    BarChart3, 
    ChevronLeft,
    Building2,
    ChevronDown,
    Check,
    Mic2
} from "lucide-react";
import { useState, useTransition, useEffect } from "react";
import { useSession } from "next-auth/react";
import { switchUserBranch } from "@/app/actions/userContext";
import { getBranches } from "@/app/actions/organization";

export default function MobileAdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const { data: session } = useSession();

    return (
        <div className="min-h-screen bg-[#050508] text-white flex flex-col font-sans">
            {/* Top Bar for Sub-pages */}
            {pathname !== "/admin/mobile" && (
                <header className="sticky top-0 z-50 bg-[#050508]/80 backdrop-blur-md border-b border-white/5 p-4 flex items-center gap-4">
                    <Link href="/admin/mobile" className="p-2 hover:bg-white/5 rounded-full transition-colors">
                        <ChevronLeft size={24} />
                    </Link>
                    <h1 className="font-bold text-lg capitalize flex-1">
                        {pathname.split("/").pop()?.replace("-", " ")}
                    </h1>
                    <MobileBranchSwitcher />
                </header>
            )}

            {/* Branch Switcher on Home page */}
            {pathname === "/admin/mobile" && (
                <div className="px-4 pt-4">
                    <MobileBranchSwitcher fullWidth />
                </div>
            )}

            {/* Main Content */}
            <main className={`flex-1 ${pathname === "/admin/mobile" ? "pb-24" : "pb-24 p-4"}`}>
                {children}
            </main>

            {/* Bottom Navigation */}
            <nav className="fixed bottom-0 left-0 right-0 bg-[#0f0f13]/90 backdrop-blur-xl border-t border-white/5 p-2 pb-6 z-50">
                <div className="max-w-md mx-auto flex justify-around gap-1">
                    <NavBtn 
                        href="/admin/mobile" 
                        icon={<LayoutDashboard size={24} />} 
                        label="Home" 
                        active={pathname === "/admin/mobile"} 
                    />
                    <NavBtn 
                        href="/admin/mobile/inventory" 
                        icon={<Package size={24} />} 
                        label="Gudang" 
                        active={pathname.startsWith("/admin/mobile/inventory")} 
                    />
                    <NavBtn 
                        href="/admin/mobile/approvals" 
                        icon={<CheckSquare size={24} />} 
                        label="Approval" 
                        active={pathname.startsWith("/admin/mobile/approvals")} 
                    />
                    <NavBtn 
                        href="/admin/mobile/reports" 
                        icon={<BarChart3 size={24} />} 
                        label="Laporan" 
                        active={pathname.startsWith("/admin/mobile/reports")} 
                    />
                    {(session?.user as any)?.role?.permissions?.canManagePemandu && (
                        <NavBtn 
                            href="/admin/mobile/pemandu-lagu" 
                            icon={<Mic2 size={24} />} 
                            label="PL" 
                            active={pathname.startsWith("/admin/mobile/pemandu-lagu")} 
                        />
                    )}
                </div>
            </nav>
        </div>
    );
}

function NavBtn({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
    return (
        <Link 
            href={href} 
            className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                active ? "text-violet-400 bg-violet-400/10 shadow-inner" : "text-gray-500 hover:text-white"
            }`}
        >
            {icon}
            <span className="text-[10px] font-bold mt-1 uppercase tracking-tight">{label}</span>
        </Link>
    );
}

function MobileBranchSwitcher({ fullWidth = false }: { fullWidth?: boolean }) {
    const { data: session } = useSession();
    const [branches, setBranches] = useState<any[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        getBranches().then(res => setBranches(res)).catch(console.error);
    }, []);

    const role = (session?.user as any)?.role?.toUpperCase();
    if (role !== "ADMIN" && role !== "SUPER_ADMIN") return null;

    const activeBranchId = (session?.user as any)?.branchId || null;
    const activeBranch = activeBranchId 
        ? branches.find(b => b.id === activeBranchId) 
        : null;

    const handleSwitch = (branchId: number | null) => {
        setIsOpen(false);
        startTransition(async () => {
            await switchUserBranch(branchId);
            window.location.reload();
        });
    };

    if (branches.length === 0) return null;

    return (
        <div className={`relative ${fullWidth ? 'w-full' : ''}`}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                disabled={isPending}
                className={`flex items-center justify-between bg-white/5 border border-white/10 hover:border-violet-500/50 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-white disabled:opacity-50 ${fullWidth ? 'w-full' : ''}`}
            >
                <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-violet-600/20 text-violet-400 flex items-center justify-center">
                        <Building2 size={12} />
                    </div>
                    <span className="truncate max-w-[120px] text-left text-xs">
                        {isPending ? "Switching..." : (activeBranch ? activeBranch.name : "Semua Cabang")}
                    </span>
                </div>
                <ChevronDown size={14} className="text-gray-400 flex-shrink-0 ml-2" />
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
                    <div className="absolute right-0 top-full mt-2 bg-[#1a1a20] border border-white/10 rounded-xl shadow-xl shadow-black/50 overflow-hidden z-50 min-w-[200px]">
                        <div className="p-3 border-b border-white/5">
                            <span className="text-xs uppercase tracking-wider text-gray-500 font-bold">Pilih Cabang</span>
                        </div>
                        <ul className="max-h-64 overflow-y-auto w-full">
                            <li 
                                onClick={() => handleSwitch(null)}
                                className={`px-4 py-3 cursor-pointer flex items-center justify-between hover:bg-white/5 transition-colors ${!activeBranchId ? "text-violet-400 font-bold bg-white/[0.02]" : "text-gray-300"}`}
                            >
                                <span className="text-sm">Global Mode</span>
                                {!activeBranchId && <Check size={14} />}
                            </li>
                            {branches.map(branch => (
                                <li 
                                    key={branch.id}
                                    onClick={() => handleSwitch(branch.id)}
                                    className={`px-4 py-3 cursor-pointer flex items-center justify-between hover:bg-white/5 transition-colors ${activeBranchId === branch.id ? "text-violet-400 font-bold bg-white/[0.02]" : "text-gray-300"}`}
                                >
                                    <span className="text-sm">{branch.name}</span>
                                    {activeBranchId === branch.id && <Check size={14} />}
                                </li>
                            ))}
                        </ul>
                    </div>
                </>
            )}
        </div>
    );
}
