"use client";

import { Plus, Edit, Trash2, Search, Shield, User, Settings as SettingsIcon, Building2, Warehouse } from "lucide-react";
import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { createUser, updateUser, deleteUser } from "@/app/actions/users";
import { useRouter } from "next/navigation";

export default function UsersManagementClient({ initialUsers, availableRoles, branches, warehouses }: { initialUsers: any[], availableRoles: any[], branches?: any[], warehouses?: any[] }) {
    const [users, setUsers] = useState(initialUsers);
    const [isAddUserOpen, setIsAddUserOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<any>(null);
    const [deletingUser, setDeletingUser] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterRole, setFilterRole] = useState("all");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const filteredUsers = initialUsers.filter(u => {
        const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) || u.username.toLowerCase().includes(searchQuery.toLowerCase());
        const userRoleId = u.roleId ? u.roleId.toString() : "legacy";
        const matchesRole = filterRole === "all" || userRoleId === filterRole;
        return matchesSearch && matchesRole;
    });

    const getRoleInfo = (user: any) => {
        if (user.roleId) {
            const role = availableRoles.find(r => r.id === user.roleId);
            if (role) return role;
        }
        // Fallback or Legacy
        return {
            name: user.role || "Unknown",
            color: "bg-gray-100 text-gray-500",
            icon: "User"
        };
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        const selectedRoleId = Number(formData.get("roleId"));
        const selectedRole = availableRoles.find(r => r.id === selectedRoleId);

        const branchVal = formData.get("branchId") as string;
        const warehouseVal = formData.get("warehouseId") as string;

        const data = {
            name: formData.get("name") as string,
            username: formData.get("username") as string,
            password: formData.get("password") as string,
            roleId: selectedRoleId,
            // Fallback string for legacy systems if they still check 'role' string
            role: selectedRole?.name || "CASHIER",
            pin: formData.get("pin") as string,
            branchId: branchVal ? Number(branchVal) : null,
            warehouseId: warehouseVal ? Number(warehouseVal) : null
        };

        startTransition(async () => {
            if (editingUser) {
                await updateUser(editingUser.id, data);
            } else {
                await createUser(data);
            }
            setIsAddUserOpen(false);
            setEditingUser(null);
            router.refresh();
        });
    };

    const handleDelete = async () => {
        if (!deletingUser) return;
        startTransition(async () => {
            await deleteUser(deletingUser.id);
            setDeletingUser(null);
            router.refresh();
        });
    };

    return (
        <div className="max-w-6xl mx-auto">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">User Management</h2>
                    <p className="text-gray-400">Manage staff accounts and assign dynamic roles</p>
                </div>
                <button
                    onClick={() => { setEditingUser(null); setIsAddUserOpen(true); }}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                >
                    <Plus size={20} /> Add User
                </button>
            </header>

            {/* Filter Bar */}
            <div className="bg-[#1a1a20] p-4 rounded-xl border border-white/10 shadow-sm mb-6 flex gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
                    <input
                        type="text"
                        placeholder="Search by name or username..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-[#111116] border border-white/10 text-white rounded-lg focus:outline-none focus:border-violet-500"
                    />
                </div>
                <select
                    value={filterRole}
                    onChange={(e) => setFilterRole(e.target.value)}
                    className="px-4 py-2 border border-white/10 rounded-lg bg-[#111116] text-white focus:outline-none focus:border-violet-500"
                >
                    <option value="all">All Roles</option>
                    {availableRoles.map(role => (
                        <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                </select>
            </div>

            {/* Users Table */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 shadow-sm overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="px-6 py-4">User</th>
                            <th className="px-6 py-4">Role</th>
                            <th className="px-6 py-4">Branch</th>
                            <th className="px-6 py-4">Station PIN</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredUsers.map((user) => {
                            const roleInfo = getRoleInfo(user);
                            const roleColor = roleInfo.color || "bg-gray-100 text-gray-700";

                            return (
                                <tr key={user.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-gray-800`}>
                                                <User size={18} className="text-gray-400" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-white">{user.name}</div>
                                                <div className="text-sm text-gray-500">@{user.username}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold border border-white/5 ${roleColor.replace('bg-', 'bg-opacity-10 bg-').replace('text-', 'text-opacity-90 text-')}`}>
                                            {roleInfo.name}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        {user.branchId ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                <Building2 size={10} />
                                                {branches?.find((b: any) => b.id === user.branchId)?.name || `Branch #${user.branchId}`}
                                            </span>
                                        ) : (
                                            <span className="text-gray-600 italic text-xs">Global</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 font-mono text-gray-400">
                                        {user.pin ? '••••' : '-'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => { setEditingUser(user); setIsAddUserOpen(true); }}
                                                className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                            >
                                                <Edit size={16} />
                                            </button>
                                            <button
                                                onClick={() => setDeletingUser(user)}
                                                className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Add/Edit User Modal */}
            <Modal
                isOpen={isAddUserOpen}
                onClose={() => { setIsAddUserOpen(false); setEditingUser(null); }}
                title={editingUser ? "Edit User" : "Add New User"}
            >
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Full Name</label>
                            <input
                                name="name"
                                type="text"
                                defaultValue={editingUser?.name}
                                placeholder="Enter full name"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Username</label>
                            <input
                                name="username"
                                type="text"
                                defaultValue={editingUser?.username}
                                placeholder="Enter username"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                            />
                        </div>
                    </div>

                    {/* Role & PIN Row */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Role</label>
                            <select
                                name="roleId"
                                defaultValue={editingUser?.roleId || (availableRoles[0]?.id)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                {availableRoles.map(role => (
                                    <option key={role.id} value={role.id}>{role.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Station PIN</label>
                            <input
                                name="pin"
                                type="text"
                                maxLength={6}
                                defaultValue={editingUser?.pin}
                                placeholder="e.g 123456"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white font-mono focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                    </div>

                    {/* Branch & Warehouse Row */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Assigned Branch</label>
                            <select
                                name="branchId"
                                defaultValue={editingUser?.branchId || ""}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                <option value="">Global / All Branches</option>
                                {branches?.map((b: any) => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Assigned Warehouse</label>
                            <select
                                name="warehouseId"
                                defaultValue={editingUser?.warehouseId || ""}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                <option value="">No Specific Warehouse</option>
                                {warehouses?.map((w: any) => (
                                    <option key={w.id} value={w.id}>{w.name} ({w.branch?.name})</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    {!editingUser && (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Password</label>
                                <input name="password" type="password" placeholder="Enter password" className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" required />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Confirm Password</label>
                                <input type="password" placeholder="Confirm password" className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" required />
                            </div>
                        </div>
                    )}

                    {editingUser && (
                        <>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">New Password (Optional)</label>
                                    <input name="password" type="password" placeholder="New password" className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors" />
                                </div>
                            </div>
                            <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg flex gap-3 items-start">
                                <Shield className="text-yellow-500 mt-0.5" size={16} />
                                <div className="text-xs text-yellow-400">
                                    <strong>Secure Edit:</strong> Leave password fields empty to keep the existing password.
                                </div>
                            </div>
                        </>
                    )}

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddUserOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-violet-600/20">
                            {isPending ? "Saving..." : (editingUser ? "Save Changes" : "Create User")}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={!!deletingUser}
                onClose={() => setDeletingUser(null)}
                title="Delete User"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto text-red-600 hover:text-red-500">
                        <Trash2 size={32} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Are you sure?</h3>
                        <p className="text-gray-400 mt-1">
                            You are about to delete user <span className="font-bold text-white">@{deletingUser?.username}</span>.
                            This action cannot be undone.
                        </p>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button
                            onClick={() => setDeletingUser(null)}
                            className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleDelete}
                            disabled={isPending}
                            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold disabled:opacity-50 transition-all"
                        >
                            {isPending ? "Deleting..." : "Delete User"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
