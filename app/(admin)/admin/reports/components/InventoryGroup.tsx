"use client";

import { useState, useEffect } from "react";
import { getInventoryValuationAndAnalytics } from "@/app/actions/reports";
import { Layers, DollarSign, AlertCircle, TrendingUp, Printer, Search, Download } from "lucide-react";

interface Props {
    branchId: number | null;
}

export default function InventoryGroup({ branchId }: Props) {
    const [subTab, setSubTab] = useState<'kartu' | 'valuasi' | 'kurang' | 'laris'>('kartu');
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // State 1: Range Tanggal (untuk tab Kartu Stok & Valuasi)
    const [rangeStart, setRangeStart] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [rangeEnd, setRangeEnd] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // State 2: Bulan Tahun (untuk tab Paling Laris)
    const [monthYear, setMonthYear] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    // State 3: Pilihan Nama Barang (bisa diketik/pilih dari datalist)
    const [selectedProduct, setSelectedProduct] = useState("");

    // Hitung tanggal dinamis kueri
    let effectiveStart = rangeStart;
    let effectiveEnd = rangeEnd;

    if (subTab === 'laris') {
        effectiveStart = `${monthYear}-01`;
        effectiveEnd = new Date(Number(monthYear.split('-')[0]), Number(monthYear.split('-')[1]), 0).toISOString().split('T')[0];
    }

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const res = await getInventoryValuationAndAnalytics(effectiveStart, effectiveEnd, branchId || undefined);
                setData(res);
            } catch (err) {
                console.error("Failed to load inventory analytics", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [effectiveStart, effectiveEnd, branchId, subTab]);

    const handlePrint = () => {
        window.print();
    };

    // Filter pergerakan stok (gabungan pencarian umum & pilihan nama barang)
    const filteredMovements = data?.stockMovements?.filter((m: any) => {
        const matchSearch = searchTerm ? (m.product?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || m.type.toLowerCase().includes(searchTerm.toLowerCase())) : true;
        const matchProduct = selectedProduct ? m.product?.name?.toLowerCase().includes(selectedProduct.toLowerCase()) : true;
        return matchSearch && matchProduct;
    }) || [];

    const filteredValuation = data?.valuation?.list?.filter((p: any) => 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        p.category.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleExportExcel = () => {
        if (!data) return;
        let csvContent = "\uFEFF"; // BOM UTF-8

        if (subTab === 'kartu') {
            csvContent += `Kartu Stok Gudang (${rangeStart} s/d ${rangeEnd})\n`;
            if (selectedProduct) csvContent += `Filter Produk: ${selectedProduct}\n`;
            csvContent += "\nWaktu,Nama Produk,Tipe Aksi,Perubahan Qty,Gudang\n";
            filteredMovements.forEach((m: any) => {
                csvContent += `"${new Date(m.createdAt).toLocaleString('id-ID')}","${(m.product?.name || '').replace(/"/g, '""')}","${m.type}","${m.type === 'IN' ? '+' : '-'}${m.quantity} ${m.product?.unit || ''}","${(m.warehouse?.name || 'Gudang Utama').replace(/"/g, '""')}"\n`;
            });
        } else if (subTab === 'valuasi') {
            csvContent += `Valuasi Persediaan Aset Gudang (${rangeStart} s/d ${rangeEnd})\n\n`;
            csvContent += "SKU Produk,Kategori,Modal Pokok (IDR),Total Stok Fisik,Subtotal Nilai Aset (IDR)\n";
            filteredValuation.forEach((p: any) => {
                csvContent += `"${p.name?.replace(/"/g, '""')}","${(p.category || '').replace(/"/g, '""')}","${p.cost}","${p.totalStock} ${p.unit || ''}","${p.totalValue}"\n`;
            });
        } else if (subTab === 'kurang') {
            csvContent += "Daftar Peringatan Barang Kritis (Stok Minimum)\n\n";
            csvContent += "Nama Produk,Kategori,Stok Saat Ini,Status\n";
            data.lowStockList.forEach((p: any) => {
                csvContent += `"${p.name?.replace(/"/g, '""')}","${(p.category || '').replace(/"/g, '""')}","${p.totalStock} ${p.unit || ''}","SEGERA REORDER"\n`;
            });
        } else if (subTab === 'laris') {
            csvContent += `Peringkat Barang Paling Laris (${monthYear})\n\n`;
            csvContent += "Peringkat,SKU Produk,Kategori,Harga Satuan (IDR),Qty Terjual,Total Omzet (IDR)\n";
            data.topSellers.forEach((p: any, idx: number) => {
                csvContent += `"${idx + 1}","${p.name?.replace(/"/g, '""')}","${(p.category || '').replace(/"/g, '""')}","${p.price}","${p.qtySold}","${p.totalValue}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Barang_${subTab}_${effectiveStart}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 printable-container">
            {/* Control & Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 no-print">
                <div className="flex flex-wrap gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
                    <button
                        onClick={() => setSubTab('kartu')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'kartu' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <Layers size={14} /> Kartu Stok
                    </button>
                    <button
                        onClick={() => setSubTab('valuasi')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'valuasi' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <DollarSign size={14} /> Valuasi Aset {data?.valuation ? `(${data.valuation.totalSKU})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('kurang')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'kurang' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <AlertCircle size={14} /> Stok Menipis {data?.lowStockList ? `(${data.lowStockList.length})` : ''}
                    </button>
                    <button
                        onClick={() => setSubTab('laris')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${subTab === 'laris' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        <TrendingUp size={14} /> Paling Laris
                    </button>
                </div>

                {/* Filter Controls Tailored to Sub-Tab */}
                <div className="flex flex-wrap items-center gap-2">
                    {subTab === 'laris' ? (
                        <div className="flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-xl border border-white/10">
                            <span className="text-[10px] text-gray-400 font-bold">Bulan Tahun:</span>
                            <input
                                type="month"
                                value={monthYear}
                                onChange={(e) => setMonthYear(e.target.value || monthYear)}
                                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none cursor-pointer"
                            />
                        </div>
                    ) : (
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

                    {/* Fitur Datalist Input Pilihan Produk untuk Kartu Stok */}
                    {subTab === 'kartu' && (
                        <div className="relative">
                            <input
                                list="products-datalist"
                                placeholder="Ketik/Pilih Barang..."
                                value={selectedProduct}
                                onChange={(e) => setSelectedProduct(e.target.value)}
                                className="px-2.5 py-1 border border-violet-500/30 rounded-lg bg-violet-500/5 text-white text-xs focus:outline-none focus:border-violet-500 w-36 sm:w-44 font-bold placeholder-violet-300/40"
                                title="Ketik nama produk atau pilih dari opsi"
                            />
                            {data?.productsList && (
                                <datalist id="products-datalist">
                                    {data.productsList.map((p: any) => (
                                        <option key={p.id} value={p.name}>{p.category}</option>
                                    ))}
                                </datalist>
                            )}
                        </div>
                    )}

                    {/* Kotak Pencarian Lokal */}
                    {['valuasi'].includes(subTab) && (
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Cari SKU..."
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
                <h2 className="text-xl font-bold uppercase">Laporan Barang & Inventaris</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                    {subTab === 'laris' ? `Periode Bulan: ${monthYear}` : `Rentang Waktu: ${rangeStart} s/d ${rangeEnd}`}
                    {subTab === 'kartu' && selectedProduct && ` | Filter SKU: ${selectedProduct}`}
                </p>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Kategori: {subTab.toUpperCase()}</p>
            </div>

            {loading ? (
                <div className="py-20 text-center">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-400 font-medium">Memuat audit dan valuasi inventaris gudang...</p>
                </div>
            ) : !data ? (
                <div className="py-20 text-center text-gray-500">Gagal memuat analitik barang.</div>
            ) : subTab === 'kartu' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider flex justify-between items-center">
                        <span>Kartu Stok (Riwayat Transaksi Keluar/Masuk Barang Fisik)</span>
                        <span className="text-[10px] font-normal text-gray-500">Menampilkan {filteredMovements.length} rekam jejak</span>
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Waktu</th>
                                <th className="p-3">Nama Produk</th>
                                <th className="p-3 text-center">Tipe Aksi</th>
                                <th className="p-3 text-center">Perubahan Qty</th>
                                <th className="p-3">Lokasi Gudang</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {filteredMovements.map((m: any) => (
                                <tr key={m.id} className="hover:bg-white/5">
                                    <td className="p-3 text-gray-400 font-sans">{new Date(m.createdAt).toLocaleString('id-ID')}</td>
                                    <td className="p-3 font-bold text-white font-sans">{m.product?.name || '-'}</td>
                                    <td className="p-3 text-center font-sans">
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                            m.type === 'IN' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 
                                            m.type === 'OUT' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' : 
                                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                        }`}>
                                            {m.type}
                                        </span>
                                    </td>
                                    <td className={`p-3 text-center font-bold ${m.type === 'IN' ? 'text-green-400' : 'text-orange-400'}`}>
                                        {m.type === 'IN' ? '+' : '-'}{m.quantity} {m.product?.unit}
                                    </td>
                                    <td className="p-3 text-gray-400 font-sans">{m.warehouse?.name || 'Gudang Utama'}</td>
                                </tr>
                            ))}
                            {filteredMovements.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada pergerakan stok yang ditemukan pada filter ini.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : subTab === 'valuasi' ? (
                <div className="space-y-6">
                    {/* Rekap Total Nilai */}
                    <div className="bg-gradient-to-br from-violet-600/20 to-transparent p-4 rounded-xl border border-violet-500/20 flex justify-between items-center no-print">
                        <div>
                            <div className="text-[10px] text-violet-400 font-bold uppercase">Total Estimasi Nilai Aset Gudang (Modal Dasar × Stok Fisik)</div>
                            <div className="text-2xl font-bold text-white mt-1 font-mono">Rp {data.valuation.totalValue.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="text-violet-400/20 hidden md:block">
                            <DollarSign size={48} />
                        </div>
                    </div>

                    {/* Tabel Daftar Valuasi */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider flex justify-between items-center">
                            <span>Valuasi Persediaan Ringkas Per SKU</span>
                            <span className="text-[10px] text-gray-500 font-normal">Menampilkan {filteredValuation.length} item</span>
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#111116] text-gray-500 uppercase">
                                <tr>
                                    <th className="p-3">SKU Produk</th>
                                    <th className="p-3">Kategori</th>
                                    <th className="p-3 text-right">Modal Pokok (Cost)</th>
                                    <th className="p-3 text-center">Total Stok Fisik</th>
                                    <th className="p-3 text-right">Subtotal Nilai Aset</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-mono">
                                {filteredValuation.map((p: any) => (
                                    <tr key={p.id} className="hover:bg-white/5">
                                        <td className="p-3 font-bold text-white font-sans">{p.name}</td>
                                        <td className="p-3 font-sans">
                                            <span className="bg-white/5 px-2 py-0.5 rounded text-[10px] text-gray-400">{p.category}</span>
                                        </td>
                                        <td className="p-3 text-right text-gray-400">Rp {p.cost.toLocaleString('id-ID')}</td>
                                        <td className="p-3 text-center font-bold text-violet-400">
                                            {p.totalStock} <span className="text-[10px] font-normal text-gray-500">{p.unit}</span>
                                        </td>
                                        <td className="p-3 text-right font-bold text-green-400">Rp {p.totalValue.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                                {filteredValuation.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-gray-500 font-sans">Tidak ada produk yang sesuai.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : subTab === 'kurang' ? (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-orange-500/10 border-b border-orange-500/20 font-bold text-xs text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                        <AlertCircle size={14} /> Peringatan Barang Kritis (Stok Di Bawah Ambang Minimum)
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3">Nama Produk</th>
                                <th className="p-3">Kategori</th>
                                <th className="p-3 text-center">Stok Saat Ini</th>
                                <th className="p-3 text-center">Status Peringatan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {data.lowStockList.map((p: any) => (
                                <tr key={p.id} className="hover:bg-white/5">
                                    <td className="p-3 font-bold text-white font-sans">{p.name}</td>
                                    <td className="p-3 text-gray-400 font-sans">{p.category}</td>
                                    <td className="p-3 text-center font-bold text-red-400 text-sm">
                                        {p.totalStock} <span className="text-[10px] font-normal text-gray-500">{p.unit}</span>
                                    </td>
                                    <td className="p-3 text-center font-sans">
                                        <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-bold animate-pulse">
                                            SEGERA REORDER
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {data.lowStockList.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="p-12 text-center text-gray-500 font-sans">
                                        ✅ Persediaan aman! Seluruh stok barang berada di atas batas minimum.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="p-4 bg-black/20 border-b border-white/10 font-bold text-xs text-gray-400 uppercase tracking-wider">
                        Peringkat Aset Barang Laris Berdasarkan Transaksi Rill
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#111116] text-gray-500 uppercase">
                            <tr>
                                <th className="p-3 w-12 text-center">Peringkat</th>
                                <th className="p-3">SKU Produk</th>
                                <th className="p-3">Kategori</th>
                                <th className="p-3 text-right">Harga Satuan</th>
                                <th className="p-3 text-center">Qty Terjual</th>
                                <th className="p-3 text-right">Total Omzet Terjual</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono">
                            {data.topSellers.map((p: any, idx: number) => (
                                <tr key={p.id} className="hover:bg-white/5">
                                    <td className="p-3 text-center font-sans font-bold text-violet-400">#{idx + 1}</td>
                                    <td className="p-3 font-bold text-white font-sans">{p.name}</td>
                                    <td className="p-3 text-gray-400 font-sans">{p.category}</td>
                                    <td className="p-3 text-right text-gray-400">Rp {p.price.toLocaleString('id-ID')}</td>
                                    <td className="p-3 text-center font-bold text-violet-400">{p.qtySold || 0}</td>
                                    <td className="p-3 text-right font-bold text-green-400">Rp {(p.totalValue || 0).toLocaleString('id-ID')}</td>
                                </tr>
                            ))}
                            {data.topSellers.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-gray-500 font-sans">Belum ada item yang terjual pada bulan ini.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
