"use client";

import { useState, useTransition, useEffect } from "react";
import { switchUserBranch } from "@/app/actions/userContext";
import { getBranches } from "@/app/actions/organization";
import { Building2, ChevronDown, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

export default function BranchSwitcher() {
    const { data: session } = useSession();
    const router = useRouter();
    
    const [branches, setBranches] = useState<any[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        getBranches().then(res => setBranches(res)).catch(console.error);
    }, []);

    // Only allow ADMIN and SUPER_ADMIN to switch branches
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
            // hard refresh so session gets updated from DB
            window.location.reload();
        });
    };

    if (branches.length === 0) return null;

    return (
        <div className="relative w-full">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                disabled={isPending}
                className="flex items-center justify-between w-full bg-white/5 border border-white/10 hover:border-violet-500/50 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors text-white disabled:opacity-50"
            >
                <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-violet-600/20 text-violet-400 flex items-center justify-center">
                        <Building2 size={12} />
                    </div>
                    <span className="truncate max-w-[120px] text-left">
                        {isPending ? "Switching..." : (activeBranch ? activeBranch.name : "All Branches (Global)")}
                    </span>
                </div>
                <ChevronDown size={14} className="text-gray-400 flex-shrink-0" />
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
                    <div className="absolute left-0 right-0 top-full mt-2 bg-[#1a1a20] border border-white/10 rounded-xl shadow-xl shadow-black/50 overflow-hidden z-50">
                        <div className="p-3 border-b border-white/5">
                            <span className="text-xs uppercase tracking-wider text-gray-500 font-bold">Switch Context</span>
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
