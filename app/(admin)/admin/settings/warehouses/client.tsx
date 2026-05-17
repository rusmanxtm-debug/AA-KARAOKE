"use client";

import { Plus, Edit, Trash2, Search, Package, MapPin } from "lucide-react";
import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { createWarehouse, updateWarehouse, deleteWarehouse } from "@/app/actions/organization";
import { useRouter } from "next/navigation";

export default function WarehousesClient({ initialWarehouses, branches }: { initialWarehouses: any[], branches: any[] }) {
    const [warehouses, setWarehouses] = useState(initialWarehouses);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [deletingItem, setDeletingItem] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const filteredItems = initialWarehouses.filter(w =>
        w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (w.branch?.name && w.branch.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        const data = {
            name: formData.get("name") as string,
            branchId: Number(formData.get("branchId")),
        };

        startTransition(async () => {
            if (editingItem) {
                await updateWarehouse(editingItem.id, data);
            } else {
                await createWarehouse(data);
            }
            setIsAddOpen(false);
            setEditingItem(null);
            router.refresh();
        });
    };

    const handleDelete = async () => {
        if (!deletingItem) return;
        startTransition(async () => {
            await deleteWarehouse(deletingItem.id);
            setDeletingItem(null);
            router.refresh();
        });
    };

    return (
        <div className="max-w-6xl mx-auto">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Warehouse Management</h2>
                    <p className="text-gray-400">Manage storage locations and stock points</p>
                </div>
                <button
                    onClick={() => { setEditingItem(null); setIsAddOpen(true); }}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                >
                    <Plus size={20} /> Add Warehouse
                </button>
            </header>

            {/* Filter Bar */}
            <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 flex gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                    <input
                        type="text"
                        placeholder="Search warehouses..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 text-white rounded-lg focus:outline-none focus:border-violet-500"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Warehouse Name</th>
                            <th className="px-6 py-4">Branch</th>
                            <th className="px-6 py-4 text-center">Stats</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredItems.map((item) => (
                            <tr key={item.id} className="hover:bg-white/5 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-blue-500/10 text-blue-400">
                                            <Package size={20} />
                                        </div>
                                        <div className="font-bold text-white">{item.name}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-400">
                                    <div className="flex items-center gap-2">
                                        <MapPin size={14} />
                                        {item.branch?.name || "-"}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <div className="flex items-center justify-center gap-4 text-xs">
                                        <span className="bg-white/5 px-2 py-1 rounded-md text-gray-400">
                                            {item._count?.stocks || 0} Products
                                        </span>
                                        <span className="bg-white/5 px-2 py-1 rounded-md text-gray-400">
                                            {item._count?.users || 0} Users
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => { setEditingItem(item); setIsAddOpen(true); }}
                                            className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button
                                            onClick={() => setDeletingItem(item)}
                                            className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {filteredItems.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                                    No warehouses found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal */}
            <Modal
                isOpen={isAddOpen}
                onClose={() => { setIsAddOpen(false); setEditingItem(null); }}
                title={editingItem ? "Edit Warehouse" : "Add Warehouse"}
            >
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Warehouse Name</label>
                        <input
                            name="name"
                            type="text"
                            defaultValue={editingItem?.name}
                            placeholder="e.g. Gudang Utama"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Branch</label>
                        <select
                            name="branchId"
                            defaultValue={editingItem?.branchId || branches[0]?.id}
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            required
                        >
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-violet-600/20">
                            {isPending ? "Saving..." : (editingItem ? "Save Changes" : "Create Warehouse")}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={!!deletingItem}
                onClose={() => setDeletingItem(null)}
                title="Delete Warehouse"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-600 hover:text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            Delete warehouse <span className="font-bold text-white">{deletingItem?.name}</span>?
                            This might fail if there are stocks or users linked.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingItem(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleDelete}
                            disabled={isPending}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all"
                        >
                            {isPending ? "Deleting..." : "Delete Warehouse"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
