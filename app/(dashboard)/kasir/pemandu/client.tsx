"use client";

import { useState } from "react";
import { Search, Filter, Mic2, User, CheckCircle2, Clock } from "lucide-react";

interface PemanduListClientProps {
    initialPemandu: any[];
    initialCategories: any[];
}

export default function PemanduListClient({
    initialPemandu,
    initialCategories
}: PemanduListClientProps) {
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<number | 'ALL'>('ALL');

    const filteredPemandu = initialPemandu.filter(p => {
        const matchCat = selectedCategory === 'ALL' || p.categoryId === selectedCategory;
        const matchSearch = p.namaAlias.toLowerCase().includes(searchTerm.toLowerCase());
        return matchCat && matchSearch;
    });

    return (
        <div className="space-y-6">
            {/* Search & Filter */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                    <input 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Cari nama PL..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-3 text-white focus:border-violet-500 outline-none transition-all"
                    />
                </div>
                
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide w-full md:w-auto">
                    <button 
                        onClick={() => setSelectedCategory('ALL')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${selectedCategory === 'ALL' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                    >
                        Semua
                    </button>
                    {initialCategories.map(cat => (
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
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                {filteredPemandu.map(p => {
                    const activeSession = p.sessionAssignments?.[0]?.session;
                    const isWorking = !!activeSession;
                    
                    return (
                        <div
                            key={p.id}
                            className={`group relative aspect-[3/4] rounded-3xl overflow-hidden border-2 transition-all hover:shadow-2xl ${isWorking ? 'border-orange-500/50 shadow-orange-500/10' : 'border-white/5 bg-[#111116] hover:border-violet-500/50 hover:shadow-violet-500/10'}`}
                        >
                            {p.photo ? (
                                <img src={p.photo} className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500" alt={p.namaAlias} />
                            ) : (
                                <div className="w-full h-full bg-[#1a1a20] flex items-center justify-center text-gray-700">
                                    <Mic2 size={48} />
                                </div>
                            )}
                            
                            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent flex flex-col justify-end p-5">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: p.category?.color }}>
                                        {p.category?.name}
                                    </span>
                                    <div className={`w-1.5 h-1.5 rounded-full ${isWorking ? 'bg-orange-500 animate-pulse' : 'bg-green-500'}`}></div>
                                </div>
                                <h4 className="text-lg font-bold text-white truncate">{p.namaAlias}</h4>
                                <div className="mt-2">
                                    {isWorking ? (
                                        <div className="flex items-center gap-1.5 text-orange-400 font-bold text-xs bg-orange-400/10 px-2 py-1 rounded-lg w-fit">
                                            <Clock size={12} />
                                            <span>Room {activeSession.room?.name || 'Unknown'}</span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-green-400 font-bold text-xs bg-green-400/10 px-2 py-1 rounded-lg w-fit">
                                            <CheckCircle2 size={12} />
                                            <span>Tersedia</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {filteredPemandu.length === 0 && (
                <div className="py-20 text-center text-gray-600 italic bg-white/5 rounded-3xl border-2 border-dashed border-white/5">
                    Tidak ada PL ditemukan.
                </div>
            )}
        </div>
    );
}
