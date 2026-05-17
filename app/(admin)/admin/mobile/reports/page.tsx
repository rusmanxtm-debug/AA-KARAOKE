"use client";

import { useState, useEffect, useTransition } from "react";
import { getProfitLossReport } from "@/app/actions/admin";
import { createExpense, getExpenses, deleteExpense } from "@/app/actions/expense";
import { getActiveShift, getShiftHistory } from "@/app/actions/shift";
import { TrendingUp, TrendingDown, DollarSign, PieChart, Plus, Trash2, Calendar, ChevronRight, Calculator, ArrowUpRight, ArrowDownRight, Store, Clock, ArrowRight, User, CreditCard } from "lucide-react";
import { useSearchParams } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { Suspense } from "react";

function MobileReportsContent() {
    const searchParams = useSearchParams();
    const [report, setReport] = useState<any>(null);
    const [expenses, setExpenses] = useState<any[]>([]);
    const [activeShift, setActiveShift] = useState<any>(null);
    const [shiftHistory, setShiftHistory] = useState<any[]>([]);
    const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
    const [view, setView] = useState<'PL' | 'EXPENSE' | 'CASHIER'>('PL');
    const [isPending, startTransition] = useTransition();

    const loadData = async () => {
        const data = await getProfitLossReport();
        const expData = await getExpenses();
        const shiftData = await getActiveShift();
        const historyData = await getShiftHistory();
        
        setReport(data);
        setExpenses(expData);
        setActiveShift(shiftData);
        setShiftHistory(historyData);
    };

    useEffect(() => {
        const v = searchParams.get("view");
        if (v === "expense") setView('EXPENSE');
        if (v === "cashier") setView('CASHIER');
        loadData();
    }, [searchParams]);

    const handleAddExpense = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = {
            category: formData.get("category") as string,
            amount: Number(formData.get("amount")),
            description: formData.get("description") as string,
            date: new Date(formData.get("date") as string),
        };

        startTransition(async () => {
            const result = await createExpense(data);
            if (result.success) {
                setIsAddExpenseOpen(false);
                await loadData();
            } else {
                alert("Gagal simpan biaya: " + result.error);
            }
        });
    };

    const handleDeleteExpense = async (id: string) => {
        if (!confirm("Hapus biaya ini?")) return;
        startTransition(async () => {
            await deleteExpense(id);
            await loadData();
        });
    }

    if (!report) return <div className="p-10 text-center animate-pulse text-gray-500">Menghitung Data...</div>;

    return (
        <div className="space-y-6">
            {/* View Toggle */}
            <div className="bg-[#111116] p-1.5 rounded-2xl flex gap-1 border border-white/5 sticky top-20 z-40 backdrop-blur-md">
                <button 
                    onClick={() => setView('PL')}
                    className={`flex-1 py-3 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-2 ${view === 'PL' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                >
                    <PieChart size={14} />
                    Laba Rugi
                </button>
                <button 
                    onClick={() => setView('EXPENSE')}
                    className={`flex-1 py-3 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-2 ${view === 'EXPENSE' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                >
                    <DollarSign size={14} />
                    Biaya
                </button>
                <button 
                    onClick={() => setView('CASHIER')}
                    className={`flex-1 py-3 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-2 ${view === 'CASHIER' ? 'bg-violet-600 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                >
                    <Store size={14} />
                    Kasir
                </button>
            </div>

            {view === 'PL' ? (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-5 duration-500">
                    {/* Summary Card */}
                    <div className="bg-gradient-to-br from-emerald-600 to-teal-900 p-6 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                            <Calculator size={100} />
                        </div>
                        <p className="text-xs text-emerald-100 uppercase font-bold tracking-widest mb-1 opacity-70">Laba Bersih (Net Profit)</p>
                        <h2 className="text-3xl font-bold text-white mb-6">Rp {report.netProfit.toLocaleString("id-ID")}</h2>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                                <p className="text-[10px] text-emerald-100 uppercase font-bold opacity-60">Revenue</p>
                                <p className="text-sm font-bold text-white">Rp {report.totalRevenue.toLocaleString("id-ID")}</p>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                                <p className="text-[10px] text-emerald-100 uppercase font-bold opacity-60">Total Biaya</p>
                                <p className="text-sm font-bold text-white">Rp {report.totalExpenses.toLocaleString("id-ID")}</p>
                            </div>
                        </div>
                    </div>

                    {/* Debt Summary Card (Accounts Payable) */}
                    {report.totalDebt > 0 && (
                        <div className="bg-[#111116] border border-red-500/20 p-5 rounded-[2rem] shadow-lg shadow-red-500/5 relative overflow-hidden">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-red-500/10 rounded-xl flex items-center justify-center text-red-500">
                                    <CreditCard size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] text-red-400 uppercase font-bold tracking-widest opacity-70">Total Utang (AP)</p>
                                    <h3 className="text-xl font-bold text-white font-mono">Rp {report.totalDebt.toLocaleString("id-ID")}</h3>
                                </div>
                            </div>
                            <p className="text-[10px] text-gray-500 leading-relaxed">
                                Anda memiliki tagihan barang yang belum lunas. Lihat menu <strong>Purchasing</strong> di desktop untuk detail pembayaran.
                            </p>
                        </div>
                    )}

                    {/* Breakdown List */}
                    <div className="space-y-3">
                        <BreakdownItem label="Pendapatan Penjualan" value={report.totalRevenue} color="text-green-400" icon={<TrendingUp size={16}/>} />
                        <BreakdownItem label="HPP (Modal Barang)" value={-report.totalCOGS} color="text-red-400" icon={<TrendingDown size={16}/>} />
                        <div className="h-px bg-white/5 mx-4 my-2" />
                        <BreakdownItem label="Laba Kotor" value={report.grossProfit} color="text-white font-bold" />
                        <BreakdownItem label="Biaya Operasional" value={-report.totalExpenses} color="text-red-400" icon={<TrendingDown size={16}/>} />
                        <div className="h-px bg-white/10 mx-4 my-2" />
                        <div className="flex justify-between items-center px-4 py-2">
                           <span className="text-sm font-bold text-white uppercase tracking-wider">Laba Bersih</span>
                           <span className={`text-lg font-bold ${report.netProfit >= 0 ? 'text-green-400' : 'text-red-500'}`}>
                                Rp {report.netProfit.toLocaleString("id-ID")}
                           </span>
                        </div>
                    </div>
                </div>
            ) : view === 'EXPENSE' ? (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-5 duration-500">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-2">Daftar Pengeluaran</h3>
                        <button 
                            onClick={() => setIsAddExpenseOpen(true)}
                            className="bg-violet-600 p-2 rounded-xl text-white shadow-lg shadow-violet-600/20 active:scale-90 transition-all"
                        >
                            <Plus size={20} />
                        </button>
                    </div>

                    <div className="space-y-3">
                        {expenses.map((exp) => (
                            <div key={exp.id} className="bg-[#111116] border border-white/5 p-4 rounded-3xl flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-red-500/10 rounded-xl flex items-center justify-center text-red-500">
                                        <TrendingDown size={20} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-white text-sm">{exp.category}</h4>
                                        <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">
                                            {new Date(exp.date).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' })} • {exp.description || '-'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-sm font-bold text-red-400 font-mono">-Rp {exp.amount.toLocaleString("id-ID")}</span>
                                    <button onClick={() => handleDeleteExpense(exp.id)} className="p-2 text-gray-600 hover:text-red-500">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}

                        {expenses.length === 0 && (
                            <div className="text-center py-20 text-gray-600 bg-[#111116] rounded-3xl border border-dashed border-white/5">
                                <DollarSign size={32} className="mx-auto mb-2 opacity-20" />
                                <p className="text-xs">Belum ada catatan biaya operasional.</p>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* CASHIER VIEW */
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-5 duration-500 transition-all">
                    {activeShift ? (
                        <>
                            {/* Active Shift Card */}
                            <div className="bg-gradient-to-br from-violet-600 to-indigo-900 p-6 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                                    <Store size={100} />
                                </div>
                                <div className="flex items-center gap-2 mb-1">
                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                    <p className="text-xs text-violet-100 uppercase font-bold tracking-widest opacity-80">Shift Aktif: {activeShift.cashierName}</p>
                                </div>
                                <h2 className="text-3xl font-bold text-white mb-6">
                                    Rp {(activeShift.startCash + activeShift.totalSales + activeShift.cashIn - activeShift.cashOut).toLocaleString("id-ID")}
                                    <span className="text-xs block font-normal opacity-60 mt-1">Estimasi Saldo Kas Saat Ini</span>
                                </h2>
                                
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                                        <p className="text-[10px] text-violet-100 uppercase font-bold opacity-60">Kas Awal</p>
                                        <p className="text-sm font-bold text-white">Rp {activeShift.startCash.toLocaleString("id-ID")}</p>
                                    </div>
                                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
                                        <p className="text-[10px] text-violet-100 uppercase font-bold opacity-60">Total Sales</p>
                                        <p className="text-sm font-bold text-white">Rp {activeShift.totalSales.toLocaleString("id-ID")}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Detail Stats */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-[#111116] p-4 rounded-3xl border border-white/5">
                                    <div className="flex items-center gap-2 text-green-400 mb-2">
                                        <ArrowUpRight size={16} />
                                        <span className="text-[10px] font-bold uppercase tracking-wider">Kas Masuk</span>
                                    </div>
                                    <p className="text-lg font-bold text-white">Rp {activeShift.cashIn.toLocaleString("id-ID")}</p>
                                </div>
                                <div className="bg-[#111116] p-4 rounded-3xl border border-white/5">
                                    <div className="flex items-center gap-2 text-red-400 mb-2">
                                        <ArrowDownRight size={16} />
                                        <span className="text-[10px] font-bold uppercase tracking-wider">Kas Keluar</span>
                                    </div>
                                    <p className="text-lg font-bold text-white">Rp {activeShift.cashOut.toLocaleString("id-ID")}</p>
                                </div>
                            </div>

                            <div className="bg-[#111116] p-4 rounded-3xl border border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-gray-400">
                                        <Clock size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase">Mulai Shift</p>
                                        <p className="text-sm font-bold text-white">{new Date(activeShift.startTime).toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' })} WIB</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase">Transaksi</p>
                                    <p className="text-sm font-bold text-white">{activeShift.transactions} TRX</p>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-16 bg-[#111116] rounded-[2.5rem] border border-dashed border-white/10">
                            <Store size={48} className="mx-auto mb-4 text-gray-700" />
                            <h3 className="text-lg font-bold text-white mb-1">Belum Ada Shift</h3>
                            <p className="text-xs text-gray-500 px-10">Kasir belum membuka shift hari ini. Data akan muncul setelah shift dimulai.</p>
                        </div>
                    )}

                    {/* History Section */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-2 mb-4">Riwayat Shift Terakhir</h3>
                        <div className="space-y-3">
                            {shiftHistory.map((s: any) => (
                                <div key={s.id} className="bg-[#111116] border border-white/5 p-4 rounded-[1.5rem] flex items-center justify-between group active:scale-95 transition-all">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-gray-500">
                                            <Calendar size={18} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-white text-sm">{s.cashierName}</h4>
                                            <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">
                                                {new Date(s.startTime).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' })} • {new Date(s.startTime).toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-bold text-white">Rp {s.endCash?.toLocaleString("id-ID") || '-'}</p>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase">Saldo Akhir</p>
                                    </div>
                                </div>
                            ))}
                            {shiftHistory.length === 0 && (
                                <p className="text-center text-xs text-gray-600 py-4">Belum ada riwayat shift.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Add Expense Modal */}
            <Modal 
                isOpen={isAddExpenseOpen} 
                onClose={() => setIsAddExpenseOpen(false)} 
                title="Tambah Biaya"
                footer={
                    <button 
                        form="expense-form"
                        type="submit" 
                        disabled={isPending} 
                        className="w-full py-4 bg-violet-600 rounded-2xl text-white font-bold shadow-lg shadow-violet-600/20 active:scale-95 transition-all outline-none"
                    >
                        {isPending ? "Menyimpan..." : "Simpan Biaya"}
                    </button>
                }
            >
                <form id="expense-form" className="space-y-5" onSubmit={handleAddExpense}>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Kategori Biaya</label>
                        <select name="category" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-violet-500">
                            <option value="LISTRIK">Listrik & Air</option>
                            <option value="GAJI">Gaji Karyawan</option>
                            <option value="SEWA">Sewa Tempat</option>
                            <option value="MAINTENANCE">Perawatan / AC</option>
                            <option value="STOK">Belanja Stok (Lainnya)</option>
                            <option value="LAINNYA">Lain-lain</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Jumlah (Amount)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                            <input 
                                name="amount" 
                                type="number" 
                                className="w-full bg-black/20 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white font-mono font-bold text-lg focus:border-violet-500 outline-none transition-all" 
                                placeholder="0" 
                                required 
                                onChange={(e) => {
                                    const val = e.target.value;
                                    const preview = document.getElementById('price-preview');
                                    if (preview) preview.innerText = val ? 'Rp ' + Number(val).toLocaleString('id-ID') : '';
                                }}
                            />
                        </div>
                        <div id="price-preview" className="text-[10px] text-green-400 font-bold ml-1 h-4"></div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Tanggal</label>
                        <input name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-violet-500" required />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1">Keterangan</label>
                        <textarea name="description" className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-violet-500 h-24" placeholder="Detail pengeluaran..."></textarea>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

function BreakdownItem({ label, value, color, icon }: { label: string, value: number, color: string, icon?: any }) {
    return (
        <div className="flex justify-between items-center px-4 py-1">
            <div className="flex items-center gap-2">
                {icon && <span className={color}>{icon}</span>}
                <span className="text-xs text-gray-400">{label}</span>
            </div>
            <span className={`text-xs font-mono font-medium ${color}`}>
                {value < 0 ? "-" : ""}Rp {Math.abs(value).toLocaleString("id-ID")}
            </span>
        </div>
    );
}

export default function MobileReportsPage() {
    return (
        <Suspense fallback={
            <div className="p-10 text-center animate-pulse text-gray-500">
                Memuat Laporan...
            </div>
        }>
            <MobileReportsContent />
        </Suspense>
    );
}
