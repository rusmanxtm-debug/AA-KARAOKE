"use client";

import { useState } from "react";
import { Check, Search, Wine, Beer, Martini, Plus, Minus, Package } from "lucide-react";

interface Choice {
    category: string;
    qty: number;
    productIds: number[];
}

interface PackageChoiceModalProps {
    choices: Choice[];
    products: any[];
    onConfirm: (selections: { productId: number, qty: number }[]) => void;
    onClose: () => void;
}

export default function PackageChoiceModal({ choices, products = [], onConfirm, onClose }: PackageChoiceModalProps) {
    // selections: Record<groupId, Record<productId, qty>>
    const [selections, setSelections] = useState<Record<number, Record<number, number>>>({});
    const [search, setSearch] = useState("");

    if (!products) {
        console.error("[PackageChoiceModal] Products array is undefined!");
    }

    if (!choices || choices.length === 0) return null;

    const getGroupTotalSelected = (groupId: number) => {
        const groupSelections = selections[groupId] || {};
        return Object.values(groupSelections).reduce((a, b) => a + b, 0);
    };

    const isAllGroupsComplete = choices.every((choice, idx) => getGroupTotalSelected(idx) === choice.qty);

    const updateQty = (groupId: number, productId: number, delta: number) => {
        const choice = choices[groupId];
        const groupSelections = selections[groupId] || {};
        const totalSelected = getGroupTotalSelected(groupId);
        
        const currentQty = groupSelections[productId] || 0;
        const nextQty = currentQty + delta;
        
        if (nextQty < 0) return;
        if (delta > 0 && totalSelected >= choice.qty) return; // Limit reached for this group
        
        setSelections(prev => {
            const newGroupSelections = { ...groupSelections };
            if (nextQty === 0) {
                delete newGroupSelections[productId];
            } else {
                newGroupSelections[productId] = nextQty;
            }
            return { ...prev, [groupId]: newGroupSelections };
        });
    };

    const handleConfirm = () => {
        // Flatten all selections into a single list of {productId, qty}
        // If a product is selected in multiple groups, we should probably sum them or keep separate?
        // Server side startSession takes a flat list, so we'll merge them.
        const flatSelections: Record<number, number> = {};
        
        Object.values(selections).forEach(groupSel => {
            Object.entries(groupSel).forEach(([pId, qty]) => {
                const id = parseInt(pId);
                flatSelections[id] = (flatSelections[id] || 0) + qty;
            });
        });

        const result = Object.entries(flatSelections).map(([pId, qty]) => ({
            productId: parseInt(pId),
            qty: qty
        }));
        
        onConfirm(result);
    };

    return (
        <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar p-1">
            <div className="sticky top-0 z-10 bg-[#1a1a20] pb-4 space-y-4">
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder={`Cari produk di semua pilihan...`}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white focus:border-violet-500 outline-none transition-all"
                    />
                </div>
            </div>

            {choices.map((choice, groupId) => {
                const totalSelected = getGroupTotalSelected(groupId);
                const remaining = choice.qty - totalSelected;
                const choiceProducts = products.filter(p => 
                    choice.productIds.includes(p.id) && 
                    p.name.toLowerCase().includes(search.toLowerCase())
                );

                if (choiceProducts.length === 0 && search) return null;

                return (
                    <div key={groupId} className="space-y-4">
                        <div className="bg-violet-600/10 border border-violet-500/20 rounded-2xl p-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                    <Package size={20} className="text-violet-400" />
                                    {choice.category}
                                </h3>
                                <p className="text-sm text-gray-400">Pilih total <span className="text-white font-bold">{choice.qty}</span> item</p>
                            </div>
                            <div className="text-right">
                                <div className={`text-2xl font-black font-mono ${remaining === 0 ? 'text-green-400' : 'text-violet-400'}`}>
                                    {totalSelected} / {choice.qty}
                                </div>
                                <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Terpilih</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                            {choiceProducts.map(p => {
                                const qty = (selections[groupId] || {})[p.id] || 0;
                                return (
                                    <div
                                        key={p.id}
                                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${qty > 0 ? 'bg-violet-500/5 border-violet-500/30' : 'bg-[#15151a] border-white/5'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${qty > 0 ? 'bg-violet-600 text-white' : 'bg-white/5 text-gray-500'}`}>
                                                {p.category === 'BEVERAGE' || p.category === 'MINUMAN' ? <Martini size={20} /> : <Beer size={20} />}
                                            </div>
                                            <div className="flex-1">
                                                <div className="text-sm font-bold text-white leading-tight">{p.name}</div>
                                                <div className="text-[10px] text-gray-400 uppercase">{p.category}</div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 bg-black/60 rounded-2xl p-1.5 border border-white/10">
                                            <button 
                                                onClick={() => updateQty(groupId, p.id, -1)}
                                                className="w-10 h-10 flex items-center justify-center hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-colors"
                                            >
                                                <Minus size={20} />
                                            </button>
                                            <span className={`text-lg font-bold font-mono w-6 text-center ${qty > 0 ? 'text-white' : 'text-gray-600'}`}>{qty}</span>
                                            <button 
                                                onClick={() => updateQty(groupId, p.id, 1)}
                                                disabled={totalSelected >= choice.qty}
                                                className="w-10 h-10 flex items-center justify-center bg-violet-600 hover:bg-violet-700 disabled:bg-white/5 disabled:text-gray-700 text-white rounded-xl transition-colors shadow-lg shadow-violet-900/40"
                                            >
                                                <Plus size={20} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}

            <div className="sticky bottom-0 z-10 bg-[#1a1a20] pt-4 flex gap-3 border-t border-white/10 mt-4">
                <button 
                    onClick={onClose}
                    className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold transition-all"
                >
                    Batal
                </button>
                <button 
                    disabled={!isAllGroupsComplete}
                    onClick={handleConfirm}
                    className="flex-1 py-4 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl font-bold transition-all shadow-xl shadow-violet-900/20"
                >
                    Konfirmasi Paket
                </button>
            </div>
        </div>
    );
}
