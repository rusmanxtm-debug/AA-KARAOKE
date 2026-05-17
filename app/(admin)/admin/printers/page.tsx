"use client";

import { Printer, Settings, Check, X, Trash2, Plus, Edit2, Zap, Loader2 } from "lucide-react";
import { useState, useEffect, useTransition } from "react";
import { getPrinters, savePrinter, deletePrinter, testPrint } from "@/app/actions/printers";

// Use the Printer model from Prisma
type PrinterModel = {
    id: number;
    name: string;
    ipAddress: string;
    type: string;
    categories: string; // Stored as comma-separated or JSON string
};

const CATEGORY_OPTIONS = [
    { id: "FOOD", name: "Food", description: "Main dishes, snacks" },
    { id: "BEVERAGE", name: "Beverage", description: "Drinks" },
    { id: "CIGARETTE", name: "Cigarette", description: "Tobacco" },
    { id: "OTHER", name: "Other", description: "Services/Items" }
];

export default function PrintConfigPage() {
    const [printers, setPrinters] = useState<PrinterModel[]>([]);
    const [isPending, startTransition] = useTransition();
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState({ name: "", ipAddress: "", type: "THERMAL", categories: [] as string[] });
    const [testingId, setTestingId] = useState<number | null>(null);
    const [testResult, setTestResult] = useState<{ id: number; success: boolean; message: string } | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        fetchPrinters();
    }, []);

    const fetchPrinters = async () => {
        const data = await getPrinters();
        setPrinters(data);
    };

    const handleEdit = (printer?: PrinterModel) => {
        if (printer) {
            setEditingId(printer.id);
            setEditForm({
                name: printer.name,
                ipAddress: printer.ipAddress,
                type: printer.type,
                categories: printer.categories ? printer.categories.split(',').filter(Boolean) : []
            });
        } else {
            setEditingId(null);
            setEditForm({ name: "", ipAddress: "192.168.1.x", type: "THERMAL", categories: [] });
        }
        setIsModalOpen(true);
    };

    const handleSave = async () => {
        startTransition(async () => {
            await savePrinter(editingId, {
                ...editForm,
                categories: editForm.categories.join(',')
            });
            setIsModalOpen(false);
            fetchPrinters();
        });
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Delete this printer?")) return;
        startTransition(async () => {
            await deletePrinter(id);
            fetchPrinters();
        });
    };

    const toggleCategory = (catId: string) => {
        setEditForm(prev => {
            const exists = prev.categories.includes(catId);
            return {
                ...prev,
                categories: exists
                    ? prev.categories.filter(c => c !== catId)
                    : [...prev.categories, catId]
            };
        });
    };

    const handleTestPrint = async (printer: PrinterModel) => {
        setTestingId(printer.id);
        setTestResult(null);
        try {
            const result = await testPrint(printer.id);
            setTestResult({ id: printer.id, ...result });
            // Auto-clear result after 5 seconds
            setTimeout(() => setTestResult(null), 5000);
        } catch (e: any) {
            setTestResult({ id: printer.id, success: false, message: e.message || "Unknown error" });
        } finally {
            setTestingId(null);
        }
    };

    return (
        <div className="max-w-5xl mx-auto p-6">
            <header className="mb-8 flex justify-between items-end">
                <div>
                    <h2 className="text-3xl font-bold text-white">Print Configuration</h2>
                    <p className="text-gray-400">Manage network printers and routing</p>
                </div>
                <button
                    onClick={() => handleEdit()}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors"
                >
                    <Plus size={18} /> Add Printer
                </button>
            </header>

            {/* Info Banner */}
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 mb-6 flex items-start gap-3">
                <Printer className="text-blue-400 flex-shrink-0 mt-0.5" size={20} />
                <div>
                    <div className="font-bold text-blue-400">Network Printing</div>
                    <div className="text-blue-400/80 text-sm">Ensure printers are connected to the same network as the server and have static IP addresses. Port 9100 is used by default.</div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {printers.map(printer => (
                    <div key={printer.id} className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden hover:border-violet-500/50 transition-all">
                        <div className="p-5">
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-gray-400">
                                        <Printer size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white text-lg">{printer.name}</h3>
                                        <div className="text-sm text-gray-400 font-mono">{printer.ipAddress}</div>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleTestPrint(printer)}
                                        disabled={testingId === printer.id}
                                        className="p-2 hover:bg-yellow-500/10 rounded-lg text-gray-400 hover:text-yellow-400 disabled:opacity-50"
                                        title="Test Print"
                                    >
                                        {testingId === printer.id ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                                    </button>
                                    <button onClick={() => handleEdit(printer)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white"><Edit2 size={16} /></button>
                                    <button onClick={() => handleDelete(printer.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-gray-400 hover:text-red-500"><Trash2 size={16} /></button>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <div className="text-xs font-bold text-gray-500 uppercase mb-1">Assigned Categories</div>
                                    <div className="flex flex-wrap gap-2">
                                        {printer.categories ? printer.categories.split(',').filter(Boolean).map(cat => (
                                            <span key={cat} className={`px-2 py-1 rounded text-xs font-bold border ${cat === "FOOD" ? "bg-orange-500/10 text-orange-500 border-orange-500/20" :
                                                cat === "BEVERAGE" ? "bg-blue-500/10 text-blue-500 border-blue-500/20" :
                                                    "bg-white/5 text-gray-400 border-white/5"
                                                }`}>
                                                {CATEGORY_OPTIONS.find(c => c.id === cat)?.name || cat}
                                            </span>
                                        )) : <span className="text-xs text-gray-600 italic">No categories assigned</span>}
                                    </div>
                                </div>

                                {/* Test Result Toast */}
                                {testResult && testResult.id === printer.id && (
                                    <div className={`mt-3 p-3 rounded-lg text-sm font-medium flex items-center gap-2 ${testResult.success ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                        {testResult.success ? <Check size={16} /> : <X size={16} />}
                                        {testResult.message}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {printers.length === 0 && (
                    <div className="col-span-full py-12 text-center text-gray-500 bg-white/5 rounded-xl border border-white/5 border-dashed">
                        <Printer size={48} className="mx-auto mb-4 opacity-20" />
                        <p>No printers configured yet.</p>
                    </div>
                )}
            </div>

            {/* Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1a1a20] w-full max-w-lg rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
                        <div className="p-6 border-b border-white/10 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-white">{editingId ? 'Edit Printer' : 'Add New Printer'}</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white"><X size={24} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-400 mb-2">Printer Name</label>
                                <input
                                    value={editForm.name}
                                    onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                    placeholder="e.g. Kitchen Printer"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-400 mb-2">IP Address</label>
                                <input
                                    value={editForm.ipAddress}
                                    onChange={e => setEditForm({ ...editForm, ipAddress: e.target.value })}
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 font-mono"
                                    placeholder="e.g. 192.168.1.200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-400 mb-2">Assigned Categories</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {CATEGORY_OPTIONS.map(cat => (
                                        <button
                                            key={cat.id}
                                            onClick={() => toggleCategory(cat.id)}
                                            className={`p-3 rounded-xl border text-left transition-all ${editForm.categories.includes(cat.id)
                                                ? 'bg-violet-600 border-violet-500 text-white'
                                                : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
                                                }`}
                                        >
                                            <div className="font-bold text-sm">{cat.name}</div>
                                            <div className="text-[10px] opacity-70 truncate">{cat.description}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-white/10 bg-black/20 flex justify-end gap-3">
                            <button onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-bold text-gray-400 hover:bg-white/5">Cancel</button>
                            <button
                                onClick={handleSave}
                                disabled={isPending || !editForm.name || !editForm.ipAddress}
                                className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
                            >
                                {isPending ? 'Saving...' : 'Save Configuration'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
