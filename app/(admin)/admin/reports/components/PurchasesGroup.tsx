"use client";

import { useState, useEffect } from "react";
import { getPurchasesAndPayablesReport } from "@/app/actions/reports";
import { ShoppingBag, FileText, CreditCard, Printer, Search, Download } from "lucide-react";

interface Props {
    branchId: number | null;
}

export default function PurchasesGroup({ branchId }: Props) {
    const [subTab, setSubTab] = useState<'ringkas' | 'utang' | 'pembayaran'>('ringkas');
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // State 1: Bulan Tahun (untuk tab Ringkas)
    const [monthYear, setMonthYear] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    // State 2: Per Tanggal (untuk tab Utang)
    const [singleDate, setSingleDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // State 3: Range Tanggal (untuk tab Pembayaran)
    const [rangeStart, setRangeStart] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [rangeEnd, setRangeEnd] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // Hitung tanggal dinamis kueri berdasarkan sub-tab
    let effectiveStart = rangeStart;
    let effectiveEnd = rangeEnd;

    if (subTab === 'ringkas') {
        effectiveStart = `${monthYear}-01`;
        effectiveEnd = new Date(Number(monthYear.split('-')[0]), Number(monthYear.split('-')[1]), 0).toISOString().split('T')[0];
    } else if (subTab === 'utang') {
        effectiveStart = singleDate;
        effectiveEnd = singleDate;
    }

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await getPurchasesAndPayablesReport(effectiveStart, effectiveEnd, branchId || undefined);
                setData(res);
            } catch (err) {
                console.error("Failed to load purchases report", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [effectiveStart, effectiveEnd, branchId, subTab]);

    const handlePrint = () => {
        window.print();
    };

    // Filter pencarian lokal
    const filteredPurchases = data?.summary?.list?.filter((po: any) => 
        po.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        po.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const filteredUtang = data?.utangList?.filter((po: any) => 
        po.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        po.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleExportExcel = () => {
        if (!data) return;
        let csvContent = "\uFEFF"; // BOM UTF-8

        if (subTab === 'ringkas') {
            csvContent += `Laporan Pembelian Ringkas (${monthYear})\n\n`;
            csvContent += "Tanggal,ID PO,Supplier,Status,Total Tagihan (IDR),Terbayar\n";
            filteredPurchases.forEach((po: any) => {
                csvContent += `"${new Date(po.date).toLocaleDateString('id-ID')}","${po.id}","${(po.supplier?.name || '').replace(/"/g, '""')}","${po.status}","${po.totalAmount}","${po.totalPaid}"\n`;
            });
        } else if (subTab === 'utang') {
            csvContent += `Nota Pembelian Belum Lunas per Tanggal (${singleDate})\n\n`;
            csvContent += "Supplier,ID PO,Tanggal Pesan,Nilai Tagihan (IDR),Telah Dicicil,Sisa Utang Bersih\n";
            filteredUtang.forEach((po: any) => {
                const sisa = po.totalAmount - po.totalPaid;
                csvContent += `"${(po.supplier?.name || '').replace(/"/g, '""')}","${po.id}","${new Date(po.date).toLocaleDateString('id-ID')}","${po.totalAmount}","${po.totalPaid}","${sisa}"\n`;
            });
        } else if (subTab === 'pembayaran') {
            csvContent += `Histori Pembayaran Utang Pemasok (${rangeStart} s/d ${rangeEnd})\n\n`;
            csvContent += "Tanggal Bayar,Supplier,ID PO,Metode,Catatan,Nominal Bayar (IDR)\n";
            data.paymentsHistory.forEach((p: any) => {
                csvContent += `"${new Date(p.date).toLocaleString('id-ID')}","${(p.po?.supplier?.name || '').replace(/"/g, '""')}","${p.po?.id || ''}","${p.method}","${(p.notes || '').replace(/"/g, '""')}","${p.amount}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Pembelian_${subTab}_${effectiveStart}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 printable-container">
            {/* Control & Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 no-print">
                <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                    <button
                        onClick={() => setSubTab('ringkas')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'ringkas' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <ShoppingBag size={14} /> Pembelian Ringkas {data?.summary ? `(${data.summary.totalOrders})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('utang')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'utang' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <FileText size={14} /> Nota Belum Lunas {data?.utangList ? `(${data.utangList.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('pembayaran')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'pembayaran' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <CreditCard size={14} /> Pembayaran Utang
                    </button>
                </div>

                {/* Filter Controls Tailored to Sub-Tab */}
                <div className="flex flex-wrap items-center gap-2">
                    {subTab === 'ringkas' && (
                        <div className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold">Bulan Tahun:</span>
                            <input
                                type="month"
                                value={monthYear}
                                onChange={(e) => setMonthYear(e.target.value || monthYear)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                            />
                        </div>
                    )}

                    {subTab === 'utang' && (
                        <div className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold">Per Tanggal:</span>
                            <input
                                type="date"
                                value={singleDate}
                                onChange={(e) => setSingleDate(e.target.value || singleDate)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                            />
                        </div>
                    )}

                    {subTab === 'pembayaran' && (
                        <div className="flex items-center gap-1.5 bg-black/20 px-2 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold hidden sm:inline">Range:</span>
                            <input
                                type="date"
                                value={rangeStart}
                                onChange={(e) => setRangeStart(e.target.value || rangeStart)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                            />
                            <span className="text-gray-600">-</span>
                            <input
                                type="date"
                                value={rangeEnd}
                                onChange={(e) => setRangeEnd(e.target.value || rangeEnd)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer px-0.5"
                            />
                        </div>
                    )}

                    {/* Kotak Pencarian Lokal */}
                    {['ringkas', 'utang'].includes(subTab) && (
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Cari Supplier/PO..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-7 pr-2 py-1 border border-white/10 rounded-lg bg-black/20 text-white text-xs focus:outline-none focus:border-violet-500 w-32 sm:w-36"
                            />
                            <Search size={12} className="absolute left-2.5 top-2 text-gray-500" />
                        </div>
                    )}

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
                <h2 className="text-xl font-bold uppercase">Laporan Pembelian & Utang Pemasok</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                    {subTab === 'ringkas' && `Periode Bulan: ${monthYear}`}
                    {subTab === 'utang' && `Posisi per Tanggal: ${singleDate}`}
                    {subTab === 'pembayaran' && `Rentang Waktu: ${rangeStart} s/d ${rangeEnd}`}
                </p>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Kategori: {subTab.toUpperCase()}</p>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat data Pembelian & Utang Pemasok...</p>
                </div>
            ) : !data ? (
                <div className="py-20 text-center text-gray-500">Gagal memuat laporan pembelian.</div>
            ) : subTab === 'ringkas' ? (
                <div className="space-y-6">
                    {/* Ringkasan Belanja */}
                    <div className="grid grid-cols-2 gap-4 no-print">
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-gray-500 font-bold uppercase">Total Pesanan Pembelian (PO)</div>
                            <div className="text-xl font-bold text-white mt-1">{data.summary.totalOrders} <span className="text-xs font-normal text-gray-500">dokumen</span></div>
                        </div>
                        <div className="bg-gradient-to-br from-orange-600/20 to-transparent p-4 rounded-xl border border-orange-500/20">
                            <div className="text-[10px] text-orange-400 font-bold uppercase">Akumulasi Nilai Belanja</div>
                            <div className="text-xl font-bold text-orange-400 mt-1">Rp {data.summary.totalAmount.toLocaleString('id-ID')}</div>
                        </div>
                    </div>

                    {/* Tabel PO */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider flex justify-between items-center">
                            <span>Daftar Transaksi Pembelian Kepada Pemasok</span>
                            <span className="text-[10px] text-gray-500 font-normal">Menampilkan {filteredPurchases.length} pesanan</span>
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">Tanggal / ID</th>
                                    <th className="p-3">Pemasok (Supplier)</th>
                                    <th className="p-3">Status Dokumen</th>
                                    <th className="p-3 text-right">Total Tagihan</th>
                                    <th className="p-3 text-right">Terbayar</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                                {filteredPurchases.map((po: any) => (
                                    <tr key={po.id} className="hover:bg-white/5">
                                        <td className="p-3 font-sans">
                                            <div className="text-gray-400">{new Date(po.date).toLocaleDateString('id-ID')}</div>
                                            <div className="text-[10px] text-gray-500 font-mono">#{po.id.slice(-6).toUpperCase()}</div>
                                        </td>
                                        <td className="p-3 font-bold text-white font-sans">{po.supplier?.name || '-'}</td>
                                        <td className="p-3 font-sans">
                                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                                po.status === 'RECEIVED' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 
                                                po.status === 'PARTIAL_RECEIVED' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 
                                                'bg-orange-500/10 text-orange-400 border border-orange-500/20'
                                            }`}>
                                                {po.status}
                                            </span>
                                        </td>
                                        <td className="p-3 text-right text-gray-300 font-bold">Rp {po.totalAmount.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right text-green-400">Rp {po.totalPaid.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                                {filteredPurchases.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada dokumen pesanan pembelian yang sesuai.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'utang' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-orange-500/10 border-b border-orange-500/20 flex justify-between items-center">
                        <span className="font-bold text-xs text-orange-400 uppercase tracking-wider">
                            Daftar Tagihan Belanja Belum Lunas (Utang PO Aktif)
                        </span>
                        <span className="text-xs font-mono font-bold text-orange-400">
                            Total Kewajiban Utang: Rp {filteredUtang.reduce((sum: number, po: any) => sum + (po.totalAmount - po.totalPaid), 0).toLocaleString('id-ID')}
                        </span>
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Pemasok & ID PO</th>
                                <th className="p-3">Tanggal Pesan</th>
                                <th className="p-3 text-right">Nilai Tagihan</th>
                                <th className="p-3 text-right">Telah Dicicil</th>
                                <th className="p-3 text-right">Sisa Utang Bersih</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {filteredUtang.map((po: any) => {
                                const sisa = po.totalAmount - po.totalPaid;
                                return (
                                    <tr key={po.id} className="hover:bg-white/5">
                                        <td className="p-3 font-sans">
                                            <div className="font-bold text-white">{po.supplier?.name || '-'}</div>
                                            <div className="text-[10px] text-gray-400 font-mono">#{po.id.slice(-6).toUpperCase()}</div>
                                        </td>
                                        <td className="p-3 text-gray-400 font-sans">{new Date(po.date).toLocaleDateString('id-ID')}</td>
                                        <td className="p-3 text-right text-gray-300">Rp {po.totalAmount.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right text-green-400">Rp {po.totalPaid.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right font-bold text-orange-400 text-sm">Rp {sisa.toLocaleString('id-ID')}</td>
                                    </tr>
                                );
                            })}
                            {filteredUtang.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-12 text-center text-gray-500 font-sans">
                                        🎉 Luar biasa! Seluruh tagihan pesanan pembelian per tanggal ini sudah lunas sepenuhnya.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider">
                        Riwayat Pelunasan dan Angsuran Utang Pemasok
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Tanggal Bayar</th>
                                <th className="p-3">Pemasok (Supplier)</th>
                                <th className="p-3">ID Pesanan (PO)</th>
                                <th className="p-3">Metode / Catatan</th>
                                <th className="p-3 text-right">Nominal Bayar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {data.paymentsHistory.map((p: any) => (
                                <tr key={p.id} className="hover:bg-white/5">
                                    <td className="p-3 text-gray-400 font-sans">{new Date(p.date).toLocaleString('id-ID')}</td>
                                    <td className="p-3 font-bold text-white font-sans">{p.po?.supplier?.name || '-'}</td>
                                    <td className="p-3 text-gray-400 font-mono">#{p.po?.id?.slice(-6).toUpperCase()}</td>
                                    <td className="p-3 font-sans">
                                        <div className="text-gray-300 font-bold">{p.method}</div>
                                        {p.notes && <div className="text-[10px] text-gray-500">{p.notes}</div>}
                                    </td>
                                    <td className="p-3 text-right font-bold text-green-400 text-sm">Rp {p.amount.toLocaleString('id-ID')}</td>
                                </tr>
                            ))}
                            {data.paymentsHistory.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Belum ada histori pembayaran utang di rentang tanggal ini.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
