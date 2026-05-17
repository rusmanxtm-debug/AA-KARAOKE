"use client";

import { Plus, Edit, Trash2, Shield, Settings, User, CheckCircle, XCircle } from "lucide-react";
import { useState, useTransition } from "react";
import Modal from "@/components/ui/Modal";
import { createRole, updateRole, deleteRole } from "@/app/actions/roles";
import { useRouter } from "next/navigation";

export default function RolesManagementClient({ initialRoles }: { initialRoles: any[] }) {
    const [roles, setRoles] = useState(initialRoles);
    const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<any>(null);
    const [deletingRole, setDeletingRole] = useState<any>(null);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const data = Object.fromEntries(formData.entries());

        startTransition(async () => {
            if (editingRole) {
                await updateRole(editingRole.id, data);
            } else {
                await createRole(data);
            }
            setIsAddRoleOpen(false);
            setEditingRole(null);
            router.refresh();
        });
    };

    const handleDelete = async () => {
        if (!deletingRole) return;
        startTransition(async () => {
            try {
                await deleteRole(deletingRole.id);
                setDeletingRole(null);
                router.refresh();
            } catch (e: any) {
                alert(e.message);
            }
        });
    };

    const PermissionCheckbox = ({ name, label, defaultChecked }: { name: string, label: string, defaultChecked?: boolean }) => (
        <label className="flex items-center gap-3 p-3 rounded-lg border border-white/10 bg-[#1a1a20] hover:bg-white/5 cursor-pointer transition-colors">
            <input
                type="checkbox"
                name={name}
                defaultChecked={defaultChecked}
                className="w-5 h-5 rounded border-gray-600 text-violet-600 focus:ring-violet-600 bg-gray-700"
            />
            <span className="text-sm font-medium text-white">{label}</span>
        </label>
    );

    return (
        <div className="max-w-6xl mx-auto">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Role Management (RBAC)</h2>
                    <p className="text-gray-400">Define user roles and granular system permissions</p>
                </div>
                <button
                    onClick={() => { setEditingRole(null); setIsAddRoleOpen(true); }}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20"
                >
                    <Plus size={20} /> Add Role
                </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {initialRoles.map((role) => (
                    <div key={role.id} className="bg-[#1a1a20] rounded-xl border border-white/10 p-6 hover:border-violet-500/50 transition-colors group relative">
                        <div className="flex justify-between items-start mb-4">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${role.color || 'bg-gray-100 text-gray-700'}`}>
                                <Shield size={24} />
                            </div>
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => { setEditingRole(role); setIsAddRoleOpen(true); }}
                                    className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white"
                                >
                                    <Edit size={16} />
                                </button>
                                <button
                                    onClick={() => setDeletingRole(role)}
                                    className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>

                        <h3 className="text-xl font-bold text-white mb-1">{role.name}</h3>
                        <p className="text-sm text-gray-400 mb-4 h-10 line-clamp-2">{role.description || "No description provided."}</p>

                        <div className="flex items-center gap-2 mb-4">
                            <User size={14} className="text-gray-500" />
                            <span className="text-xs font-medium text-gray-400">{role._count?.users || 0} Users assigned</span>
                        </div>

                        <div className="space-y-2 border-t border-white/10 pt-4">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-400">Admin Access</span>
                                {role.accessAdmin ? <CheckCircle size={16} className="text-green-500" /> : <XCircle size={16} className="text-gray-600" />}
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-400">Cashier Access</span>
                                {role.accessCashier ? <CheckCircle size={16} className="text-green-500" /> : <XCircle size={16} className="text-gray-600" />}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <Modal
                isOpen={isAddRoleOpen}
                onClose={() => { setIsAddRoleOpen(false); setEditingRole(null); }}
                title={editingRole ? "Edit Role" : "Create New Role"}
            >
                <form className="space-y-6" onSubmit={handleSubmit}>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Role Name</label>
                            <input
                                name="name"
                                type="text"
                                defaultValue={editingRole?.name}
                                placeholder="e.g. Senior Supervisor"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Description</label>
                            <textarea
                                name="description"
                                defaultValue={editingRole?.description}
                                placeholder="Briefly describe what this role does..."
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors h-24 resize-none"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Visual Theme</label>
                            <select
                                name="color"
                                defaultValue={editingRole?.color || "bg-gray-100 text-gray-700"}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                <option value="bg-gray-100 text-gray-700">Gray (Default)</option>
                                <option value="bg-red-100 text-red-700">Red (Admin)</option>
                                <option value="bg-violet-100 text-violet-700">Violet (Manager)</option>
                                <option value="bg-green-100 text-green-700">Green (Cashier)</option>
                                <option value="bg-blue-100 text-blue-700">Blue (Waiter)</option>
                                <option value="bg-orange-100 text-orange-700">Orange (Kitchen)</option>
                                <option value="bg-pink-100 text-pink-700">Pink (Marketing)</option>
                            </select>
                        </div>
                    </div>

                    <div className="border-t border-white/10 pt-6">
                        <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                            <Shield size={18} className="text-violet-500" /> Core Access
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <PermissionCheckbox name="accessAdmin" label="Can Access Admin Portal" defaultChecked={editingRole?.accessAdmin} />
                            <PermissionCheckbox name="accessCashier" label="Can Access Cashier (POS)" defaultChecked={editingRole?.accessCashier} />
                        </div>
                    </div>

                    <div className="border-t border-white/10 pt-6">
                        <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                            <Settings size={18} className="text-blue-500" /> Granular Permissions
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <PermissionCheckbox name="canManageUsers" label="Manage Users" defaultChecked={editingRole?.canManageUsers} />
                            <PermissionCheckbox name="canManageRoles" label="Manage Roles (RBAC)" defaultChecked={editingRole?.canManageRoles} />
                            <PermissionCheckbox name="canManageInventory" label="Manage Inventory & Stock" defaultChecked={editingRole?.canManageInventory} />
                            <PermissionCheckbox name="canManageRooms" label="Manage Rooms & Pricing" defaultChecked={editingRole?.canManageRooms} />
                            <PermissionCheckbox name="canViewReports" label="View Financial Reports" defaultChecked={editingRole?.canViewReports} />
                            <PermissionCheckbox name="canManageSettings" label="Manage System Settings" defaultChecked={editingRole?.canManageSettings} />
                        </div>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddRoleOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-violet-600/20">
                            {isPending ? "Saving..." : (editingRole ? "Save Changes" : "Create Role")}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
