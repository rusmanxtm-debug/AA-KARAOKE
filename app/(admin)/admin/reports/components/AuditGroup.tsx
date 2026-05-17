"use client";

import { useState, useEffect } from "react";
import { getAuditLogsReport } from "@/app/actions/reports";
import { Search, User, FileText, Settings, DollarSign, LogIn, LogOut, Printer, ShieldCheck, Download } from "lucide-react";

const ACTION_ICONS: any = {
    "CREATE_USER": User,
    "UPDATE_USER": User,
    "DELETE_USER": User,
    "CREATE_ROOM": Settings,
    "UPDATE_ROOM": Settings,
    "DELETE_ROOM": Settings,
    "UPSERT_PRICING": DollarSign,
    "DELETE_PRICING": DollarSign,
    "START_SHIFT": LogIn,
    "END_SHIFT": LogOut,
    "CASH_ENTRY": DollarSign,
    "default": FileText
};

const ACTION_COLORS: any = {
    "CREATE_USER": "text-green-400",
    "DELETE_USER": "text-red-400",
    "START_SHIFT": "text-green-400",
    "END_SHIFT": "text-orange-400",
    "CASH_ENTRY": "text-blue-400",
    "default": "text-gray-400"
};

interface Props {
    branchId?: number | null;
}

export default function AuditGroup({ branchId }: Props) {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedAction, setSelectedAction] = useState<string>("all");

    // State: Rentang Tanggal Spesifik Audit Log
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await getAuditLogsReport(startDate, endDate, 500, branchId || undefined);
                setLogs(res);
            } catch (err) {
                console.error("Failed to load audit logs", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [startDate, endDate, branchId]);

    const handlePrint = () => {
        window.print();
    };

    // Ekstrak unik aksi dari log untuk opsi select dropdown
    const uniqueActions = Array.from(new Set(logs.map(l => l.action))).filter(Boolean);

    // Filter logs secara lokal
    const filteredLogs = logs.filter(log => {
        const matchesSearch = 
            log.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            log.userName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            log.action?.toLowerCase().includes(searchQuery.toLowerCase());
            
        const matchesAction = selectedAction === "all" || log.action === selectedAction;
        
        return matchesSearch && matchesAction;
    });

    const handleExportExcel = () => {
        if (filteredLogs.length === 0) return;
        let csvContent = "\uFEFF"; // BOM UTF-8
        csvContent += `Laporan Jejak Audit Sistem (${startDate} s/d ${endDate})\n`;
        if (selectedAction !== "all") csvContent += `Filter Aksi: ${selectedAction}\n`;
        if (searchQuery) csvContent += `Pencarian: ${searchQuery}\n`;
        csvContent += "\nWaktu,Pengguna,Peran,Aksi,Deskripsi\n";

        filteredLogs.forEach(log => {
            csvContent += `"${new Date(log.createdAt).toLocaleString('id-ID')}","${(log.userName || 'System').replace(/"/g, '""')}","${log.userRole || 'SYSTEM'}","${log.action}","${(log.description || '').replace(/"/g, '""')}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `AuditLog_${startDate}_${selectedAction}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 printable-container">
            {/* Header & Filter Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#1a1a20] p-4 rounded-xl border border-white/10 no-print">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="text-violet-400" size={20} />
                    <div>
                        <div className="text-sm font-bold text-white">Jejak Keamanan & Aktivitas</div>
                        <div className="text-[10px] text-gray-500 font-mono">Menampilkan {filteredLogs.length} rekaman</div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Pemilih Tanggal Rentang Audit */}
                    <div className="flex items-center gap-1.5 bg-black/20 px-2 py-1 rounded-xl border border-white/10">
                        <span className="text-[10px] text-gray-400 font-bold hidden sm:inline">Periode:</span>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value || startDate)}
                            className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                        />
                        <span className="text-gray-600">-</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value || endDate)}
                            className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                        />
                    </div>

                    {/* Filter Kategori Aksi */}
                    <select
                        value={selectedAction}
                        onChange={(e) => setSelectedAction(e.target.value)}
                        className="px-2.5 py-1 bg-black/20 border border-white/10 text-white rounded-lg text-xs focus:outline-none focus:border-violet-500 font-bold"
                    >
                        <option value="all">Semua Aksi</option>
                        {uniqueActions.map(act => (
                            <option key={act} value={act}>{act}</option>
                        ))}
                    </select>

                    {/* Kotak Pencarian Lokal */}
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Cari rincian..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-7 pr-2 py-1 bg-black/20 border border-white/10 text-white rounded-lg text-xs focus:outline-none focus:border-violet-500 w-28 sm:w-36"
                        />
                        <Search className="absolute left-2.5 top-2 text-gray-500" size={12} />
                    </div>

                    <button
                        onClick={handleExportExcel}
                        className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
                        title="Unduh Log Audit ke format CSV/Excel"
                    >
                        <Download size={14} /> Export Excel
                    </button>

                    <button
                        onClick={handlePrint}
                        className="bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all border border-white/10"
                    >
                        <Printer size={14} /> Cetak
                    </button>
                </div>
            </div>

            {/* Print Header Visible Only on Print */}
            <div className="hidden print:block text-center pb-4 border-b border-gray-800">
                <h2 className="text-xl font-bold uppercase">Log Audit & Rekam Jejak Sistem</h2>
                <p className="text-xs text-gray-400 mt-0.5">Periode: {startDate} s/d {endDate}</p>
                {selectedAction !== "all" && <p className="text-[10px] text-violet-400 uppercase tracking-widest mt-1">Aksi: {selectedAction}</p>}
            </div>

            {/* Timeline Daftar Log */}
            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat jejak aktivitas dan keamanan sistem...</p>
                </div>
            ) : (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="divide-y divide-white/5">
                        {filteredLogs.map((log) => {
                            const Icon = ACTION_ICONS[log.action] || ACTION_ICONS.default;
                            const colorClass = ACTION_COLORS[log.action] || ACTION_COLORS.default;

                            return (
                                <div key={log.id} className="p-4 hover:bg-white/5 transition-colors flex items-start gap-3">
                                    <div className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center bg-white/5 border border-white/5`}>
                                        <Icon size={14} className={colorClass} />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                            <span className="font-bold text-white text-xs">{log.userName || "System"}</span>
                                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/5 text-gray-400 border border-white/5">
                                                {log.userRole || "SYSTEM"}
                                            </span>
                                            <span className="text-[10px] font-mono text-violet-300 font-bold tracking-wide">
                                                [{log.action}]
                                            </span>
                                        </div>
                                        <p className="text-gray-300 text-xs font-sans">{log.description}</p>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-xs font-mono text-gray-400">
                                            {new Date(log.createdAt).toLocaleTimeString('id-ID')}
                                        </div>
                                        <div className="text-[9px] text-gray-600 font-mono">
                                            {new Date(log.createdAt).toLocaleDateString('id-ID')}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {filteredLogs.length === 0 && (
                            <div className="p-12 text-center text-gray-500 font-sans">
                                Tidak ada rekaman jejak audit yang sesuai dengan filter/pencarian saat ini.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
