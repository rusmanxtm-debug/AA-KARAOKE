"use client";

import { Users, Clock, Phone, Plus, Check, X, ChevronUp, ChevronDown } from "lucide-react";
import { useState, useTransition, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import { addToWaitlist, removeFromWaitlist, updatePriority, assignToRoom } from "@/app/actions/waitlist";
import { searchMembers } from "@/app/actions/members";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";

export default function WaitlistClient({ initialWaitlist, rooms }: { initialWaitlist: any[], rooms: any[] }) {
    const [waitlist, setWaitlist] = useState(initialWaitlist);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [selectedWaitlistId, setSelectedWaitlistId] = useState<number | null>(null);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const [formData, setFormData] = useState({
        name: "",
        phone: "",
        guests: 4,
        roomType: "Standard",
        notes: ""
    });

    // Assignment Form Data
    const [assignData, setAssignData] = useState({
        roomId: "",
        duration: 1
    });

    useEffect(() => {
        setWaitlist(initialWaitlist);
    }, [initialWaitlist]);

    // Member Integration State
    const [memberSearch, setMemberSearch] = useState("");
    const [memberResults, setMemberResults] = useState<any[]>([]);
    const [selectedMember, setSelectedMember] = useState<any | null>(null);

    // Auto-search members
    useEffect(() => {
        if (memberSearch.length < 2) {
            setMemberResults([]);
            return;
        }
        const timer = setTimeout(async () => {
            const results = await searchMembers(memberSearch);
            setMemberResults(results);
        }, 300);
        return () => clearTimeout(timer);
    }, [memberSearch]);

    const handleSelectMember = (member: any) => {
        setSelectedMember(member);
        setFormData(prev => ({ ...prev, name: member.name, phone: member.phone }));
        setMemberSearch("");
        setMemberResults([]);
    };

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            await addToWaitlist({
                ...formData,
                memberId: selectedMember?.id
            });
            setIsAddOpen(false);
            setFormData({ name: "", phone: "", guests: 4, roomType: "Standard", notes: "" });
            setSelectedMember(null);
            router.refresh();
        });
    };

    const handleMove = (id: number, direction: 'UP' | 'DOWN') => {
        startTransition(async () => {
            await updatePriority(id, direction);
            router.refresh();
        });
    };

    const handleRemove = (id: number) => {
        startTransition(async () => {
            await removeFromWaitlist(id, 'CANCELLED');
            router.refresh();
        });
    };

    const openAssignModal = (id: number) => {
        setSelectedWaitlistId(id);
        setIsAssignOpen(true);
        // Reset assign data default
        setAssignData({ roomId: rooms.length > 0 ? rooms[0].id : "", duration: 1 });
    };

    const handleAssignSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedWaitlistId || !assignData.roomId) return;

        startTransition(async () => {
            await assignToRoom(selectedWaitlistId, assignData.roomId, Number(assignData.duration));
            setIsAssignOpen(false);
            setSelectedWaitlistId(null);
            router.refresh();
        });
    };

    return (
        <div className="p-8 max-w-4xl h-full flex flex-col overflow-y-auto w-full">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Waitlist / Antrian</h2>
                    <p className="text-gray-400">Kelola antrian tamu menunggu room</p>
                </div>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-colors"
                >
                    <Plus size={20} /> Tambah Antrian
                </button>
            </header>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-[#111116] border border-white/10 rounded-xl p-4">
                    <div className="text-gray-400 text-sm">Dalam Antrian</div>
                    <div className="text-2xl font-bold text-white">{waitlist.length} grup</div>
                </div>
                <div className="bg-[#111116] border border-white/10 rounded-xl p-4">
                    <div className="text-gray-400 text-sm">Total Tamu</div>
                    <div className="text-2xl font-bold text-white">{waitlist.reduce((sum: number, w: any) => sum + w.guests, 0)} orang</div>
                </div>
                <div className="bg-[#111116] border border-white/10 rounded-xl p-4">
                    <div className="text-gray-400 text-sm">Est. Waktu Tunggu</div>
                    <div className="text-2xl font-bold text-yellow-400">
                        {waitlist.length > 0 ? `~${waitlist.length * 15} min` : "0 min"}
                    </div>
                </div>
            </div>

            {/* Waitlist */}
            <div className="space-y-3 pb-20">
                {waitlist.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                        Tidak ada antrian saat ini
                    </div>
                ) : (
                    waitlist.map((entry: any, idx: number) => (
                        <div key={entry.id} className="bg-[#111116] border border-white/10 rounded-xl p-4 flex items-center gap-4 hover:border-violet-500/50 transition-colors">
                            {/* Priority */}
                            <div className="flex flex-col items-center gap-1">
                                <button
                                    onClick={() => handleMove(entry.id, 'UP')}
                                    disabled={isPending || idx === 0}
                                    className="p-1 hover:bg-white/10 rounded disabled:opacity-30 text-white"
                                >
                                    <ChevronUp size={16} />
                                </button>
                                <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center font-bold text-sm text-white">
                                    {entry.priority}
                                </div>
                                <button
                                    onClick={() => handleMove(entry.id, 'DOWN')}
                                    disabled={isPending || idx === waitlist.length - 1}
                                    className="p-1 hover:bg-white/10 rounded disabled:opacity-30 text-white"
                                >
                                    <ChevronDown size={16} />
                                </button>
                            </div>

                            {/* Info */}
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-white">{entry.name}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${entry.roomType === 'VVIP' ? 'bg-violet-500/20 text-violet-400' :
                                        entry.roomType === 'VIP' ? 'bg-blue-500/20 text-blue-400' :
                                            'bg-gray-500/20 text-gray-400'
                                        }`}>{entry.roomType}</span>
                                </div>
                                <div className="flex items-center gap-4 text-sm text-gray-400">
                                    <span className="flex items-center gap-1"><Users size={14} /> {entry.guests} orang</span>
                                    <span className="flex items-center gap-1"><Phone size={14} /> {entry.phone}</span>
                                    <span className="flex items-center gap-1"><Clock size={14} /> {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                {entry.notes && <div className="text-xs text-yellow-500 mt-1">📝 {entry.notes}</div>}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => openAssignModal(entry.id)}
                                    disabled={isPending || rooms.length === 0}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    title={rooms.length === 0 ? "No rooms available" : "Assign to Room"}
                                >
                                    <Check size={16} /> Assign
                                </button>
                                <button
                                    onClick={() => handleRemove(entry.id)}
                                    disabled={isPending}
                                    className="p-2 hover:bg-red-500/20 rounded-lg text-red-400 transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Add to Waitlist Modal */}
            <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Tambah ke Antrian">
                <form className="space-y-4" onSubmit={handleAdd}>
                    {/* Member Search */}
                    <div className="space-y-2 relative">
                        <label className="text-sm font-bold text-gray-400">Cari Member (Opsional)</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                            <input
                                type="text"
                                value={memberSearch}
                                onChange={e => setMemberSearch(e.target.value)}
                                placeholder="Cari nama atau telepon..."
                                className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-3 py-2 text-white focus:outline-none focus:border-violet-500 text-sm"
                            />
                        </div>
                        {memberResults.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-[#1a1a20] border border-white/10 rounded-xl shadow-xl max-h-40 overflow-y-auto">
                                {memberResults.map(m => (
                                    <div
                                        key={m.id}
                                        onClick={() => handleSelectMember(m)}
                                        className="p-3 hover:bg-white/5 cursor-pointer flex justify-between items-center border-b border-white/5 last:border-0"
                                    >
                                        <div>
                                            <div className="text-sm font-bold text-white">{m.name}</div>
                                            <div className="text-xs text-gray-500">{m.phone}</div>
                                        </div>
                                        <div className="text-[10px] bg-violet-500/20 text-violet-400 px-2 py-0.5 rounded font-bold uppercase">{m.tier}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {selectedMember && (
                        <div className="p-3 bg-violet-600/10 border border-violet-600/20 rounded-xl flex justify-between items-center">
                            <div>
                                <div className="text-xs text-violet-400 font-bold uppercase mb-1">Member Terpilih</div>
                                <div className="text-sm font-bold text-white">{selectedMember.name}</div>
                            </div>
                            <button type="button" onClick={() => { setSelectedMember(null); }} className="text-gray-500 hover:text-white">
                                <X size={16} />
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Nama Tamu</label>
                            <input
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                type="text" placeholder="Nama lengkap" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">No. Telepon</label>
                            <input
                                value={formData.phone}
                                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                type="text" placeholder="08xxxxxxxxxx" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Jumlah Tamu</label>
                            <input
                                value={formData.guests}
                                onChange={e => setFormData({ ...formData, guests: Number(e.target.value) })}
                                type="number" placeholder="4" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Tipe Room</label>
                            <select
                                value={formData.roomType}
                                onChange={e => setFormData({ ...formData, roomType: e.target.value })}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option>Standard</option>
                                <option>VIP</option>
                                <option>VVIP</option>
                            </select>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Catatan (optional)</label>
                        <input
                            value={formData.notes}
                            onChange={e => setFormData({ ...formData, notes: e.target.value })}
                            type="text" placeholder="e.g. Birthday party" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors">Batal</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-violet-600/20">
                            {isPending ? "Menyimpan..." : "Tambah"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Assign Room Modal */}
            <Modal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title="Assign to Room">
                <form className="space-y-4" onSubmit={handleAssignSubmit}>
                    {rooms.length === 0 ? (
                        <div className="text-center text-red-400 py-4">No rooms available right now.</div>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Select Available Room</label>
                                <select
                                    value={assignData.roomId}
                                    onChange={e => setAssignData({ ...assignData, roomId: e.target.value })}
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                    required
                                >
                                    {rooms.map(room => (
                                        <option key={room.id} value={room.id}>
                                            {room.name} ({room.type}) - Capacity: {room.capacity}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Duration (Hours)</label>
                                <select
                                    value={assignData.duration}
                                    onChange={e => setAssignData({ ...assignData, duration: Number(e.target.value) })}
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                >
                                    <option value={1}>1 Hour</option>
                                    <option value={2}>2 Hours</option>
                                    <option value={3}>3 Hours</option>
                                    <option value={4}>4 Hours</option>
                                    <option value={5}>5 Hours</option>
                                </select>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => setIsAssignOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors">Cancel</button>
                                <button type="submit" disabled={isPending} className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-green-600/20">
                                    {isPending ? "Assigning..." : "Confirm & Start Session"}
                                </button>
                            </div>
                        </>
                    )}
                </form>
            </Modal>
        </div>
    );
}
