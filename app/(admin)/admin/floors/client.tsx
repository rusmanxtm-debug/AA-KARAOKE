"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Edit2, Layers, Building2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { addFloor, deleteFloor, updateFloor } from "@/app/actions/floors";
import { useRouter } from "next/navigation";

export default function FloorsClient({ initialFloors, branches = [] }: { initialFloors: any[], branches?: any[] }) {
    const [floors, setFloors] = useState(initialFloors);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingFloor, setEditingFloor] = useState<any>(null);

    // Form
    const [name, setName] = useState("");
    const [level, setLevel] = useState(1);
    const [branchId, setBranchId] = useState<string>("");

    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const openAddModal = () => {
        setEditingFloor(null);
        setName("");
        setLevel(floors.length + 1);
        setBranchId("");
        setIsModalOpen(true);
    };

    const openEditModal = (floor: any) => {
        setEditingFloor(floor);
        setName(floor.name);
        setLevel(floor.level);
        setBranchId(floor.branchId?.toString() || "");
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const data = {
                name,
                level: Number(level),
                branchId: branchId ? Number(branchId) : null
            };
            if (editingFloor) {
                await updateFloor(editingFloor.id, data);
            } else {
                await addFloor(data);
            }
            setIsModalOpen(false);
            router.refresh();
        });
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Delete this floor? Make sure it has no rooms assigned.")) return;
        startTransition(async () => {
            const result = await deleteFloor(id);
            if (!result.success) {
                alert(result.error);
            }
            router.refresh();
        });
    };

    if (initialFloors !== floors) setFloors(initialFloors);

    return (
        <div className="space-y-6">
            <header className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white">Floor Management</h2>
                    <p className="text-gray-400">Manage building floors and levels</p>
                </div>
                <button
                    onClick={openAddModal}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold flex items-center gap-2"
                >
                    <Plus size={18} /> Add Floor
                </button>
            </header>

            <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 text-xs uppercase font-bold">
                        <tr>
                            <th className="px-6 py-4">Level</th>
                            <th className="px-6 py-4">Name</th>
                            <th className="px-6 py-4">Branch</th>
                            <th className="px-6 py-4">Rooms/Tables</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {floors.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-10 text-center text-gray-500">
                                    <Layers size={48} className="mx-auto mb-2 opacity-20" />
                                    No floors found
                                </td>
                            </tr>
                        ) : (
                            floors.map((floor: any) => (
                                <tr key={floor.id} className="hover:bg-white/5 transition-colors">
                                    <td className="px-6 py-4 text-gray-400">Level {floor.level}</td>
                                    <td className="px-6 py-4 font-bold text-white">{floor.name}</td>
                                    <td className="px-6 py-4">
                                        {floor.branch ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                <Building2 size={12} />
                                                {floor.branch.name}
                                            </span>
                                        ) : (
                                            <span className="text-gray-600 italic text-sm">Global</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-gray-400">
                                        {floor.rooms?.length || 0} items
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-2">
                                        <button
                                            onClick={() => openEditModal(floor)}
                                            className="p-2 bg-white/5 hover:bg-blue-500/20 hover:text-blue-500 rounded-lg transition-colors"
                                        >
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(floor.id)}
                                            className="p-2 bg-white/5 hover:bg-red-500/20 hover:text-red-500 rounded-lg transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingFloor ? "Edit Floor" : "Add New Floor"}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Floor Name</label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. Lantai 1"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Level Number</label>
                            <input
                                type="number"
                                required
                                value={level}
                                onChange={(e) => setLevel(Number(e.target.value))}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                            <p className="text-xs text-gray-500">Used for sorting (1, 2, 3...)</p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400 flex items-center gap-1.5">
                                <Building2 size={14} className="text-violet-400" /> Branch
                            </label>
                            <select
                                value={branchId}
                                onChange={(e) => setBranchId(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="">Global (Semua Cabang)</option>
                                {branches.map((b: any) => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                            <p className="text-xs text-gray-500">Assign ke cabang tertentu</p>
                        </div>
                    </div>
                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors"
                        >
                            {isPending ? "Saving..." : "Save Floor"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
