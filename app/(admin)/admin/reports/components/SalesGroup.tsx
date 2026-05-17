"use client";

import React, { useState, useEffect } from "react";
import { getSalesAndReceivablesReport, getDetailedSalesInvoiceReport } from "@/app/actions/reports";
import { BarChart3, Clock, ShoppingBag, CreditCard, AlertTriangle, Printer, Search, Download, FileText } from "lucide-react";

interface Props {
    branchId: number | null;
}

export default function SalesGroup({ branchId }: Props) {
    const [subTab, setSubTab] = useState<'ringkas' | 'shift' | 'barang' | 'piutang' | 'pembayaran' | 'struk' | 'rincian'>('ringkas');
    const [data, setData] = useState<any>(null);
    const [ledgerData, setLedgerData] = useState<any[]>([]);
    const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // State 1: Filter Bulan dan Tahun (untuk tab Ringkas & Shift)
    const [monthYear, setMonthYear] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    // State 2: Range Tanggal (untuk tab Barang, Pembayaran, Struk, Rincian)
    const [rangeStart, setRangeStart] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [rangeEnd, setRangeEnd] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // State 3: Per Tanggal (untuk tab Piutang)
    const [singleDate, setSingleDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // Hitung tanggal dinamis kueri berdasarkan sub-tab
    let effectiveStart = rangeStart;
    let effectiveEnd = rangeEnd;

    if (['ringkas', 'shift'].includes(subTab)) {
        effectiveStart = `${monthYear}-01`;
        effectiveEnd = new Date(Number(monthYear.split('-')[0]), Number(monthYear.split('-')[1]), 0).toISOString().split('T')[0];
    } else if (subTab === 'piutang') {
        effectiveStart = singleDate;
        effectiveEnd = singleDate;
    }

    useEffect(() => {
        if (!['struk', 'rincian'].includes(subTab)) {
            async function load() {
                setLoading(true);
                try {
                    const res = await getSalesAndReceivablesReport(effectiveStart, effectiveEnd, branchId || undefined);
                    setData(res);
                } catch (err) {
                    console.error("Failed to load sales report", err);
                } finally {
                    setLoading(false);
                }
            }
            load();
        }
    }, [effectiveStart, effectiveEnd, branchId, subTab]);

    useEffect(() => {
        if (['struk', 'rincian'].includes(subTab)) {
            async function loadLedger() {
                setLoading(true);
                try {
                    const res = await getDetailedSalesInvoiceReport(rangeStart, rangeEnd, branchId || undefined);
                    setLedgerData(res);
                    if (res && res.length > 0) {
                        setSelectedInvoice(res[0]);
                    }
                } catch (err) {
                    console.error("Failed to load invoice ledger", err);
                } finally {
                    setLoading(false);
                }
            }
            loadLedger();
        }
    }, [rangeStart, rangeEnd, branchId, subTab]);

    const handlePrint = () => {
        window.print();
    };

    // Cari/Filter lokal
    const filteredItems = data?.itemAnalytics?.filter((item: any) => 
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        item.category.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const filteredPayments = data?.payments?.filter((p: any) => 
        p.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.method?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.session?.guestName?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const filteredLedger = ledgerData?.filter((inv: any) => 
        inv.invoiceId?.toString().toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.roomName?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleExportExcel = () => {
        if (!data && !['struk', 'rincian'].includes(subTab)) return;
        let csvContent = "\uFEFF"; // BOM UTF-8

        if (subTab === 'ringkas') {
            csvContent += `Laporan Penjualan Ringkas Harian (${monthYear})\n\n`;
            csvContent += "Tanggal,Omzet Kotor (IDR),Total Diskon,Penjualan Bersih\n";
            data.dailySummary.forEach((d: any) => {
                csvContent += `"${d.date}","${d.gross}","${d.discount}","${d.net}"\n`;
            });
        } else if (subTab === 'shift') {
            csvContent += `Laporan Histori Shift Kasir (${monthYear})\n\n`;
            csvContent += "Kasir,Waktu Mulai,Waktu Selesai,Total Trx,Modal Awal,Total Penjualan,Setoran Fisik Akhir,Status\n";
            data.shiftHistory.forEach((s: any) => {
                csvContent += `"${(s.cashierName || 'Kasir').replace(/"/g, '""')}","${s.startTime}","${s.endTime || 'Sedang Berjalan'}","${s.transactions}","${s.startCash}","${s.totalSales}","${s.endCash ?? ''}","${s.status}"\n`;
            });
        } else if (subTab === 'barang') {
            csvContent += `Analitik Penjualan Per Barang (${rangeStart} s/d ${rangeEnd})\n\n`;
            csvContent += "Nama Produk,Kategori,Qty Terjual,Total Kontribusi Omzet (IDR)\n";
            filteredItems.forEach((item: any) => {
                csvContent += `"${item.name?.replace(/"/g, '""')}","${item.category?.replace(/"/g, '""')}","${item.qty}","${item.revenue}"\n`;
            });
        } else if (subTab === 'piutang') {
            csvContent += `Daftar Piutang Tamu Belum Lunas per Tanggal (${singleDate})\n\n`;
            csvContent += "Pelanggan,Kamar,Sesi Berakhir,Total Tagihan,Terbayar,Sisa Piutang Menggantung\n";
            data.piutangList.forEach((s: any) => {
                const sisa = s.totalAmount - (s.totalPaid || 0);
                csvContent += `"${(s.guestName || 'Guest').replace(/"/g, '""')}","${s.room?.name || '-'}","${s.endTime || '-'}","${s.totalAmount}","${s.totalPaid || 0}","${sisa}"\n`;
            });
        } else if (subTab === 'pembayaran') {
            csvContent += `Rincian Aliran Pembayaran Masuk (${rangeStart} s/d ${rangeEnd})\n\n`;
            csvContent += "Waktu,Metode,Ref/Catatan,Asal Tagihan,Nominal (IDR)\n";
            filteredPayments.forEach((p: any) => {
                const sourceInfo = p.session ? `Sesi Tamu: ${p.session.guestName || 'Guest'}` : (p.order ? `Order #${p.order.id}` : '-');
                csvContent += `"${p.createdAt}","${p.method || 'CASH'}","${(p.reference || '').replace(/"/g, '""')}","${sourceInfo.replace(/"/g, '""')}","${p.amount}"\n`;
            });
        } else if (subTab === 'rincian') {
            csvContent += `Laporan Penjualan Rincian Ledger (${rangeStart} s/d ${rangeEnd})\n\n`;
            csvContent += "Nomor Nota,Tanggal,Nama Pelanggan,Nomor/Nama Barang,Kuantiti,Satuan,Harga Satuan,Discount Item,Total Item\n";
            filteredLedger.forEach((inv: any) => {
                const dt = new Date(inv.date).toLocaleString('id-ID');
                const cust = (inv.customerName || 'Guest').replace(/"/g, '""');
                inv.lineItems.forEach((item: any) => {
                    csvContent += `"${inv.invoiceId}","${dt}","${cust}","${(item.name || '').replace(/"/g, '""')}","${item.qty}","${item.unit}","${item.price}","${item.discount}","${item.total}"\n`;
                });
                // Append summary row
                csvContent += `""TOTAL #${inv.invoiceId}"",""Subtotal: Rp ${inv.subtotal}"",""Diskon Nota: Rp ${inv.discountNota}"",""Total Nota: Rp ${inv.totalNota}"",""Pembayaran: ${inv.paymentSummaryString?.replace(/"/g, '""')}"",""Sisa: Rp ${inv.sisaNota}"",""*"",""*"",""*""\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Penjualan_${subTab}_${effectiveStart}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Hitung total ringkasan
    const totalGross = data?.dailySummary?.reduce((sum: number, d: any) => sum + d.gross, 0) || 0;
    const totalDiscounts = data?.dailySummary?.reduce((sum: number, d: any) => sum + d.discount, 0) || 0;
    const totalNet = data?.dailySummary?.reduce((sum: number, d: any) => sum + d.net, 0) || 0;

    // Hitung distribusi metode pembayaran
    const methodMap = new Map<string, number>();
    data?.payments?.forEach((p: any) => {
        const m = p.method || 'CASH';
        methodMap.set(m, (methodMap.get(m) || 0) + p.amount);
    });
    const methodDist = Array.from(methodMap.entries()).map(([method, amount]) => ({ method, amount }));

    return (
        <div className="space-y-6 printable-container">
            {/* Control & Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 no-print">
                <div className="flex flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                    <button
                        onClick={() => setSubTab('ringkas')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'ringkas' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <BarChart3 size={14} /> Ringkas
                    </button>
                    <button
                        onClick={() => setSubTab('shift')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'shift' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Clock size={14} /> Shift
                    </button>
                    <button
                        onClick={() => setSubTab('barang')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'barang' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <ShoppingBag size={14} /> Per Barang
                    </button>
                    <button
                        onClick={() => setSubTab('piutang')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'piutang' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <AlertTriangle size={14} /> Piutang {data?.piutangList ? `(${data.piutangList.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('pembayaran')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'pembayaran' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <CreditCard size={14} /> Pembayaran
                    </button>
                    <button
                        onClick={() => setSubTab('struk')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'struk' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <FileText size={14} /> Struk Kasir
                    </button>
                    <button
                        onClick={() => setSubTab('rincian')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'rincian' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <ShoppingBag size={14} /> Rincian Nota
                    </button>
                </div>

                {/* Filter Input Tailored to Current Sub-Tab */}
                <div className="flex flex-wrap items-center gap-2">
                    {['ringkas', 'shift'].includes(subTab) && (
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

                    {['barang', 'pembayaran', 'struk', 'rincian'].includes(subTab) && (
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

                    {subTab === 'piutang' && (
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

                    {/* Local Filter Box */}
                    {['barang', 'pembayaran', 'struk', 'rincian'].includes(subTab) && (
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Cari..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-7 pr-2 py-1 border border-white/10 rounded-lg bg-black/20 text-white text-xs focus:outline-none focus:border-violet-500 w-28 sm:w-32"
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
                <h2 className="text-xl font-bold uppercase">Laporan Penjualan & Piutang</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                    {['ringkas', 'shift'].includes(subTab) && `Periode Bulan: ${monthYear}`}
                    {['barang', 'pembayaran'].includes(subTab) && `Rentang Waktu: ${rangeStart} s/d ${rangeEnd}`}
                    {subTab === 'piutang' && `Posisi per Tanggal: ${singleDate}`}
                </p>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Kategori: {subTab.toUpperCase()}</p>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat metrik Penjualan & Piutang...</p>
                </div>
            ) : (!data && !['struk', 'rincian'].includes(subTab)) ? (
                <div className="py-20 text-center text-gray-500">Gagal memuat data penjualan.</div>
            ) : subTab === 'ringkas' ? (
                <div className="space-y-6">
                    {/* Ringkasan Angka */}
                    <div className="grid grid-cols-3 gap-4 no-print">
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-gray-500 font-bold uppercase">Omzet Kotor</div>
                            <div className="text-lg font-bold text-white mt-1">Rp {totalGross.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                            <div className="text-[10px] text-orange-400 font-bold uppercase">Total Diskon</div>
                            <div className="text-lg font-bold text-orange-400 mt-1">Rp {totalDiscounts.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="bg-gradient-to-br from-violet-600/20 to-transparent p-4 rounded-xl border border-violet-500/20">
                            <div className="text-[10px] text-violet-400 font-bold uppercase">Omzet Bersih</div>
                            <div className="text-lg font-bold text-violet-400 mt-1">Rp {totalNet.toLocaleString('id-ID')}</div>
                        </div>
                    </div>

                    {/* Tabel Harian */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider">
                            Tren Penjualan Harian
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">Tanggal</th>
                                    <th className="p-3 text-right">Omzet Kotor</th>
                                    <th className="p-3 text-right">Diskon</th>
                                    <th className="p-3 text-right">Penjualan Bersih</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                                {data.dailySummary.map((d: any) => (
                                    <tr key={d.date} className="hover:bg-white/5">
                                        <td className="p-3 text-gray-400 font-sans">{d.date}</td>
                                        <td className="p-3 text-right text-gray-300">Rp {d.gross.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right text-orange-400">Rp {d.discount.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right font-bold text-violet-400">Rp {d.net.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                                {data.dailySummary.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="p-8 text-center text-gray-500 font-sans">Belum ada transaksi penjualan di bulan ini.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'shift' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider">
                        Rekapitulasi Kinerja Shift Kasir
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">Kasir</th>
                                    <th className="p-3">Waktu Buka - Tutup</th>
                                    <th className="p-3 text-center">Trx</th>
                                    <th className="p-3 text-right">Modal Awal</th>
                                    <th className="p-3 text-right">Total Penjualan</th>
                                    <th className="p-3 text-right">Fisik Akhir</th>
                                    <th className="p-3 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {data.shiftHistory.map((s: any) => {
                                    const expected = s.expectedCash || (s.startCash + s.totalSales + s.cashIn - s.cashOut);
                                    const selisih = s.endCash !== null ? s.endCash - expected : 0;
                                    
                                    return (
                                        <tr key={s.id} className="hover:bg-white/5">
                                            <td className="p-3 font-bold text-gray-300">{s.cashierName}</td>
                                            <td className="p-3 text-gray-400">
                                                <div>{new Date(s.startTime).toLocaleString('id-ID')}</div>
                                                <div className="text-[10px] text-gray-500">{s.endTime ? new Date(s.endTime).toLocaleString('id-ID') : 'Sedang Berjalan'}</div>
                                            </td>
                                            <td className="p-3 text-center text-gray-500 font-mono">{s.transactions}</td>
                                            <td className="p-3 text-right font-mono text-gray-400">Rp {s.startCash.toLocaleString('id-ID')}</td>
                                            <td className="p-3 text-right font-mono font-bold text-white">Rp {s.totalSales.toLocaleString('id-ID')}</td>
                                            <td className="p-3 text-right font-mono">
                                                {s.endCash !== null ? (
                                                    <div>
                                                        <span className="text-gray-300">Rp {s.endCash.toLocaleString('id-ID')}</span>
                                                        {selisih !== 0 && (
                                                            <div className={`text-[10px] font-bold ${selisih > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                                {selisih > 0 ? '+' : ''}{selisih.toLocaleString('id-ID')}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-orange-400 font-sans text-[10px]">OPEN</span>
                                                )}
                                            </td>
                                            <td className="p-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${s.status === 'OPEN' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' : 'bg-gray-500/20 text-gray-400'}`}>
                                                    {s.status}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {data.shiftHistory.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-gray-500">Tidak ada riwayat shift di periode ini.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'barang' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 flex justify-between items-center">
                        <span className="font-bold text-xs text-gray-400 uppercase tracking-wider">Peringkat Penjualan Per SKU Produk / Paket</span>
                        <span className="text-[10px] text-gray-500">Menampilkan {filteredItems.length} item</span>
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3 w-12 text-center">No</th>
                                <th className="p-3">Nama Produk</th>
                                <th className="p-3">Kategori</th>
                                <th className="p-3 text-center">Qty Terjual</th>
                                <th className="p-3 text-right">Total Kontribusi Omzet</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {filteredItems.map((item: any, idx: number) => (
                                <tr key={item.name} className="hover:bg-white/5">
                                    <td className="p-3 text-center text-gray-600 font-sans">{idx + 1}</td>
                                    <td className="p-3 font-bold text-white font-sans">{item.name}</td>
                                    <td className="p-3 text-gray-400 font-sans">
                                        <span className="bg-white/5 px-2 py-0.5 rounded text-[10px] text-violet-300 border border-white/5">{item.category}</span>
                                    </td>
                                    <td className="p-3 text-center text-violet-400 font-bold">{item.qty}</td>
                                    <td className="p-3 text-right font-bold text-green-400">Rp {item.revenue.toLocaleString('id-ID')}</td>
                                </tr>
                            ))}
                            {filteredItems.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada produk yang cocok dengan pencarian.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : subTab === 'piutang' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-red-500/10 border-b border-red-500/20 flex justify-between items-center">
                        <span className="font-bold text-xs text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                            <AlertTriangle size={14} /> Daftar Tagihan Tamu Belum Lunas (Piutang Aktif)
                        </span>
                        <span className="text-xs font-mono font-bold text-red-400">
                            Total Hutang: Rp {data.piutangList.reduce((sum: number, s: any) => sum + (s.totalAmount - (s.totalPaid || 0)), 0).toLocaleString('id-ID')}
                        </span>
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Pelanggan & Kamar</th>
                                <th className="p-3">Sesi Berakhir</th>
                                <th className="p-3 text-right">Total Tagihan</th>
                                <th className="p-3 text-right">Terbayar</th>
                                <th className="p-3 text-right">Sisa Piutang</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {data.piutangList.map((s: any) => {
                                const sisa = s.totalAmount - (s.totalPaid || 0);
                                return (
                                    <tr key={s.id} className="hover:bg-white/5">
                                        <td className="p-3 font-sans">
                                            <div className="font-bold text-white">{s.guestName || 'Guest'}</div>
                                            <div className="text-[10px] text-gray-400">Kamar: {s.room?.name || '-'}</div>
                                        </td>
                                        <td className="p-3 text-gray-400 font-sans">{s.endTime ? new Date(s.endTime).toLocaleString('id-ID') : '-'}</td>
                                        <td className="p-3 text-right text-gray-300">Rp {s.totalAmount.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right text-green-400">Rp {(s.totalPaid || 0).toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-right font-bold text-red-400 text-sm">Rp {sisa.toLocaleString('id-ID')}</td>
                                    </tr>
                                );
                            })}
                            {data.piutangList.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-12 text-center text-gray-500 font-sans">
                                        🎉 Luar biasa! Tidak ada tagihan piutang yang menunggak per tanggal ini.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : subTab === 'pembayaran' ? (
                <div className="space-y-6">
                    {/* Rekap Metode */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 no-print">
                        {methodDist.map((m: any) => (
                            <div key={m.method} className="bg-black/20 p-3 rounded-xl border border-white/5 flex items-center justify-between">
                                <div>
                                    <div className="text-[9px] text-gray-500 font-bold uppercase">{m.method}</div>
                                    <div className="text-sm font-bold text-white font-mono mt-0.5">Rp {m.amount.toLocaleString('id-ID')}</div>
                                </div>
                                <div className="text-violet-400/30">
                                    <CreditCard size={20} />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Tabel Rincian */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider">
                            Rincian Histori Aliran Pembayaran Masuk
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">Waktu</th>
                                    <th className="p-3">Metode</th>
                                    <th className="p-3">Ref / Catatan</th>
                                    <th className="p-3">Asal Tagihan</th>
                                    <th className="p-3 text-right">Nominal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                                {filteredPayments.map((p: any) => (
                                    <tr key={p.id} className="hover:bg-white/5">
                                        <td className="p-3 text-gray-400 font-sans">{new Date(p.createdAt).toLocaleString('id-ID')}</td>
                                        <td className="p-3 font-sans">
                                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${p.method === 'CASH' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                                                {p.method || 'CASH'}
                                            </span>
                                        </td>
                                        <td className="p-3 text-gray-400">{p.reference || '-'}</td>
                                        <td className="p-3 text-gray-400 font-sans">
                                            {p.session ? `Sesi Kamar: ${p.session.guestName || 'Guest'} (${p.session.room?.name})` : (p.order ? `Order #${p.order.id}` : '-')}
                                        </td>
                                        <td className="p-3 text-right font-bold text-green-400 text-sm">Rp {p.amount.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                                {filteredPayments.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada catatan pembayaran yang cocok.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'rincian' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 flex justify-between items-center">
                        <span className="font-bold text-xs text-gray-400 uppercase tracking-wider">Laporan Penjualan Rincian per Nota</span>
                        <span className="text-[10px] text-gray-500">Menampilkan {filteredLedger.length} nota</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase tracking-wider font-mono text-[10px]">
                                <tr>
                                    <th className="p-3">Nomor Nota</th>
                                    <th className="p-3">Tanggal</th>
                                    <th className="p-3">Nama Pelanggan</th>
                                    <th className="p-3">Nomor/Nama Barang</th>
                                    <th className="p-3 text-center">Qty</th>
                                    <th className="p-3">Satuan</th>
                                    <th className="p-3 text-right">Harga</th>
                                    <th className="p-3 text-right">Discount</th>
                                    <th className="p-3 text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                                {filteredLedger.map((inv: any) => (
                                    <React.Fragment key={inv.invoiceId}>
                                        {inv.lineItems.map((item: any, idx: number) => (
                                            <tr key={`${inv.invoiceId}-${idx}`} className="hover:bg-white/5">
                                                {idx === 0 ? (
                                                    <>
                                                        <td className="p-3 font-bold text-violet-400" rowSpan={inv.lineItems.length}>#{inv.invoiceId}</td>
                                                        <td className="p-3 text-gray-400 font-sans" rowSpan={inv.lineItems.length}>{new Date(inv.date).toLocaleString('id-ID')}</td>
                                                        <td className="p-3 font-bold text-white font-sans" rowSpan={inv.lineItems.length}>
                                                            <div>{inv.customerName}</div>
                                                            <div className="text-[10px] text-gray-500 font-normal">{inv.type}</div>
                                                        </td>
                                                    </>
                                                ) : null}
                                                <td className="p-3 text-gray-300 font-sans">{item.name}</td>
                                                <td className="p-3 text-center text-gray-400">{item.qty}</td>
                                                <td className="p-3 text-gray-500 text-[10px]">{item.unit}</td>
                                                <td className="p-3 text-right text-gray-400">Rp {item.price.toLocaleString('id-ID')}</td>
                                                <td className="p-3 text-right text-orange-400">Rp {(item.discount || 0).toLocaleString('id-ID')}</td>
                                                <td className="p-3 text-right font-bold text-green-400">Rp {item.total.toLocaleString('id-ID')}</td>
                                            </tr>
                                        ))}
                                        {/* Row Summary Footer per Nota */}
                                        <tr className="bg-[#121216]/80 text-[11px] border-t border-white/5">
                                            <td colSpan={9} className="p-3">
                                                <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 font-sans">
                                                    <div><span className="text-gray-500">Subtotal:</span> <span className="font-mono font-bold text-gray-300">Rp {inv.subtotal.toLocaleString('id-ID')}</span></div>
                                                    {inv.discountNota > 0 && <div><span className="text-orange-400/80">Discount Nota:</span> <span className="font-mono font-bold text-orange-400">Rp {inv.discountNota.toLocaleString('id-ID')}</span></div>}
                                                    <div><span className="text-gray-500">Total Nota:</span> <span className="font-mono font-bold text-white">Rp {inv.totalNota.toLocaleString('id-ID')}</span></div>
                                                    <div><span className="text-violet-400/80">Pembayaran:</span> <span className="font-mono font-bold text-violet-400">{inv.paymentSummaryString}</span></div>
                                                    {inv.sisaNota > 0 ? (
                                                        <div><span className="text-red-400">Sisa Nota:</span> <span className="font-mono font-bold text-red-500">Rp {inv.sisaNota.toLocaleString('id-ID')}</span></div>
                                                    ) : (
                                                        <div><span className="text-emerald-500 font-bold">LUNAS</span></div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    </React.Fragment>
                                ))}
                                {filteredLedger.length === 0 && (
                                    <tr>
                                        <td colSpan={9} className="p-8 text-center text-gray-500 font-sans">Tidak ada nota yang cocok pada rentang tanggal ini.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* Daftar Nota Sisi Kiri */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-4 space-y-3 max-h-[650px] overflow-y-auto no-print">
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Pilih Nota Tagihan</div>
                        {filteredLedger.map((inv: any) => (
                            <button
                                key={inv.invoiceId}
                                onClick={() => setSelectedInvoice(inv)}
                                className={`w-full text-left p-3 rounded-xl border transition-all flex flex-col gap-1 ${
                                    selectedInvoice?.invoiceId === inv.invoiceId
                                        ? 'bg-violet-600/20 border-violet-500 text-white'
                                        : 'bg-black/20 border-white/5 hover:border-white/10 text-gray-400 hover:text-white'
                                }`}
                            >
                                <div className="flex justify-between items-center w-full font-mono text-xs font-bold">
                                    <span className="text-violet-400">#{inv.invoiceId}</span>
                                    <span className="text-[10px] text-gray-500">{new Date(inv.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <div className="font-sans font-bold text-sm text-gray-200 truncate">{inv.customerName}</div>
                                <div className="flex justify-between items-center w-full text-[10px]">
                                    <span className="bg-white/5 px-1.5 py-0.5 rounded text-gray-400">{inv.type}</span>
                                    <span className={`font-mono font-bold ${inv.sisaNota > 0 ? 'text-red-400' : 'text-green-400'}`}>
                                        Rp {inv.totalNota.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            </button>
                        ))}
                        {filteredLedger.length === 0 && (
                            <div className="py-12 text-center text-xs text-gray-500">Tidak ada nota ditemukan.</div>
                        )}
                    </div>

                    {/* Pratinjau Struk Fisik Sisi Kanan */}
                    <div className="lg:col-span-2 flex justify-center">
                        {selectedInvoice ? (
                            <div className="w-full max-w-sm bg-[#111115] p-6 rounded-2xl border border-white/10 shadow-2xl font-mono text-xs text-gray-300 relative print:shadow-none print:border-none print:max-w-none print:p-0">
                                {/* Header Struk Mockup */}
                                <div className="text-center pb-4 border-b border-dashed border-white/20 space-y-1">
                                    <div className="font-bold text-base text-white tracking-widest">KARAOKE POS</div>
                                    <div className="text-[10px] text-gray-500">REKAPITULASI BILL TAGIHAN</div>
                                    <div className="text-[10px] text-violet-400 pt-1">No. #{selectedInvoice.invoiceId}</div>
                                </div>

                                {/* Info Metadata Tamu */}
                                <div className="py-3 border-b border-dashed border-white/20 text-[11px] space-y-1 font-sans">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Waktu:</span>
                                        <span className="font-mono text-gray-300">{new Date(selectedInvoice.date).toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Pelanggan:</span>
                                        <span className="font-bold text-white">{selectedInvoice.customerName}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Tipe / Kamar:</span>
                                        <span className="text-gray-300">{selectedInvoice.type}</span>
                                    </div>
                                    {selectedInvoice.pemanduList?.length > 0 && (
                                        <div className="flex justify-between pt-0.5">
                                            <span className="text-gray-500">Pemandu (PL):</span>
                                            <span className="text-rose-400 font-medium">
                                                {selectedInvoice.pemanduList.map((pl: any) => pl.alias).join(', ')}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Line Items */}
                                <div className="py-3 border-b border-dashed border-white/20 space-y-2">
                                    <div className="text-[10px] font-bold text-gray-500 uppercase font-sans">Item Pesanan</div>
                                    {selectedInvoice.lineItems.map((item: any, idx: number) => (
                                        <div key={idx} className="flex justify-between items-start text-[11px]">
                                            <div className="pr-2 font-sans">
                                                <div className="text-gray-200">{item.name}</div>
                                                <div className="text-[10px] text-gray-500 font-mono">{item.qty} {item.unit} x Rp {item.price.toLocaleString('id-ID')}</div>
                                            </div>
                                            <div className="font-bold text-white shrink-0 pt-0.5">
                                                Rp {item.total.toLocaleString('id-ID')}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Ringkasan Finansial Bawah */}
                                <div className="py-3 border-b border-dashed border-white/20 space-y-1 text-[11px]">
                                    <div className="flex justify-between text-gray-400">
                                        <span>Subtotal</span>
                                        <span>Rp {selectedInvoice.subtotal.toLocaleString('id-ID')}</span>
                                    </div>
                                    {selectedInvoice.discountNota > 0 && (
                                        <div className="flex justify-between text-orange-400">
                                            <span>Diskon Nota</span>
                                            <span>-Rp {selectedInvoice.discountNota.toLocaleString('id-ID')}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-base font-bold text-white pt-1">
                                        <span>Total Akhir</span>
                                        <span className="text-violet-400">Rp {selectedInvoice.totalNota.toLocaleString('id-ID')}</span>
                                    </div>
                                </div>

                                {/* Pembayaran & Status */}
                                <div className="pt-3 space-y-1 text-center font-sans">
                                    <div className="text-[10px] text-gray-500 uppercase">Metode Pembayaran</div>
                                    <div className="font-mono font-bold text-xs text-green-400">{selectedInvoice.paymentSummaryString}</div>
                                    {selectedInvoice.sisaNota > 0 ? (
                                        <div className="mt-2 inline-block bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide">
                                            STATUS: PIUTANG (Sisa Rp {selectedInvoice.sisaNota.toLocaleString('id-ID')})
                                        </div>
                                    ) : (
                                        <div className="mt-2 inline-block bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide">
                                            STATUS: LUNAS BERSIH
                                        </div>
                                    )}
                                </div>

                                {/* Action Print Khusus Struk */}
                                <div className="mt-6 text-center no-print">
                                    <button
                                        onClick={() => window.print()}
                                        className="w-full bg-white/10 hover:bg-white/20 border border-white/10 text-white py-2 rounded-xl text-xs font-sans font-bold flex items-center justify-center gap-1.5 transition-all"
                                    >
                                        <Printer size={14} /> Cetak Struk Ulang
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="py-20 text-center text-gray-500 text-xs">Pilih salah satu nota di samping untuk melihat struk tagihan.</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
