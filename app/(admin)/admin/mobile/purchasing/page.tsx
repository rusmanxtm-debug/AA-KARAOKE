"use client";

import Link from "next/link";
import { useState, useEffect, useTransition } from "react";
import { getPurchaseOrders, createPurchaseOrder, updatePOStatus, getSuppliers } from "@/app/actions/purchasing";
import { Plus, Package, ShoppingCart, Calendar, Truck, Check, AlertCircle, Search, MoreHorizontal } from "lucide-react";
import Modal from "@/components/ui/Modal";

export default function MobilePurchasingPage() {
    const [pos, setPos] = useState<any[]>([]);
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [isAddPOOpen, setIsAddPOOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [searchQuery, setSearchQuery] = useState("");

    const loadData = async () => {
        const data = await getPurchaseOrders();
        const supData = await getSuppliers();
        setPos(data);
        setSuppliers(supData);
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleReceive = (id: string) => {
        if (!confirm("Konfirmasi penerimaan barang? Stok akan bertambah otomatis.")) return;
        startTransition(async () => {
            await updatePOStatus(id, "DELIVERED", "MOBILE-RCV-" + Date.now().toString().slice(-4), new Date());
            await loadData();
        });
    }

    const filtered = pos.filter(po => 
        po.supplier.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        po.id.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex gap-2">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        type="text" 
                        placeholder="Cari PO atau Supplier..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-[#111116] border border-white/5 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-violet-500"
                    />
                </div>
                <Link 
                    href="/admin/mobile/purchasing/new"
                    className="p-3 bg-violet-600 rounded-2xl shadow-lg shadow-violet-600/20 active:scale-95 transition-all text-white"
                >
                    <Plus size={20} />
                </Link>
            </div>

            <div className="space-y-4">
                {filtered.map((po) => (
                    <div key={po.id} className="bg-[#111116] border border-white/5 rounded-[2rem] overflow-hidden">
                        <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/2">
                            <div className="flex items-center gap-2">
                                <Truck size={16} className={po.status === 'DELIVERED' ? 'text-green-400' : 'text-amber-400'} />
                                <span className="text-xs font-bold text-white uppercase">{po.supplier.name}</span>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                po.status === 'DELIVERED' ? 'bg-green-500/10 text-green-500' :
                                po.status === 'CANCELLED' ? 'bg-red-500/10 text-red-500' :
                                po.status === 'ORDERED' ? 'bg-blue-500/10 text-blue-500' :
                                'bg-amber-500/10 text-amber-500'
                            }`}>
                                {po.status}
                            </span>
                        </div>
                        <div className="p-4 space-y-4">
                            <div className="flex justify-between items-end">
                                <div>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Tgl Pesan</p>
                                    <p className="text-xs text-white font-medium">{new Date(po.date).toLocaleDateString("id-ID")}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Total Nilai</p>
                                    <p className="text-sm font-bold text-green-400 font-mono">Rp {po.totalAmount.toLocaleString("id-ID")}</p>
                                </div>
                            </div>

                            <div className="space-y-1">
                                {po.items.map((item: any, idx: number) => (
                                    <div key={idx} className="flex justify-between text-[10px] text-gray-400">
                                        <span>• {item.itemName}</span>
                                        <span>{item.quantity} pcs</span>
                                    </div>
                                ))}
                            </div>

                            {po.status === "ORDERED" && (
                                <button 
                                    onClick={() => handleReceive(po.id)}
                                    disabled={isPending}
                                    className="w-full py-3 bg-green-600 rounded-2xl text-white font-bold text-xs shadow-lg shadow-green-600/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    <Package size={16} />
                                    Terima Barang (Stock Update)
                                </button>
                            )}
                            
                            {po.status === "PENDING" && (
                                <div className="flex items-center gap-2 p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-amber-500 text-[10px] font-medium italic">
                                    <AlertCircle size={14} />
                                    Menunggu persetujuan admin...
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Simplied PO Modal can be added here or redirected to a full form if complex */}
            <Modal isOpen={isAddPOOpen} onClose={() => setIsAddPOOpen(false)} title="Buat Purchase Order">
                <div className="p-4 text-center space-y-4">
                    <p className="text-sm text-gray-400">Fitur pembuatan PO lengkap disarankan melalui versi Desktop untuk akurasi detail item yang lebih besar.</p>
                    <button onClick={() => setIsAddPOOpen(false)} className="px-6 py-2 bg-white/5 rounded-xl text-xs font-bold">Tutup</button>
                </div>
            </Modal>
        </div>
    );
}
