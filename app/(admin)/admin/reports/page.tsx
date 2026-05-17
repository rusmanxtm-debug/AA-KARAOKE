"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { DollarSign, BarChart3, ShoppingBag, Layers, Users, FileText, Building2 } from "lucide-react";
import { getBranches } from "@/app/actions/organization";

// Komponen Grup
import FinanceGroup from "./components/FinanceGroup";
import SalesGroup from "./components/SalesGroup";
import PurchasesGroup from "./components/PurchasesGroup";
import InventoryGroup from "./components/InventoryGroup";
import PemanduGroup from "./components/PemanduGroup";
import AuditGroup from "./components/AuditGroup";

type ReportGroup = 'finance' | 'sales' | 'purchases' | 'inventory' | 'pemandu' | 'audit';

function ReportsDashboardContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const initialGroup = searchParams.get("group") as ReportGroup | null;
    
    const [activeGroup, setActiveGroup] = useState<ReportGroup>(initialGroup || 'finance');
    const [branches, setBranches] = useState<any[]>([]);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);

    useEffect(() => {
        if (initialGroup && ['finance', 'sales', 'purchases', 'inventory', 'pemandu', 'audit'].includes(initialGroup)) {
            setActiveGroup(initialGroup);
        }
    }, [initialGroup]);

    useEffect(() => {
        getBranches().then(res => setBranches(res)).catch(console.error);
    }, []);

    const handleGroupChange = (group: ReportGroup) => {
        setActiveGroup(group);
        router.push(`/admin/reports?group=${group}`);
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            {/* Header & Global Branch Selector */}
            <header className="flex flex-wrap items-center justify-between gap-4 bg-[#1a1a20] p-6 rounded-2xl border border-white/10 shadow-xl no-print relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-violet-600/5 rounded-full blur-3xl pointer-events-none"></div>
                
                <div className="relative z-10">
                    <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
                        <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">Laporan & Analisis</span>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/20 font-sans tracking-normal">
                            Dasbor Eksekutif
                        </span>
                    </h2>
                    <p className="text-gray-400 text-xs md:text-sm mt-1">Sistem pelaporan terpusat dengan filter independen terspesialisasi per kategori</p>
                </div>

                {/* Global Branch Filter Only */}
                <div className="relative z-10">
                    <div className="flex items-center gap-1.5 bg-black/20 px-3 py-2 rounded-xl border border-white/10 shadow-inner">
                        <Building2 size={16} className="text-violet-400" />
                        <select
                            value={selectedBranch || ""}
                            onChange={(e) => setSelectedBranch(e.target.value ? Number(e.target.value) : null)}
                            className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer pr-2"
                        >
                            <option value="" className="bg-[#111116]">🏢 Semua Cabang (Keseluruhan)</option>
                            {branches.map(b => (
                                <option key={b.id} value={b.id} className="bg-[#111116]">{b.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </header>

            {/* 6 Primary Reporting Group Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 no-print">
                <button
                    onClick={() => handleGroupChange('finance')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'finance' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <DollarSign size={20} className={activeGroup === 'finance' ? 'text-white' : 'text-emerald-400'} />
                    <span className="text-xs font-bold tracking-wide">Keuangan</span>
                </button>

                <button
                    onClick={() => handleGroupChange('sales')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'sales' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <BarChart3 size={20} className={activeGroup === 'sales' ? 'text-white' : 'text-blue-400'} />
                    <span className="text-xs font-bold tracking-wide">Penjualan</span>
                </button>

                <button
                    onClick={() => handleGroupChange('purchases')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'purchases' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <ShoppingBag size={20} className={activeGroup === 'purchases' ? 'text-white' : 'text-orange-400'} />
                    <span className="text-xs font-bold tracking-wide">Pembelian</span>
                </button>

                <button
                    onClick={() => handleGroupChange('inventory')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'inventory' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <Layers size={20} className={activeGroup === 'inventory' ? 'text-white' : 'text-amber-400'} />
                    <span className="text-xs font-bold tracking-wide">Barang</span>
                </button>

                <button
                    onClick={() => handleGroupChange('pemandu')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'pemandu' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <Users size={20} className={activeGroup === 'pemandu' ? 'text-white' : 'text-rose-400'} />
                    <span className="text-xs font-bold tracking-wide">Komisi PL</span>
                </button>

                <button
                    onClick={() => handleGroupChange('audit')}
                    className={`p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        activeGroup === 'audit' 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 text-white border-violet-400/40 shadow-lg shadow-violet-600/20 scale-[1.02]' 
                            : 'bg-[#1a1a20] text-gray-400 border-white/5 hover:border-white/10 hover:text-white hover:bg-white/5'
                    }`}
                >
                    <FileText size={20} className={activeGroup === 'audit' ? 'text-white' : 'text-violet-400'} />
                    <span className="text-xs font-bold tracking-wide">Audit Log</span>
                </button>
            </div>

            {/* Dynamic Group Reporting Area */}
            <div className="bg-[#121216]/60 backdrop-blur-md p-6 rounded-2xl border border-white/5 min-h-[500px]">
                {activeGroup === 'finance' && (
                    <FinanceGroup branchId={selectedBranch} />
                )}
                {activeGroup === 'sales' && (
                    <SalesGroup branchId={selectedBranch} />
                )}
                {activeGroup === 'purchases' && (
                    <PurchasesGroup branchId={selectedBranch} />
                )}
                {activeGroup === 'inventory' && (
                    <InventoryGroup branchId={selectedBranch} />
                )}
                {activeGroup === 'pemandu' && (
                    <PemanduGroup branchId={selectedBranch} />
                )}
                {activeGroup === 'audit' && (
                    <AuditGroup branchId={selectedBranch} />
                )}
            </div>
        </div>
    );
}

export default function ReportsDashboardPage() {
    return (
        <Suspense fallback={<div className="p-12 text-center text-white">Memuat dasbor analitik...</div>}>
            <ReportsDashboardContent />
        </Suspense>
    );
}
