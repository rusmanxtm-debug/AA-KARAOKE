"use client";

import { useState, useEffect, useTransition } from "react";
import { Search, AlertTriangle, Clock, Calendar, User, Smartphone, MoreVertical, CheckCircle, X } from "lucide-react";
import { getPiutangSessions, settlePiutang } from "@/app/actions/cashier";
import Modal from "@/components/ui/Modal";
import { useRouter } from "next/navigation";

export default function PiutangAdminPage() {
    const [sessions, setSessions] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Settle Modal State
    const [selectedSession, setSelectedSession] = useState<any>(null);
    const [isSettleOpen, setIsSettleOpen] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'QRIS' | 'EDC' | 'TRANSFER'>('CASH');
    const [paymentRef, setPaymentRef] = useState("");
    const [settleAmount, setSettleAmount] = useState<number | ''>('');

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const data = await getPiutangSessions();
            setSessions(data);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleSettle = async () => {
        if (!selectedSession) return;
        startTransition(async () => {
            try {
                await settlePiutang(selectedSession.id, paymentMethod, paymentRef, settleAmount === '' ? undefined : settleAmount, true);
                setIsSettleOpen(false);
                setSelectedSession(null);
                setSettleAmount('');
                fetchData();
                router.refresh();
            } catch (e) {
                alert("Gagal melakukan pelunasan");
            }
        });
    };

    const filteredSessions = sessions.filter(s => 
        s.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.guestName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.room?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalOutstanding = sessions.reduce((acc, s) => acc + (s.totalAmount - (s.totalPaid || 0)), 0);

    return (
        <div className="max-w-7xl mx-auto space-y-8">
            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Manajemen Piutang</h1>
                    <p className="text-gray-400 text-sm mt-1">Daftar tagihan menggantung yang belum dilunasi</p>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 px-6 py-3 rounded-2xl">
                    <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Total Outstanding</div>
                    <div className="text-2xl font-bold text-white font-mono">Rp {totalOutstanding.toLocaleString('id-ID')}</div>
                </div>
            </header>

            <div className="bg-[#1a1a20] rounded-2xl border border-white/5 overflow-hidden">
                <div className="p-6 border-b border-white/5 flex flex-col md:flex-row gap-4 justify-between items-center">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input 
                            type="text" 
                            placeholder="Cari nomor nota, nama tamu, atau room..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white focus:outline-none focus:border-violet-500 transition-all"
                        />
                    </div>
                    <button onClick={fetchData} className="p-2.5 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl transition-all">
                        <Clock size={20} />
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-black/20 text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                            <tr>
                                <th className="px-6 py-4">Tanggal Checkout</th>
                                <th className="px-6 py-4">Tamu / Room</th>
                                <th className="px-6 py-4">Total Bill</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {isLoading ? (
                                Array(3).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={5} className="px-6 py-8"><div className="h-4 bg-white/5 rounded w-full"></div></td>
                                    </tr>
                                ))
                            ) : filteredSessions.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                                        <CheckCircle size={48} className="mx-auto mb-4 opacity-10 text-green-500" />
                                        <p>Tidak ada piutang aktif. Semua tagihan lunas!</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredSessions.map((s) => (
                                    <tr key={s.id} className="hover:bg-white/5 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="text-white font-medium">{new Date(s.endTime).toLocaleDateString('id-ID')}</div>
                                            <div className="text-xs text-gray-500">{new Date(s.endTime).toLocaleTimeString('id-ID')}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-violet-500/10 flex items-center justify-center text-violet-400 font-bold">
                                                    {s.room?.name}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-white">{s.guestName || 'Walk-in Guest'}</div>
                                                    <div className="text-[10px] text-gray-500 font-mono">ID: #{s.id.slice(-6).toUpperCase()}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono">
                                            <div className="text-gray-400 text-xs line-through">Rp {s.totalAmount.toLocaleString('id-ID')}</div>
                                            <div className="font-bold text-white">Rp {(s.totalAmount - (s.totalPaid || 0)).toLocaleString('id-ID')}</div>
                                            {(s.totalPaid || 0) > 0 && <div className="text-green-400 text-[10px] mt-1">Paid: Rp {(s.totalPaid || 0).toLocaleString('id-ID')}</div>}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`border px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${s.paymentStatus === 'PARTIAL' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20'}`}>{s.paymentStatus === 'PARTIAL' ? 'PARTIAL' : 'UNPAID'}</span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button 
                                                onClick={() => { setSelectedSession(s); setSettleAmount(s.totalAmount - (s.totalPaid || 0)); setIsSettleOpen(true); }}
                                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow-lg shadow-green-600/20"
                                            >
                                                LUNASI
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Settle Modal */}
            <Modal isOpen={isSettleOpen} onClose={() => setIsSettleOpen(false)} title="Konfirmasi Pelunasan">
                {selectedSession && (
                    <div className="space-y-6">
                        <div className="bg-white/5 p-6 rounded-2xl border border-white/10 text-center">
                            <div className="text-gray-400 text-sm mb-2">Total Tagihan: Rp {selectedSession.totalAmount.toLocaleString('id-ID')}</div>
                            <div className="text-gray-400 text-sm mb-2">Sudah Dibayar: Rp {(selectedSession.totalPaid || 0).toLocaleString('id-ID')}</div>
                            <div className="text-red-400 font-bold text-sm mb-2 uppercase">Sisa Hutang</div>
                            <div className="text-4xl font-bold text-white mb-6 font-mono">Rp {(selectedSession.totalAmount - (selectedSession.totalPaid || 0)).toLocaleString('id-ID')}</div>
                            
                            <div className="text-left mb-4">
                                <label className="text-sm font-bold text-gray-400 mb-1 block">Jumlah Pembayaran (Rp)</label>
                                <input
                                    type="number"
                                    value={settleAmount === '' ? '' : settleAmount}
                                    onChange={(e) => setSettleAmount(e.target.value === '' ? '' : Number(e.target.value))}
                                    placeholder={`Max: ${(selectedSession.totalAmount - (selectedSession.totalPaid || 0))}`}
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white font-mono text-xl focus:outline-none focus:border-green-500"
                                />
                                <div className="flex gap-2 mt-2">
                                    <button onClick={() => setSettleAmount(selectedSession.totalAmount - (selectedSession.totalPaid || 0))} className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded text-xs text-gray-400 font-bold">Bayar Full (Lunas)</button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mb-4">
                                {['CASH', 'QRIS', 'EDC', 'TRANSFER'].map(method => (
                                    <button
                                        key={method}
                                        onClick={() => setPaymentMethod(method as any)}
                                        className={`py-3 rounded-xl font-bold border transition-all ${paymentMethod === method ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'}`}
                                    >
                                        {method}
                                    </button>
                                ))}
                            </div>

                            {paymentMethod !== 'CASH' && (
                                <div className="text-left animate-in slide-in-from-top-2 duration-200">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1 block">Reference Number</label>
                                    <input
                                        type="text"
                                        value={paymentRef}
                                        onChange={(e) => setPaymentRef(e.target.value)}
                                        placeholder="Masukkan ID Transaksi / No. Referensi"
                                        className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                    />
                                </div>
                            )}
                        </div>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setIsSettleOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors">Batal</button>
                            <button
                                onClick={handleSettle}
                                disabled={isPending}
                                className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
                            >
                                {isPending ? "Memproses..." : "Konfirmasi Lunas"}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
