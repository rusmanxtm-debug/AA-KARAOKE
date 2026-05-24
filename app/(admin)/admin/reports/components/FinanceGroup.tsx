"use client";

import { useState, useEffect } from "react";
import { getFinanceReport } from "@/app/actions/reports";
import { Scale, TrendingUp, FileSpreadsheet, Download, Printer, Wallet, Search, ArrowDownLeft, ArrowUpRight } from "lucide-react";

interface Props {
    branchId: number | null;
}

export default function FinanceGroup({ branchId }: Props) {
    const [subTab, setSubTab] = useState<'labarugi' | 'neraca' | 'kas'>('labarugi');
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Filter Laba Rugi: Bulan Tahun
    const [monthYear, setMonthYear] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    // Filter Neraca: Per Tanggal
    const [singleDate, setSingleDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // Filter Laporan Kas: Range Tanggal & Nama Akun Kas
    const [kasStartDate, setKasStartDate] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [kasEndDate, setKasEndDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });
    const [selectedAccount, setSelectedAccount] = useState<string>("all");
    const [kasSearch, setKasSearch] = useState("");

    // Perhitungan tanggal dinamis berdasarkan sub-tab aktif
    const effectiveStart = subTab === 'labarugi' ? `${monthYear}-01` : subTab === 'kas' ? kasStartDate : singleDate;
    const effectiveEnd = subTab === 'labarugi' 
        ? new Date(Number(monthYear.split('-')[0]), Number(monthYear.split('-')[1]), 0).toISOString().split('T')[0]
        : subTab === 'kas' ? kasEndDate : singleDate;

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await getFinanceReport(effectiveStart, effectiveEnd, branchId || undefined);
                setData(res);
            } catch (err) {
                console.error("Failed to load finance report", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [effectiveStart, effectiveEnd, branchId, subTab]);

    const handlePrint = () => {
        window.print();
    };

    // Ekstrak daftar unik Akun/Metode Kas yang tersedia
    const uniqueAccounts = Array.from(new Set(data?.kasFlows?.map((k: any) => k.account))).filter(Boolean) as string[];

    // Saring data kasFlows secara lokal
    const filteredKasFlows = data?.kasFlows?.filter((k: any) => {
        const matchesAcc = selectedAccount === "all" || k.account === selectedAccount;
        const matchesSearch = k.description?.toLowerCase().includes(kasSearch.toLowerCase()) ||
                              k.account?.toLowerCase().includes(kasSearch.toLowerCase());
        return matchesAcc && matchesSearch;
    }) || [];

    const handleExportExcel = () => {
        if (!data) return;
        const { neraca, labaRugi } = data;
        let csvContent = "\uFEFF"; // BOM UTF-8 agar kompatibel penuh di Excel

        if (subTab === 'labarugi') {
            csvContent += "Laporan Laba Rugi Operasional\n";
            csvContent += `Periode: ${effectiveStart} s/d ${effectiveEnd}\n\n`;
            csvContent += "Kategori,Nominal (IDR)\n";
            csvContent += `"Pendapatan Kotor Operasional","${labaRugi.pendapatanKotor}"\n`;
            csvContent += `"(-) Harga Pokok Penjualan (HPP)","${labaRugi.hpp}"\n`;
            csvContent += `"Laba Kotor (Gross Profit)","${labaRugi.labaKotor}"\n`;
            csvContent += `"(-) Beban Operasional (Expenses)","${labaRugi.bebanOperasional}"\n`;
            csvContent += `"(-) Bagi Hasil Komisi PL","${labaRugi.bebanKomisiPL}"\n`;
            csvContent += `"Laba Bersih (Net Operating Income)","${labaRugi.labaBersih}"\n\n`;

            if (labaRugi.rincianBeban && labaRugi.rincianBeban.length > 0) {
                csvContent += "Rincian Beban Pengeluaran\n";
                csvContent += "Tanggal,Kategori,Keterangan,Nominal\n";
                labaRugi.rincianBeban.forEach((b: any) => {
                    csvContent += `"${new Date(b.date).toLocaleDateString('id-ID')}","${b.category}","${(b.description || '').replace(/"/g, '""')}","${b.amount}"\n`;
                });
            }
        } else if (subTab === 'neraca') {
            csvContent += `Laporan Posisi Keuangan (Neraca) per ${singleDate}\n\n`;
            csvContent += "AKTIVA,Nominal (IDR)\n";
            csvContent += `"Kas & Bank","${neraca.aset.kasDanBank}"\n`;
            if (neraca.aset.kasDetail && neraca.aset.kasDetail.length > 0) {
                neraca.aset.kasDetail.forEach((kd: any) => {
                    csvContent += `  "- ${kd.method}","${kd.amount}"\n`;
                });
            }
            csvContent += `"Piutang Usaha","${neraca.aset.piutangUsaha}"\n`;
            csvContent += `"Persediaan","${neraca.aset.persediaanBarang}"\n`;
            csvContent += `"TOTAL AKTIVA","${neraca.aset.totalAset}"\n\n`;
            csvContent += "PASIVA & MODAL,Nominal (IDR)\n";
            csvContent += `"Utang Usaha","${neraca.liabilitas.utangUsaha}"\n`;
            csvContent += `"Laba Di Tahan (Menampung Laba Rugi Tahun Lalu)","${neraca.ekuitas.modalDasar}"\n`;
            csvContent += `"Saldo Laba (untuk Menampung Laba Rugi)","${neraca.ekuitas.labaBerjalan}"\n`;
            csvContent += `"TOTAL PASIVA & MODAL","${neraca.liabilitas.totalLiabilitas + neraca.ekuitas.totalEkuitas}"\n`;
        } else {
            csvContent += `Laporan Arus Kas / Buku Kas (${kasStartDate} s/d ${kasEndDate})\n`;
            if (selectedAccount !== 'all') csvContent += `Akun Kas: ${selectedAccount}\n`;
            csvContent += "\nTanggal,Akun/Nama Kas,Tipe Aliran,Keterangan,Nominal (IDR)\n";
            filteredKasFlows.forEach((k: any) => {
                csvContent += `"${new Date(k.date).toLocaleString('id-ID')}","${k.account}","${k.type}","${(k.description || '').replace(/"/g, '""')}","${k.amount}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Keuangan_${subTab}_${effectiveStart}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 printable-container">
            {/* Control & Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 no-print">
                <div className="flex flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                    <button
                        onClick={() => setSubTab('labarugi')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'labarugi' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <TrendingUp size={14} /> Laba Rugi
                    </button>
                    <button
                        onClick={() => setSubTab('neraca')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'neraca' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Scale size={14} /> Neraca
                    </button>
                    <button
                        onClick={() => setSubTab('kas')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'kas' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Wallet size={14} /> Laporan Kas
                    </button>
                </div>

                {/* Filter Inputs Terkustomisasi Per Sub-Tab */}
                <div className="flex flex-wrap items-center gap-2">
                    {subTab === 'labarugi' && (
                        <div className="flex items-center gap-1.5 bg-black/20 px-2.5 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold">Bulan:</span>
                            <input
                                type="month"
                                value={monthYear}
                                onChange={(e) => setMonthYear(e.target.value || monthYear)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                            />
                        </div>
                    )}

                    {subTab === 'neraca' && (
                        <div className="flex items-center gap-1.5 bg-black/20 px-2.5 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold">Per Tanggal:</span>
                            <input
                                type="date"
                                value={singleDate}
                                onChange={(e) => setSingleDate(e.target.value || singleDate)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                            />
                        </div>
                    )}

                    {subTab === 'kas' && (
                        <>
                            {/* Filter Akun/Nama Kas */}
                            <select
                                value={selectedAccount}
                                onChange={(e) => setSelectedAccount(e.target.value)}
                                className="px-2 py-1 bg-black/20 border border-white/10 text-white rounded-lg text-xs focus:outline-none focus:border-violet-500 font-bold"
                            >
                                <option value="all">💳 Semua Akun Kas</option>
                                {uniqueAccounts.map(acc => (
                                    <option key={acc} value={acc}>{acc}</option>
                                ))}
                            </select>

                            {/* Range Tanggal Kas */}
                            <div className="flex items-center gap-1 bg-black/20 px-2 py-1 rounded-xl border border-white/10">
                                <input
                                    type="date"
                                    value={kasStartDate}
                                    onChange={(e) => setKasStartDate(e.target.value || kasStartDate)}
                                    className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                                />
                                <span className="text-gray-600">-</span>
                                <input
                                    type="date"
                                    value={kasEndDate}
                                    onChange={(e) => setKasEndDate(e.target.value || kasEndDate)}
                                    className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                                />
                            </div>

                            {/* Pencarian Keterangan */}
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Cari rincian..."
                                    value={kasSearch}
                                    onChange={(e) => setKasSearch(e.target.value)}
                                    className="pl-7 pr-2 py-1 bg-black/20 border border-white/10 text-white rounded-lg text-xs focus:outline-none focus:border-violet-500 w-24 sm:w-32"
                                />
                                <Search size={12} className="absolute left-2.5 top-2 text-gray-500" />
                            </div>
                        </>
                    )}

                    <button
                        onClick={handleExportExcel}
                        className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
                        title="Unduh ke format Excel/CSV"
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
            <div className="hidden print:block text-center pb-6 border-b border-gray-800">
                <h2 className="text-2xl font-bold uppercase tracking-wider">Laporan Keuangan Eksekutif</h2>
                <p className="text-sm text-gray-400 mt-1">
                    {subTab === 'labarugi' ? `Periode Bulan: ${monthYear}` : subTab === 'neraca' ? `Posisi per Tanggal: ${singleDate}` : `Periode Arus Kas: ${kasStartDate} s/d ${kasEndDate}`}
                </p>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mt-0.5">
                    {subTab === 'labarugi' ? 'Laporan Laba Rugi Komprehensif' : subTab === 'neraca' ? 'Laporan Posisi Keuangan (Neraca Formal)' : `Buku Kas / Arus Kas (${selectedAccount})`}
                </p>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat laporan dan sinkronisasi jurnal ganda...</p>
                </div>
            ) : !data ? (
                <div className="py-20 text-center text-gray-500">Gagal memuat laporan keuangan.</div>
            ) : subTab === 'labarugi' ? (
                <div className="space-y-6">
                    {/* Visual Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 no-print">
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-gray-500 font-bold uppercase">Pendapatan Kotor</div>
                            <div className="text-xl font-bold text-white mt-1">Rp {data.labaRugi.pendapatanKotor.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-orange-400 font-bold uppercase">HPP (COGS)</div>
                            <div className="text-xl font-bold text-orange-400 mt-1">Rp {data.labaRugi.hpp.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-red-400 font-bold uppercase">Beban Operasional & PL</div>
                            <div className="text-xl font-bold text-red-400 mt-1">Rp {(data.labaRugi.bebanOperasional + data.labaRugi.bebanKomisiPL).toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-gradient-to-br from-green-600/20 to-emerald-600/10 p-4 rounded-xl border border-green-500/20">
                            <div className="text-[10px] text-green-400 font-bold uppercase">Laba Bersih</div>
                            <div className="text-xl font-bold text-green-400 mt-1">Rp {data.labaRugi.labaBersih.toLocaleString('id-ID')}</div>
                        </div>
                    </div>

                    {/* Table Laba Rugi */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10 flex justify-between items-center">
                            <span className="font-bold text-sm text-white flex items-center gap-2">
                                <FileSpreadsheet size={16} className="text-violet-400" /> Ringkasan Laba Rugi
                            </span>
                            <span className="text-xs text-gray-500 font-mono">Mata Uang: IDR</span>
                        </div>
                        <table className="w-full text-left text-sm">
                            <tbody className="divide-y divide-white/5">
                                <tr className="hover:bg-white/5">
                                    <td className="p-4 font-medium text-gray-300">Pendapatan Kotor Operasional</td>
                                    <td className="p-4 text-right font-mono font-bold text-white">Rp {data.labaRugi.pendapatanKotor.toLocaleString('id-ID')}</td>
                                </tr>
                                <tr className="hover:bg-white/5 bg-red-500/5">
                                    <td className="p-4 font-medium text-orange-300 pl-8">(-) Harga Pokok Penjualan (HPP / Dasar Produk)</td>
                                    <td className="p-4 text-right font-mono text-orange-400">Rp {data.labaRugi.hpp.toLocaleString('id-ID')}</td>
                                </tr>
                                <tr className="bg-white/5 font-bold">
                                    <td className="p-4 text-violet-300 uppercase text-xs tracking-wider">Laba Kotor (Gross Profit)</td>
                                    <td className="p-4 text-right font-mono text-violet-300">Rp {data.labaRugi.labaKotor.toLocaleString('id-ID')}</td>
                                </tr>
                                <tr className="hover:bg-white/5">
                                    <td className="p-4 font-medium text-gray-400 pl-8">(-) Beban Pengeluaran Operasional (Expenses)</td>
                                    <td className="p-4 text-right font-mono text-red-400">Rp {data.labaRugi.bebanOperasional.toLocaleString('id-ID')}</td>
                                </tr>
                                <tr className="hover:bg-white/5">
                                    <td className="p-4 font-medium text-gray-400 pl-8">(-) Bagi Hasil Komisi Pemandu Lagu (PL)</td>
                                    <td className="p-4 text-right font-mono text-red-400">Rp {data.labaRugi.bebanKomisiPL.toLocaleString('id-ID')}</td>
                                </tr>
                                <tr className="bg-gradient-to-r from-green-500/10 to-transparent border-t-2 border-green-500/30">
                                    <td className="p-4 font-bold text-green-400 uppercase tracking-wider text-base">Laba Bersih (Net Operating Income)</td>
                                    <td className="p-4 text-right font-mono font-bold text-green-400 text-lg">Rp {data.labaRugi.labaBersih.toLocaleString('id-ID')}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Rincian Beban Operasional */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10">
                            <span className="font-bold text-xs text-gray-400 uppercase tracking-wider">Rincian Beban Operasional (Expenses)</span>
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">Tanggal</th>
                                    <th className="p-3">Kategori</th>
                                    <th className="p-3">Keterangan</th>
                                    <th className="p-3 text-right">Nominal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {data.labaRugi.rincianBeban?.map((b: any) => (
                                    <tr key={b.id} className="hover:bg-white/5">
                                        <td className="p-3 text-gray-400">{new Date(b.date).toLocaleDateString('id-ID')}</td>
                                        <td className="p-3 font-bold text-gray-300">{b.category}</td>
                                        <td className="p-3 text-gray-400">{b.description || '-'}</td>
                                        <td className="p-3 text-right font-mono text-red-400">Rp {b.amount.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                                {(!data.labaRugi.rincianBeban || data.labaRugi.rincianBeban.length === 0) && (
                                    <tr>
                                        <td colSpan={4} className="p-6 text-center text-gray-500">Tidak ada pencatatan beban operasional pada periode ini.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'neraca' ? (
                /* NERACA STANDAR AKUNTANSI (DOUBLE ENTRY: AKTIVA VS PASIVA SEIMBANG) */
                <div className="space-y-4">
                    <div className="bg-violet-500/10 border border-violet-500/20 p-3 rounded-xl flex justify-between items-center text-xs">
                        <span className="text-violet-300 font-bold flex items-center gap-1.5">
                            <Scale size={14} /> Format Neraca Simpel (Double-Entry Bookkeeping)
                        </span>
                        <span className={`font-mono font-bold ${data.neraca.selisihNeraca < 1 ? 'text-emerald-400' : 'text-orange-400'}`}>
                            {data.neraca.selisihNeraca < 1 ? 'STATUS: SEIMBANG (BALANCED) ✓' : `STATUS: SELISIH Rp ${data.neraca.selisihNeraca.toLocaleString('id-ID')}`}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                        {/* AKTIVA */}
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 flex flex-col overflow-hidden justify-between">
                            <div>
                                <div className="p-4 bg-gradient-to-r from-blue-600/20 to-transparent border-b border-blue-500/20">
                                    <h4 className="font-bold text-blue-400 uppercase tracking-wider text-xs">AKTIVA</h4>
                                </div>
                                <div className="p-4">
                                    <table className="w-full text-left text-xs sm:text-sm">
                                        <tbody className="divide-y divide-white/5 font-sans">
                                            {/* Kas & Bank (Utama) */}
                                            <tr className="hover:bg-white/5">
                                                <td className="py-3 font-bold text-gray-200">Kas & Bank</td>
                                                <td className="py-3 text-right font-mono font-bold text-white">Rp {data.neraca.aset.kasDanBank.toLocaleString('id-ID')}</td>
                                            </tr>
                                            {/* Rincian Tipe Pembayaran */}
                                            {data.neraca.aset.kasDetail && data.neraca.aset.kasDetail.length > 0 ? (
                                                data.neraca.aset.kasDetail.map((kd: any) => (
                                                    <tr key={kd.method} className="hover:bg-white/5 bg-black/5">
                                                        <td className="py-2 pl-6 text-gray-400 text-xs flex items-center gap-2">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
                                                            {kd.method}
                                                        </td>
                                                        <td className={`py-2 text-right font-mono text-xs ${kd.amount < 0 ? 'text-rose-400' : 'text-gray-400'}`}>
                                                            Rp {kd.amount.toLocaleString('id-ID')}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr className="hover:bg-white/5 bg-black/5">
                                                    <td className="py-2 pl-6 text-gray-400 text-xs">- Tidak ada transaksi -</td>
                                                    <td className="py-2 text-right font-mono text-gray-400 text-xs">Rp 0</td>
                                                </tr>
                                            )}
                                            {/* Piutang Usaha */}
                                            <tr className="hover:bg-white/5">
                                                <td className="py-3 font-medium text-gray-200">Piutang Usaha</td>
                                                <td className="py-3 text-right font-mono font-bold text-blue-400">Rp {data.neraca.aset.piutangUsaha.toLocaleString('id-ID')}</td>
                                            </tr>
                                            {/* Persediaan */}
                                            <tr className="hover:bg-white/5">
                                                <td className="py-3 font-medium text-gray-200">Persediaan</td>
                                                <td className="py-3 text-right font-mono font-bold text-amber-400">Rp {data.neraca.aset.persediaanBarang.toLocaleString('id-ID')}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* TOTAL AKTIVA */}
                            <div className="p-4 bg-blue-500/10 border-t-2 border-blue-500/30 flex justify-between items-center mt-4">
                                <span className="font-bold text-blue-300 uppercase tracking-wider text-xs sm:text-sm">Total Aktiva</span>
                                <span className="font-mono font-bold text-blue-400 text-base sm:text-lg">Rp {data.neraca.aset.totalAset.toLocaleString('id-ID')}</span>
                            </div>
                        </div>

                        {/* PASIVA & MODAL */}
                        <div className="bg-[#1a1a20] rounded-xl border border-white/10 flex flex-col overflow-hidden justify-between">
                            <div>
                                <div className="p-4 bg-gradient-to-r from-orange-600/20 to-transparent border-b border-orange-500/20">
                                    <h4 className="font-bold text-orange-400 uppercase tracking-wider text-xs">PASIVA & MODAL</h4>
                                </div>
                                <div className="p-4 space-y-4">
                                    {/* Pasiva (Kewajiban) */}
                                    <div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Pasiva (Kewajiban)</div>
                                        <table className="w-full text-left text-xs sm:text-sm">
                                            <tbody className="divide-y divide-white/5 font-sans">
                                                <tr className="hover:bg-white/5">
                                                    <td className="py-2 text-gray-200">Utang Usaha</td>
                                                    <td className="py-2 text-right font-mono font-bold text-orange-400">Rp {data.neraca.liabilitas.utangUsaha.toLocaleString('id-ID')}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Modal */}
                                    <div className="pt-2 border-t border-white/5">
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Modal</div>
                                        <table className="w-full text-left text-xs sm:text-sm">
                                            <tbody className="divide-y divide-white/5 font-sans">
                                                <tr className="hover:bg-white/5">
                                                    <td className="py-2 text-gray-200">Laba Di Tahan (Menampung Laba Rugi Tahun Lalu)</td>
                                                    <td className="py-2 text-right font-mono text-gray-300">Rp {data.neraca.ekuitas.modalDasar.toLocaleString('id-ID')}</td>
                                                </tr>
                                                <tr className="hover:bg-white/5">
                                                    <td className="py-2 text-gray-200">Saldo Laba (untuk Menampung Laba Rugi)</td>
                                                    <td className="py-2 text-right font-mono font-bold text-emerald-400">Rp {data.neraca.ekuitas.labaBerjalan.toLocaleString('id-ID')}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>

                            {/* TOTAL PASIVA & MODAL */}
                            <div className="p-4 bg-orange-500/10 border-t-2 border-orange-500/30 flex justify-between items-center mt-4">
                                <span className="font-bold text-orange-300 uppercase tracking-wider text-xs sm:text-sm">Total Pasiva & Modal</span>
                                <span className="font-mono font-bold text-orange-400 text-base sm:text-lg">Rp {(data.neraca.liabilitas.totalLiabilitas + data.neraca.ekuitas.totalEkuitas).toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* SUB-TAB BARU: LAPORAN KAS / ARUS KAS */
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 flex justify-between items-center">
                        <span className="font-bold text-xs text-gray-400 uppercase tracking-wider">Histori Arus Kas & Pembayaran</span>
                        <span className="text-[10px] text-gray-500 font-mono">Menampilkan {filteredKasFlows.length} entri</span>
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Waktu Transaksi</th>
                                <th className="p-3">Nama / Akun Kas</th>
                                <th className="p-3 text-center">Arah Aliran</th>
                                <th className="p-3">Keterangan Rincian</th>
                                <th className="p-3 text-right">Nominal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {filteredKasFlows.map((k: any) => (
                                <tr key={k.id} className="hover:bg-white/5">
                                    <td className="p-3 text-gray-400 font-sans">{new Date(k.date).toLocaleString('id-ID')}</td>
                                    <td className="p-3 font-bold text-white font-sans">
                                        <span className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-[10px]">
                                            {k.account}
                                        </span>
                                    </td>
                                    <td className="p-3 text-center font-sans">
                                        {k.type === 'IN' ? (
                                            <span className="inline-flex items-center gap-0.5 text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-bold text-[9px]">
                                                <ArrowDownLeft size={10} /> MASUK
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-0.5 text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded font-bold text-[9px]">
                                                <ArrowUpRight size={10} /> KELUAR
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-3 text-gray-300 font-sans">{k.description || '-'}</td>
                                    <td className={`p-3 text-right font-bold ${k.type === 'IN' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {k.type === 'IN' ? '+' : '-'} Rp {k.amount.toLocaleString('id-ID')}
                                    </td>
                                </tr>
                            ))}
                            {filteredKasFlows.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-12 text-center text-gray-500 font-sans">
                                        Tidak ada catatan transaksi pada filter nama akun / rentang tanggal ini.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
