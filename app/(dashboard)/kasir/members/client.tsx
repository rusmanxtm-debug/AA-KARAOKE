"use client";

import { User, Search, Award, Shield, UserPlus, Phone, Mail } from "lucide-react";
import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { createMember } from "@/app/actions/members";
import { useRouter } from "next/navigation";

export default function MembersClient({ initialMembers }: { initialMembers: any[] }) {
    const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Form states
    const [newName, setNewName] = useState("");
    const [newPhone, setNewPhone] = useState("");
    const [newEmail, setNewEmail] = useState("");
    const [error, setError] = useState("");

    const filteredMembers = initialMembers.filter(m =>
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.phone.includes(searchQuery)
    );

    const handleRegister = (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        startTransition(async () => {
            const res = await createMember({
                name: newName,
                phone: newPhone,
                email: newEmail || undefined
            });

            if (res.success) {
                setIsAddMemberOpen(false);
                setNewName("");
                setNewPhone("");
                setNewEmail("");
                router.refresh();
            } else {
                setError(res.error || "Failed to register member");
            }
        });
    };

    const getInitials = (name: string) => {
        return name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2);
    };

    return (
        <div className="p-8">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Members</h2>
                    <p className="text-gray-400">Customer loyalty program database</p>
                </div>
                <div className="flex gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                        <input
                            type="text"
                            placeholder="Search member by ID or name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-[#1a1a20] border border-white/10 rounded-full pl-10 pr-4 py-3 text-white focus:outline-none focus:border-violet-500 w-80"
                        />
                    </div>
                    <button
                        onClick={() => setIsAddMemberOpen(true)}
                        className="bg-violet-600 hover:bg-violet-700 text-white p-3 rounded-full transition-colors flex items-center justify-center shadow-lg shadow-violet-600/20"
                    >
                        <UserPlus size={20} />
                    </button>
                </div>
            </header>

            <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#111116]">
                <table className="w-full text-left">
                    <thead className="bg-[#1a1a20] text-gray-400 font-medium uppercase text-xs tracking-wider">
                        <tr>
                            <th className="p-6">Member Info</th>
                            <th className="p-6">Tier</th>
                            <th className="p-6">Points</th>
                            <th className="p-6">Registered</th>
                            <th className="p-6 text-right">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredMembers.map((member) => (
                            <tr key={member.id} className="hover:bg-white/5 transition-colors">
                                <td className="p-6">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white font-bold text-xs">
                                            {getInitials(member.name)}
                                        </div>
                                        <div>
                                            <div className="text-white font-bold">{member.name}</div>
                                            <div className="text-gray-500 text-xs flex items-center gap-1">
                                                <Phone size={12} /> {member.phone}
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td className="p-6">
                                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${member.tier === 'Gold' ? 'bg-yellow-500/20 text-yellow-500' :
                                        member.tier === 'Platinum' ? 'bg-cyan-500/20 text-cyan-500' :
                                            'bg-gray-500/20 text-gray-400'
                                        }`}>
                                        <Award size={14} /> {member.tier}
                                    </div>
                                </td>
                                <td className="p-6">
                                    <div className="text-white font-mono">{member.points.toLocaleString('id-ID')} pts</div>
                                </td>
                                <td className="p-6 text-gray-400 text-sm">
                                    {new Date(member.createdAt).toLocaleDateString('id-ID')}
                                </td>
                                <td className="p-6 text-right">
                                    <button className="text-violet-400 hover:text-white text-sm font-medium">History</button>
                                </td>
                            </tr>
                        ))}
                        {filteredMembers.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-20 text-center text-gray-500">
                                    No members found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal
                isOpen={isAddMemberOpen}
                onClose={() => setIsAddMemberOpen(false)}
                title="Register New Member"
            >
                <form className="space-y-4" onSubmit={handleRegister}>
                    {error && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl">{error}</div>}

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Full Name</label>
                        <input
                            type="text"
                            value={newName}
                            onChange={e => setNewName(e.target.value)}
                            placeholder="e.g. Budi Santoso"
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Phone Number</label>
                        <input
                            type="tel"
                            value={newPhone}
                            onChange={e => setNewPhone(e.target.value)}
                            placeholder="e.g. 08123456789"
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Email (Optional)</label>
                        <input
                            type="email"
                            value={newEmail}
                            onChange={e => setNewEmail(e.target.value)}
                            placeholder="customer@email.com"
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddMemberOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors">Cancel</button>
                        <button
                            type="submit"
                            disabled={isPending}
                            className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-violet-600/20 disabled:opacity-50"
                        >
                            {isPending ? "Registering..." : "Register"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
