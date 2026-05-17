"use client";

import { useState } from "react";
import { User, Check, X, Search, Mic2, Plus, ShieldCheck, AlertCircle } from "lucide-react";
import { verifyAdminPin } from "@/app/actions/cashier";
import Modal from "@/components/ui/Modal";

interface PemanduAssignContentProps {
    pemandu: any[];
    categories: any[];
    onAssign: (pemanduId: number) => Promise<void>;
    onRemove: (pemanduId: number) => Promise<void>;
    onFinish?: (assignmentId: string) => Promise<void>;
    activeAssignments: any[];
    isPending: boolean;
}

export default function PemanduAssignContent({ 
    pemandu, 
    categories, 
    onAssign, 
    onRemove,
    onFinish,
    activeAssignments,
    isPending 
}: PemanduAssignContentProps) {
    const [selectedCategory, setSelectedCategory] = useState<number | 'ALL'>('ALL');
    const [searchTerm, setSearchTerm] = useState("");
    const [pinModal, setPinModal] = useState<{ isOpen: boolean; pId: number | null }>({ isOpen: false, pId: null });
    const [pin, setPin] = useState("");
    const [verifyingPin, setVerifyingPin] = useState(false);
    const [pinError, setPinError] = useState("");

    const handleRemoveWithPin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pinModal.pId) return;
        
        setVerifyingPin(true);
        setPinError("");
        try {
            const result = await verifyAdminPin(pin);
            if (result.success) {
                await onRemove(pinModal.pId);
                setPinModal({ isOpen: false, pId: null });
                setPin("");
            } else {
                setPinError(result.message || "Invalid PIN");
            }
        } catch (err: any) {
            setPinError(err.message || "Error verifying PIN");
        } finally {
            setVerifyingPin(false);
        }
    };

    const filteredPemandu = pemandu.filter(p => {
        const matchCat = selectedCategory === 'ALL' || p.categoryId === selectedCategory;
        const matchSearch = p.namaAlias.toLowerCase().includes(searchTerm.toLowerCase());
        return matchCat && matchSearch;
    });

    const getAssignment = (id: number) => activeAssignments.find(a => a.pemanduId === id && !a.finishedAt);
    const getFinishedAssignment = (id: number) => activeAssignments.find(a => a.pemanduId === id && a.finishedAt);

    return (
        <div className="space-y-6">
            {/* Search & Filter */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Cari nama PL..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-3 text-white focus:border-violet-500 outline-none transition-all"
                    />
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    <button 
                        onClick={() => setSelectedCategory('ALL')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${selectedCategory === 'ALL' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                    >
                        Semua
                    </button>
                    {categories.map(cat => (
                        <button 
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${selectedCategory === cat.id ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                            style={selectedCategory === cat.id ? {} : { borderColor: cat.color + '40', color: cat.color }}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* PL Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {filteredPemandu.map(p => {
                    const assignment = getAssignment(p.id);
                    const assigned = !!assignment;
                    const isBusy = p.sessionAssignments?.length > 0 && !assigned;

                    return (
                        <div
                            key={p.id}
                            className={`group relative aspect-[3/4] rounded-2xl overflow-hidden border-2 transition-all ${
                                assigned 
                                ? 'border-violet-500 shadow-lg shadow-violet-500/20' 
                                : isBusy
                                  ? 'border-white/5 opacity-50 grayscale cursor-not-allowed'
                                  : 'border-white/5 hover:border-violet-500/50'
                            }`}
                        >
                            {p.photo ? (
                                <img src={p.photo} className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" />
                            ) : (
                                <div className="w-full h-full bg-[#1a1a20] flex items-center justify-center text-gray-700">
                                    <Mic2 size={40} />
                                </div>
                            )}
                            
                            <div className={`absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent flex flex-col justify-end p-3 text-left transition-opacity ${assigned ? 'opacity-100' : 'opacity-90 group-hover:opacity-100'}`}>
                                <span className="text-[10px] font-black uppercase tracking-widest opacity-70" style={{ color: p.category?.color }}>{p.category?.name}</span>
                                <h4 className="text-sm font-bold text-white truncate">{p.namaAlias}</h4>
                            </div>

                            {/* Actions Overlay for Assigned PL */}
                            {assigned ? (
                                <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                    {onFinish && !assignment.finishedAt && (
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (confirm(`Mark ${p.namaAlias} as Available? (Bill will remain)`)) {
                                                    onFinish(assignment.id);
                                                }
                                            }}
                                            className="w-24 py-2 bg-green-600 text-white text-[10px] font-black uppercase rounded-lg shadow-lg hover:bg-green-500 active:scale-95 transition-all flex items-center justify-center gap-1"
                                        >
                                            <Check size={12} /> Selesai
                                        </button>
                                    )}
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setPinModal({ isOpen: true, pId: p.id });
                                        }}
                                        className="w-24 py-2 bg-red-600/20 text-red-500 border border-red-500/50 text-[10px] font-black uppercase rounded-lg hover:bg-red-600 hover:text-white active:scale-95 transition-all flex items-center justify-center gap-1"
                                    >
                                        <X size={12} /> Remove
                                    </button>
                                </div>
                            ) : (
                                <button 
                                    onClick={() => {
                                        if (isBusy) return;
                                        if (confirm(`Assign ${p.namaAlias} ke room ini?`)) {
                                            onAssign(p.id);
                                        }
                                    }}
                                    className={`absolute inset-0 z-10 ${isBusy ? 'cursor-not-allowed' : ''}`}
                                    disabled={isPending || isBusy}
                                />
                            )}

                            {isBusy && (
                                <div className="absolute top-2 left-2 px-2 py-1 bg-red-500/20 border border-red-500/50 rounded-full text-[8px] font-black text-red-500 uppercase tracking-widest backdrop-blur-sm">
                                    Occupied: {p.sessionAssignments[0].session.room.name}
                                </div>
                            )}

                            {getFinishedAssignment(p.id) && !isBusy && (
                                <div className="absolute top-2 left-2 px-2 py-1 bg-green-500/20 border border-green-500/50 rounded-full text-[8px] font-black text-green-500 uppercase tracking-widest backdrop-blur-sm">
                                    Pernah Assign
                                </div>
                            )}

                            {assigned && (
                                <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg group-hover:opacity-0 transition-opacity">
                                    <Check size={14} />
                                </div>
                            )}

                            {!assigned && (
                                <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 text-white/50 opacity-0 group-hover:opacity-100 flex items-center justify-center backdrop-blur-sm transition-all">
                                    <Plus size={16} />
                                </div>
                            )}

                            {isPending && (
                                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-20">
                                    <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent animate-spin rounded-full"></div>
                                </div>
                            )}
                        </div>
                    );
                })}
                {filteredPemandu.length === 0 && (
                    <div className="col-span-full py-20 text-center text-gray-600 italic border-2 border-dashed border-white/5 rounded-3xl">
                        Tidak ada PL ditemukan.
                    </div>
                )}
            </div>

            {/* Admin PIN Modal */}
            <Modal 
                isOpen={pinModal.isOpen} 
                onClose={() => { setPinModal({ isOpen: false, pId: null }); setPin(""); setPinError(""); }}
                title="Admin Authorization"
            >
                <form onSubmit={handleRemoveWithPin} className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm text-red-500 flex items-center gap-3">
                        <AlertCircle size={20} className="shrink-0" />
                        <p className="font-medium">Menghapus PL akan menghapus seluruh tagihan komisi terkait di room ini.</p>
                    </div>
                    
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Input Admin PIN</label>
                        <input 
                            type="password"
                            required
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            placeholder="••••••"
                            className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-white text-center text-2xl tracking-[0.5em] focus:border-red-500 outline-none transition-all font-mono"
                            autoFocus
                        />
                    </div>

                    {pinError && (
                        <p className="text-red-500 text-xs font-bold text-center animate-bounce">{pinError}</p>
                    )}

                    <div className="flex gap-3 pt-2">
                        <button 
                            type="button" 
                            onClick={() => { setPinModal({ isOpen: false, pId: null }); setPin(""); setPinError(""); }}
                            className="flex-1 py-4 bg-white/5 text-gray-400 font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-white/10 transition-all"
                        >
                            Batal
                        </button>
                        <button 
                            type="submit"
                            disabled={verifyingPin}
                            className="flex-1 py-4 bg-red-600 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-lg shadow-red-600/20 hover:bg-red-500 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            {verifyingPin ? (
                                <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin rounded-full"></div>
                            ) : (
                                <><ShieldCheck size={14} /> Otorisasi</>
                            )}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
