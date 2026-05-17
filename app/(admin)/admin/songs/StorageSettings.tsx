"use client";

import { useState, useTransition } from "react";
import { FolderPlus, Trash2, Wifi, WifiOff, HardDrive, RefreshCw, Loader2, Youtube } from "lucide-react";
import { addStorageLocation, deleteStorageLocation, scanLibrary, toggleStorageLocation } from "@/app/actions/storage";
import { updateSettings } from "@/app/actions/settings";
import DirectoryPicker from "./DirectoryPicker";

export default function StorageSettings({ locations, settings }: { locations: any[], settings?: Record<string, string> }) {
    const [isPending, startTransition] = useTransition();
    const [isScanning, setIsScanning] = useState(false);
    const [isPickerOpen, setIsPickerOpen] = useState(false);

    // Form
    const [name, setName] = useState("");
    const [path, setPath] = useState("");
    const [scanFormat, setScanFormat] = useState<"artist-title" | "title-artist">("artist-title");
    const [scanResult, setScanResult] = useState<{ added: number, errors: number } | null>(null);

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            try {
                await addStorageLocation(name, path);
                setName("");
                setPath("");
            } catch (err: any) {
                alert(err.message);
            }
        });
    };

    const handleScan = async () => {
        setIsScanning(true);
        setScanResult(null);
        try {
            const res = await scanLibrary(scanFormat);
            setScanResult({ added: res.added, errors: res.errors });
        } catch (err) {
            alert("Scan failed");
        } finally {
            setIsScanning(false);
        }
    };

    return (
        <div className="space-y-8">
            {/* YouTube Download Settings */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Youtube size={20} className="text-red-500" />
                    YouTube Download Settings
                </h3>
                <p className="text-gray-400 text-sm mb-4">
                    Pilih lokasi penyimpanan default untuk lagu YouTube yang di-download otomatis saat tamu memilih lagu dari mobile app.
                </p>
                <div className="flex gap-4 items-end">
                    <div className="flex-1 space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Default YouTube Storage</label>
                        <select
                            value={settings?.YOUTUBE_STORAGE_LOCATION_ID || ""}
                            onChange={(e) => {
                                startTransition(async () => {
                                    await updateSettings({ YOUTUBE_STORAGE_LOCATION_ID: e.target.value });
                                });
                            }}
                            disabled={isPending}
                            className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white"
                        >
                            <option value="">Default (public/songs)</option>
                            {locations.filter(l => l.isOnline).map(l => (
                                <option key={l.id} value={l.id.toString()}>{l.name} - {l.path}</option>
                            ))}
                        </select>
                    </div>
                    {isPending && <Loader2 className="animate-spin text-violet-400 mb-2" />}
                </div>
                {locations.filter(l => l.isOnline).length === 0 && (
                    <p className="text-yellow-500 text-sm mt-3">
                        ⚠️ Belum ada storage location yang aktif. Tambahkan di bawah.
                    </p>
                )}
            </div>

            {/* Storage Locations List */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <HardDrive size={20} className="text-violet-400" />
                    Storage Locations
                </h3>

                <div className="space-y-4">
                    {locations.map(loc => (
                        <div key={loc.id} className="bg-black/20 rounded-lg p-4 flex items-center justify-between border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`p-2 rounded-lg ${loc.isOnline ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                                    {loc.isOnline ? <Wifi size={20} /> : <WifiOff size={20} />}
                                </div>
                                <div>
                                    <div className="font-bold text-white">{loc.name}</div>
                                    <div className="text-sm text-gray-400 font-mono">{loc.path}</div>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => startTransition(() => toggleStorageLocation(loc.id))}
                                    className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                                    title="Toggle Online/Offline"
                                >
                                    <RefreshCw size={16} />
                                </button>
                                <button
                                    onClick={() => {
                                        if (confirm("Delete this location?")) startTransition(() => deleteStorageLocation(loc.id));
                                    }}
                                    className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>
                    ))}

                    {locations.length === 0 && (
                        <div className="text-center py-8 text-gray-500 italic">No storage locations configured</div>
                    )}
                </div>

                {/* Add New Form */}
                <form onSubmit={handleAdd} className="mt-6 pt-6 border-t border-white/10 flex gap-4 items-end">
                    <div className="flex-1 space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Location Name</label>
                        <input
                            value={name} onChange={e => setName(e.target.value)}
                            placeholder="e.g. Drive D"
                            className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white"
                            required
                        />
                    </div>
                    <div className="flex-[2] space-y-1 relative">
                        <label className="text-xs font-bold text-gray-500 uppercase">Folder Path</label>
                        <div className="flex gap-2">
                            <input
                                value={path} onChange={e => setPath(e.target.value)}
                                placeholder="e.g. /mnt/d/Karaoke"
                                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white font-mono"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setIsPickerOpen(true)}
                                className="px-3 bg-white/10 hover:bg-white/20 rounded-lg text-white font-bold whitespace-nowrap"
                            >
                                Browse...
                            </button>
                        </div>
                    </div>
                    <button
                        type="submit"
                        disabled={isPending}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 h-[42px]"
                    >
                        <FolderPlus size={18} /> Add
                    </button>
                </form>
            </div>

            {/* Scanner Section */}
            <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
                    <div>
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <RefreshCw size={20} className="text-blue-400" />
                            Library Scanner
                        </h3>
                        <p className="text-sm text-gray-400 mt-1">Pindai semua folder penyimpanan aktif untuk mencari lagu baru.</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase">Format Nama File</label>
                            <div className="flex bg-black/40 rounded-lg p-1 border border-white/10">
                                <button
                                    onClick={() => setScanFormat("artist-title")}
                                    className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${scanFormat === "artist-title" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}
                                >
                                    Artis - Judul
                                </button>
                                <button
                                    onClick={() => setScanFormat("title-artist")}
                                    className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${scanFormat === "title-artist" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}
                                >
                                    Judul - Artis
                                </button>
                            </div>
                        </div>

                        <button
                            onClick={handleScan}
                            disabled={isScanning || isPending}
                            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed h-[42px] mt-auto"
                        >
                            {isScanning ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                            {isScanning ? "Scanning..." : "Scan Now"}
                        </button>
                    </div>
                </div>

                {scanResult && (
                    <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 animate-in fade-in slide-in-from-top-2">
                        <div className="text-green-400 font-bold">Scan Completed!</div>
                        <ul className="text-sm text-gray-300 mt-1 list-disc list-inside">
                            <li>Added {scanResult.added} new songs</li>
                            <li>Encountered {scanResult.errors} errors</li>
                        </ul>
                    </div>
                )}
            </div>

            <DirectoryPicker
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
                onSelect={(selectedPath) => {
                    setPath(selectedPath);
                    setIsPickerOpen(false);
                }}
            />
        </div>
    );
}
