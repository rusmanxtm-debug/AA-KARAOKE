"use client";

import { useState, useTransition } from "react";
import { Search, ArrowLeft, ArrowUpRight, ArrowDownLeft, FileText, ShoppingCart, Warehouse, RotateCcw } from "lucide-react";
import { getStockMovements, getOrderBasedStockHistory } from "@/app/actions/history";
import Link from "next/link";

export default function HistoryClient({ initialHistory, initialOrderHistory, products }: { initialHistory: any[], initialOrderHistory: any[], products: any[] }) {
    const [history, setHistory] = useState(initialHistory);
    const [orderHistory, setOrderHistory] = useState(initialOrderHistory);
    const [isPending, startTransition] = useTransition();

    // Tab: "warehouse" for StockMovement, "sales" for order-based
    const [activeTab, setActiveTab] = useState<"sales" | "warehouse">(initialHistory.length > 0 ? "warehouse" : "sales");

    // Filters
    const [searchQuery, setSearchQuery] = useState("");
    const [filterType, setFilterType] = useState("all");
    const [filterProduct, setFilterProduct] = useState("all");
    const [dateRange, setDateRange] = useState({ start: "", end: "" });

    const handleFilter = () => {
        startTransition(async () => {
            const filters: any = {};
            if (dateRange.start) filters.startDate = new Date(dateRange.start);
            if (dateRange.end) filters.endDate = new Date(dateRange.end);
            if (filterProduct !== "all") filters.productId = Number(filterProduct);

            if (activeTab === "warehouse") {
                if (filterType !== "all") filters.type = filterType;
                const filteredData = await getStockMovements(filters);
                setHistory(JSON.parse(JSON.stringify(filteredData)));
            } else {
                const filteredData = await getOrderBasedStockHistory(filters);
                setOrderHistory(JSON.parse(JSON.stringify(filteredData)));
            }
        });
    };

    const handleReset = () => {
        setSearchQuery("");
        setFilterType("all");
        setFilterProduct("all");
        setDateRange({ start: "", end: "" });
        startTransition(async () => {
            if (activeTab === "warehouse") {
                const data = await getStockMovements();
                setHistory(JSON.parse(JSON.stringify(data)));
            } else {
                const data = await getOrderBasedStockHistory();
                setOrderHistory(JSON.parse(JSON.stringify(data)));
            }
        });
    };

    const getTypeColor = (type: string) => {
        switch (type) {
            case 'PO_RECEIPT': return 'text-green-400 bg-green-500/10 border-green-500/20';
            case 'ADJUSTMENT': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
            case 'SALE': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
            case 'RETURN': return 'text-orange-400 bg-orange-500/10 border-orange-500/20';
            case 'RESTORE': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
            case 'DAMAGE': return 'text-red-400 bg-red-500/10 border-red-500/20';
            case 'CANCELLED': return 'text-red-400 bg-red-500/10 border-red-500/20';
            default: return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
        }
    };

    const getTypeLabel = (type: string) => {
        switch (type) {
            case 'PO_RECEIPT': return 'Penerimaan (PO)';
            case 'ADJUSTMENT': return 'Stok Opname';
            case 'SALE': return 'Penjualan';
            case 'RETURN': return 'Retur';
            case 'RESTORE': return 'Pengembalian Stok';
            case 'DAMAGE': return 'Kerusakan';
            case 'CANCELLED': return 'Dibatalkan';
            default: return type;
        }
    };

    // Determine active data
    const activeData = activeTab === "warehouse" ? history : orderHistory;

    // Client-side search
    const filteredData = activeData.filter(item => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return item.product?.name?.toLowerCase().includes(q) ||
            item.notes?.toLowerCase().includes(q) ||
            item.referenceId?.toLowerCase().includes(q);
    });

    // Summary stats
    const totalIn = filteredData.filter(d => d.quantity > 0).reduce((s, d) => s + d.quantity, 0);
    const totalOut = filteredData.filter(d => d.quantity < 0).reduce((s, d) => s + d.quantity, 0);

    return (
        <div className="max-w-7xl mx-auto p-8">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <Link href="/admin/inventory" className="flex items-center gap-2 text-gray-400 hover:text-white mb-2 transition-colors">
                        <ArrowLeft size={16} /> Kembali ke Inventory
                    </Link>
                    <h2 className="text-3xl font-bold text-white">Riwayat Stok</h2>
                    <p className="text-gray-400">Audit trail seluruh pergerakan inventori</p>
                </div>
            </header>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400"><FileText size={18} /></div>
                        <span className="text-gray-400 text-sm">Total Transaksi</span>
                    </div>
                    <div className="text-2xl font-bold text-white">{filteredData.length}</div>
                </div>
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="p-2 bg-green-500/10 rounded-lg text-green-400"><ArrowUpRight size={18} /></div>
                        <span className="text-gray-400 text-sm">Total Masuk</span>
                    </div>
                    <div className="text-2xl font-bold text-green-400">+{totalIn}</div>
                </div>
                <div className="bg-[#1a1a20] p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="p-2 bg-red-500/10 rounded-lg text-red-400"><ArrowDownLeft size={18} /></div>
                        <span className="text-gray-400 text-sm">Total Keluar</span>
                    </div>
                    <div className="text-2xl font-bold text-red-400">{totalOut}</div>
                </div>
            </div>

            {/* Tab Switcher */}
            <div className="flex gap-2 mb-4">
                <button
                    onClick={() => setActiveTab("sales")}
                    className={`px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all ${activeTab === "sales"
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                        : "bg-[#1a1a20] text-gray-400 hover:text-white border border-white/10"}`}
                >
                    <ShoppingCart size={16} /> Riwayat Penjualan ({orderHistory.length})
                </button>
                <button
                    onClick={() => setActiveTab("warehouse")}
                    className={`px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all ${activeTab === "warehouse"
                        ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20"
                        : "bg-[#1a1a20] text-gray-400 hover:text-white border border-white/10"}`}
                >
                    <Warehouse size={16} /> Pergerakan Gudang ({history.length})
                </button>
            </div>

            {/* Filter Bar */}
            <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 space-y-4">
                <div className="flex flex-wrap gap-4">
                    <div className="flex-1 min-w-[200px] relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input
                            type="text"
                            placeholder="Cari produk, referensi..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <select
                        value={filterProduct}
                        onChange={(e) => setFilterProduct(e.target.value)}
                        className="px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:outline-none focus:border-violet-500"
                    >
                        <option value="all">Semua Produk</option>
                        {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                    {activeTab === "warehouse" && (
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:outline-none focus:border-violet-500"
                        >
                            <option value="all">Semua Tipe</option>
                            <option value="PO_RECEIPT">Penerimaan (PO)</option>
                            <option value="ADJUSTMENT">Stok Opname</option>
                            <option value="SALE">Penjualan</option>
                            <option value="RESTORE">Pengembalian</option>
                            <option value="DAMAGE">Kerusakan</option>
                        </select>
                    )}
                </div>
                <div className="flex flex-wrap gap-4 items-end border-t border-white/5 pt-4">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Dari Tanggal</label>
                        <input
                            type="date"
                            value={dateRange.start}
                            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                            className="block px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-violet-500 [color-scheme:dark]"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Sampai Tanggal</label>
                        <input
                            type="date"
                            value={dateRange.end}
                            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                            className="block px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-violet-500 [color-scheme:dark]"
                        />
                    </div>
                    <button
                        onClick={handleFilter}
                        disabled={isPending}
                        className="px-6 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50"
                    >
                        {isPending ? "Memproses..." : "Terapkan Filter"}
                    </button>
                    <button
                        onClick={handleReset}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg font-bold transition-all flex items-center gap-2"
                    >
                        <RotateCcw size={14} /> Reset
                    </button>
                </div>
            </div>

            {/* History Table */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Tanggal & Waktu</th>
                            <th className="px-6 py-4">Produk</th>
                            <th className="px-6 py-4">Tipe</th>
                            <th className="px-6 py-4 text-right">Qty</th>
                            <th className="px-6 py-4">Referensi / Catatan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredData.map((item) => (
                            <tr key={item.id} className="hover:bg-white/5 transition-colors">
                                <td className="px-6 py-4 text-gray-300">
                                    <div className="font-mono text-white">{new Date(item.createdAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</div>
                                    <div className="text-xs text-gray-500">{new Date(item.createdAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="font-bold text-white">{item.product?.name || "Unknown"}</div>
                                    <div className="text-xs text-gray-500">ID: {item.productId}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full border uppercase tracking-wide ${getTypeColor(item.type)}`}>
                                        {getTypeLabel(item.type)}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className={`font-mono font-bold text-lg ${item.quantity > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                        {item.quantity > 0 ? '+' : ''}{item.quantity}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-400">
                                    {item.referenceId && (
                                        <div className="flex items-center gap-1 text-xs font-mono bg-white/5 rounded px-2 py-0.5 w-fit mb-1">
                                            <FileText size={10} /> {item.referenceId.slice(-8)}
                                        </div>
                                    )}
                                    <div className="text-sm">{item.notes || "-"}</div>
                                </td>
                            </tr>
                        ))}
                        {filteredData.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-12 text-center">
                                    <div className="text-gray-500 italic mb-2">
                                        {activeTab === "warehouse"
                                            ? "Belum ada data pergerakan gudang"
                                            : "Belum ada riwayat penjualan"}
                                    </div>
                                    {activeTab === "warehouse" && orderHistory.length > 0 && (
                                        <button
                                            onClick={() => setActiveTab("sales")}
                                            className="text-blue-400 hover:underline text-sm"
                                        >
                                            Lihat Riwayat Penjualan →
                                        </button>
                                    )}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
