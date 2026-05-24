"use client";

import { useState, useEffect } from "react";
import { getPemanduCommissionReport } from "@/app/actions/reports";
import { Users, FileSpreadsheet, CheckCircle, Clock, Printer, Search, Download } from "lucide-react";

interface Props {
    branchId: number | null;
}

export default function PemanduGroup({ branchId }: Props) {
    const [subTab, setSubTab] = useState<'ringkas' | 'rincian' | 'dibayar' | 'belum'>('ringkas');
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // State: Filter seragam Rentang Tanggal untuk semua laporan PL
    const [dateFrom, setDateFrom] = useState(() => {
        const d = new Date();
        // Default ke tanggal 1 bulan berjalan
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    });
    const [dateTo, setDateTo] = useState(() => {
        const d = new Date();
        // Default ke hari ini
        return d.toISOString().split('T')[0];
    });

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await getPemanduCommissionReport(dateFrom, dateTo, branchId || undefined);
                setData(res);
            } catch (err) {
                console.error("Failed to load pemandu report", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [dateFrom, dateTo, branchId]);

    const handlePrint = () => {
        window.print();
    };

    // Fungsi filter lokal
    const filterFunc = (item: any) => 
        item.pemandu?.namaAsli?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        item.pemandu?.namaAlias?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.session?.guestName?.toLowerCase().includes(searchTerm.toLowerCase());

    const filteredDetailed = data?.detailedAssignments?.filter(filterFunc) || [];
    const filteredRedeemed = data?.redeemedList?.filter(filterFunc) || [];
    const filteredPending = data?.pendingList?.filter(filterFunc) || [];

    const filteredSummary = data?.summaryList?.filter((pl: any) => 
        pl.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        pl.alias?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleExportExcel = () => {
        if (!data) return;
        let csvContent = "\uFEFF"; // BOM UTF-8

        if (subTab === 'ringkas') {
            csvContent += `Agregasi Komisi Pemandu Lagu (${dateFrom} s/d ${dateTo})\n\n`;
            csvContent += "Nama Asli,Alias,Total Sesi,Hak Komisi Kotor (IDR),Telah Dicairkan (IDR),Sisa Tertunda (IDR)\n";
            filteredSummary.forEach((pl: any) => {
                csvContent += `"${pl.name?.replace(/"/g, '""')}","${(pl.alias || '').replace(/"/g, '""')}","${pl.totalSessions}","${pl.totalCommission}","${pl.redeemedCommission}","${pl.pendingCommission}"\n`;
            });
        } else if (subTab === 'rincian') {
            csvContent += `Rincian Penugasan PL (${dateFrom} s/d ${dateTo})\n\n`;
            csvContent += "Waktu Ditugaskan,Nama PL,Sesi Tamu,Kamar,Nilai Komisi (IDR),Status Kupon\n";
            filteredDetailed.forEach((a: any) => {
                csvContent += `"${new Date(a.assignedAt).toLocaleString('id-ID')}","${(a.pemandu?.namaAsli || '').replace(/"/g, '""')}","${(a.session?.guestName || 'Guest').replace(/"/g, '""')}","${a.session?.room?.name || ''}","${a.commission}","${a.couponRedeemed ? 'REDEEMED' : 'PENDING'}"\n`;
            });
        } else if (subTab === 'dibayar') {
            csvContent += `Bonus Komisi Terbayar (${dateFrom} s/d ${dateTo})\n\n`;
            csvContent += "Waktu Cair,Nama PL,Referensi Sesi Kamar,Nominal Cair (IDR)\n";
            filteredRedeemed.forEach((a: any) => {
                const timeStr = a.redeemedAt ? new Date(a.redeemedAt).toLocaleString('id-ID') : new Date(a.assignedAt).toLocaleString('id-ID');
                csvContent += `"${timeStr}","${(a.pemandu?.namaAsli || '').replace(/"/g, '""')}","Sesi: ${(a.session?.guestName || 'Guest').replace(/"/g, '""')} (${a.session?.room?.name || ''})","${a.commission}"\n`;
            });
        } else if (subTab === 'belum') {
            csvContent += `Tunggakan Bonus PL Belum Cair (${dateFrom} s/d ${dateTo})\n\n`;
            csvContent += "Waktu Tugas,Nama PL,Asal Sesi Tamu,Nominal Terutang (IDR)\n";
            filteredPending.forEach((a: any) => {
                csvContent += `"${new Date(a.assignedAt).toLocaleString('id-ID')}","${(a.pemandu?.namaAsli || '').replace(/"/g, '""')}","${(a.session?.guestName || 'Guest').replace(/"/g, '""')} (${a.session?.room?.name || ''})","${a.commission}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_PL_${subTab}_${dateFrom}_to_${dateTo}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 printable-container">
            {/* Control & Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 no-print">
                <div className="flex flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                    <button
                        onClick={() => setSubTab('ringkas')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'ringkas' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Users size={14} /> Ringkas {data?.summaryList ? `(${data.summaryList.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('rincian')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'rincian' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <FileSpreadsheet size={14} /> Rincian Pendapatan {data?.detailedAssignments ? `(${data.detailedAssignments.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('dibayar')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'dibayar' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <CheckCircle size={14} /> Bonus Terbayar {data?.redeemedList ? `(${data.redeemedList.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('belum')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'belum' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Clock size={14} /> Belum Terbayar {data?.pendingList ? `(${data.pendingList.length})` : ''}
                    </button>
                </div>

                {/* Filter Input Seragam: Rentang Tanggal */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-xl border border-white/10">
                        <span className="text-[10px] text-gray-400 font-bold">Dari:</span>
                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value || dateFrom)}
                            className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                        />
                    </div>
                    <div className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-xl border border-white/10">
                        <span className="text-[10px] text-gray-400 font-bold">Sampai:</span>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value || dateTo)}
                            className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                        />
                    </div>

                    {/* Local Filter Box */}
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Cari PL / Tamu..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-7 pr-2 py-1 border border-white/10 rounded-lg bg-black/20 text-white text-xs focus:outline-none focus:border-violet-500 w-28 sm:w-36"
                        />
                        <Search size={12} className="absolute left-2.5 top-2 text-gray-500" />
                    </div>

                    <button
                        onClick={handleExportExcel}
                        className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
                        title="Unduh Laporan Excel/CSV"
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
                <h2 className="text-xl font-bold uppercase">Laporan Hak Komisi & Bonus PL</h2>
                <p className="text-xs text-gray-400 mt-0.5">Periode: {new Date(dateFrom).toLocaleDateString('id-ID')} s/d {new Date(dateTo).toLocaleDateString('id-ID')}</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Kategori: {subTab.toUpperCase()}</p>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat komisi & pembagian bagi hasil Pemandu Lagu...</p>
                </div>
            ) : !data ? (
                <div className="py-20 text-center text-gray-500">Gagal memuat laporan komisi PL.</div>
            ) : (
                <>
                    {/* Ringkasan Akumulasi Dana */}
                    <div className="grid grid-cols-3 gap-4 no-print">
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-gray-500 font-bold uppercase">Total Hak Komisi (Kotor)</div>
                            <div className="text-lg font-bold text-white mt-1">Rp {data.totals.grossCommission.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-green-400 font-bold uppercase">Telah Dicairkan (Redeemed)</div>
                            <div className="text-lg font-bold text-green-400 mt-1">Rp {data.totals.totalRedeemed.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-gradient-to-br from-red-600/20 to-transparent p-4 rounded-xl border border-red-500/20">
                            <div className="text-[10px] text-red-400 font-bold uppercase">Tunggakan Komisi (Pending)</div>
                            <div className="text-lg font-bold text-red-400 mt-1">Rp {data.totals.totalPending.toLocaleString('id-ID')}</div>
                        </div>
                    </div>

                    {/* SUB-TAB 1: RINGKAS */}
                    {subTab === 'ringkas' && (
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                            <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider flex justify-between items-center">
                                <span>Agregasi Omzet Bonus Per Individu Pemandu Lagu</span>
                                <span className="text-[10px] text-gray-500 font-normal">Menampilkan {filteredSummary.length} PL</span>
                            </div>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#111116] text-gray-500 uppercase">
                                    <tr>
                                        <th className="p-3">Nama Asli / Alias</th>
                                        <th className="p-3 text-center">Total Sesi Kamar</th>
                                        <th className="p-3 text-right">Total Hak Komisi</th>
                                        <th className="p-3 text-right">Telah Ditarik</th>
                                        <th className="p-3 text-right">Status Tersisa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 font-mono">
                                    {filteredSummary.map((pl: any) => (
                                        <tr key={pl.id} className="hover:bg-white/5">
                                            <td className="p-3 font-sans">
                                                <div className="font-bold text-white">{pl.name}</div>
                                                <div className="text-[10px] text-violet-400">Alias: {pl.alias || '-'}</div>
                                            </td>
                                            <td className="p-3 text-center text-gray-400 font-bold">{pl.totalSessions}x</td>
                                            <td className="p-3 text-right text-gray-300 font-bold">Rp {pl.totalCommission.toLocaleString('id-ID')}</td>
                                            <td className="p-3 text-right text-green-400">Rp {pl.redeemedCommission.toLocaleString('id-ID')}</td>
                                            <td className="p-3 text-right font-bold text-red-400">
                                                {pl.pendingCommission > 0 ? `Rp ${pl.pendingCommission.toLocaleString('id-ID')}` : <span className="text-green-500 font-sans text-[10px]">LUNAS</span>}
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredSummary.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada pemandu lagu yang sesuai.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* SUB-TAB 2: RINCIAN TUGAS */}
                    {subTab === 'rincian' && (
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                            <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider flex justify-between items-center">
                                <span>Laporan Rincian Penugasan Sesi Kamar PL</span>
                                <span className="text-[10px] text-gray-500 font-normal">Menampilkan {filteredDetailed.length} log</span>
                            </div>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#111116] text-gray-500 uppercase">
                                    <tr>
                                        <th className="p-3">Waktu Ditugaskan</th>
                                        <th className="p-3">Nama PL</th>
                                        <th className="p-3">Sesi Tamu & Kamar</th>
                                        <th className="p-3 text-right">Nilai Komisi</th>
                                        <th className="p-3 text-center">Status Kupon</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 font-mono">
                                    {filteredDetailed.map((a: any) => (
                                        <tr key={a.id} className="hover:bg-white/5">
                                            <td className="p-3 text-gray-400 font-sans">{new Date(a.assignedAt).toLocaleString('id-ID')}</td>
                                            <td className="p-3 font-bold text-white font-sans">{a.pemandu?.namaAsli || '-'}</td>
                                            <td className="p-3 font-sans">
                                                <div className="text-gray-300">{a.session?.guestName || 'Guest'}</div>
                                                <div className="text-[10px] text-gray-500">Kamar: {a.session?.room?.name || '-'}</div>
                                            </td>
                                            <td className="p-3 text-right font-bold text-green-400">Rp {a.commission.toLocaleString('id-ID')}</td>
                                            <td className="p-3 text-center font-sans">
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${a.couponRedeemed ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                                    {a.couponRedeemed ? 'REDEEMED' : 'PENDING'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredDetailed.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada rincian penugasan yang sesuai.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* SUB-TAB 3: BONUS TERBAYAR */}
                    {subTab === 'dibayar' && (
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                            <div className="p-4 bg-green-500/10 border-b border-green-500/20 font-bold text-xs text-green-400 uppercase tracking-wider flex justify-between items-center">
                                <span>Histori Kupon Komisi Yang Telah Dicairkan (Redeemed)</span>
                                <span className="text-[10px] text-gray-500 font-mono">Total: Rp {filteredRedeemed.reduce((sum: number, a: any) => sum + a.commission, 0).toLocaleString('id-ID')}</span>
                            </div>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#111116] text-gray-500 uppercase">
                                    <tr>
                                        <th className="p-3">Waktu Redeem</th>
                                        <th className="p-3">Nama PL</th>
                                        <th className="p-3">Referensi Sesi Kamar</th>
                                        <th className="p-3 text-right">Nominal Kupon</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 font-mono">
                                    {filteredRedeemed.map((a: any) => (
                                        <tr key={a.id} className="hover:bg-white/5">
                                            <td className="p-3 text-gray-400 font-sans">{a.redeemedAt ? new Date(a.redeemedAt).toLocaleString('id-ID') : new Date(a.assignedAt).toLocaleString('id-ID')}</td>
                                            <td className="p-3 font-bold text-white font-sans">{a.pemandu?.namaAsli || '-'}</td>
                                            <td className="p-3 text-gray-400 font-sans">Sesi: {a.session?.guestName || 'Guest'} ({a.session?.room?.name})</td>
                                            <td className="p-3 text-right font-bold text-green-400">Rp {a.commission.toLocaleString('id-ID')}</td>
                                        </tr>
                                    ))}
                                    {filteredRedeemed.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="p-8 text-center text-gray-500 font-sans">Belum ada komisi yang di-redeem di periode ini.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* SUB-TAB 4: BONUS BELUM TERBAYAR */}
                    {subTab === 'belum' && (
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                            <div className="p-4 bg-red-500/10 border-b border-red-500/20 font-bold text-xs text-red-400 uppercase tracking-wider flex justify-between items-center">
                                <span>Daftar Hak Bonus PL Belum Diklaim / Outstanding</span>
                                <span className="text-[10px] text-red-400 font-mono font-bold">Total Terutang: Rp {filteredPending.reduce((sum: number, a: any) => sum + a.commission, 0).toLocaleString('id-ID')}</span>
                            </div>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#111116] text-gray-500 uppercase">
                                    <tr>
                                        <th className="p-3">Waktu Penugasan</th>
                                        <th className="p-3">Nama PL</th>
                                        <th className="p-3">Asal Sesi Tamu</th>
                                        <th className="p-3 text-right">Nominal Tertunda</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 font-mono">
                                    {filteredPending.map((a: any) => (
                                        <tr key={a.id} className="hover:bg-white/5">
                                            <td className="p-3 text-gray-400 font-sans">{new Date(a.assignedAt).toLocaleString('id-ID')}</td>
                                            <td className="p-3 font-bold text-white font-sans">{a.pemandu?.namaAsli || '-'}</td>
                                            <td className="p-3 text-gray-400 font-sans">{a.session?.guestName || 'Guest'} ({a.session?.room?.name})</td>
                                            <td className="p-3 text-right font-bold text-red-400">Rp {a.commission.toLocaleString('id-ID')}</td>
                                        </tr>
                                    ))}
                                    {filteredPending.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="p-12 text-center text-gray-500 font-sans">
                                                🎉 Luar biasa! Seluruh kupon hak komisi PL telah diselesaikan/dicairkan.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
