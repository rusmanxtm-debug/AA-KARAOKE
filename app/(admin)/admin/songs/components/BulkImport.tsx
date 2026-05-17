"use client";

import { useState, useTransition } from "react";
import { scanDirectory, bulkAddSongs } from "@/app/actions/songs";
import { FolderSearch, Save, RefreshCw, FileVideo, AlertCircle, CheckCircle } from "lucide-react";

interface BulkImportProps {
    categories: any[];
    locations: any[];
}

export default function BulkImport({ categories, locations }: BulkImportProps) {
    const [files, setFiles] = useState<any[]>([]);
    const [scanned, setScanned] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [formatMode, setFormatMode] = useState<"artist-title" | "title-artist">("artist-title");
    const [selectedCategory, setSelectedCategory] = useState(categories.length > 0 ? categories[0].code : "ID");
    const [selectedLocation, setSelectedLocation] = useState<string>(""); // Empty string = Default (Public)
    const [statusMessage, setStatusMessage] = useState("");

    const handleScan = () => {
        startTransition(async () => {
            setFiles([]);
            setScanned(false);
            setStatusMessage("");

            const res = await scanDirectory();
            if (res.error) {
                setStatusMessage(`Error: ${res.error}`);
            } else {
                // Apply parsing based on current mode
                const parsed = res.files.map((f: any) => parseFilename(f.filename, formatMode, f.relativePath));
                setFiles(parsed);
                setScanned(true);
                if (parsed.length === 0) setStatusMessage("No new media files found in /public/songs");
            }
        });
    };

    const parseFilename = (filename: string, mode: "artist-title" | "title-artist", relativePath: string) => {
        const name = filename.replace(/\.[^/.]+$/, ""); // remove extension
        const parts = name.split('-').map(s => s.trim());

        let artist = "Unknown";
        let title = name;

        if (parts.length >= 2) {
            if (mode === "artist-title") {
                artist = parts[0];
                title = parts.slice(1).join(" - ");
            } else {
                title = parts[0];
                artist = parts.slice(1).join(" - ");
            }
        }

        return { filename, relativePath, title, artist, selected: true };
    };

    const reparseFiles = (mode: "artist-title" | "title-artist") => {
        setFormatMode(mode);
        setFiles(prev => prev.map(f => parseFilename(f.filename, mode, f.relativePath)));
    };

    const toggleSelection = (index: number) => {
        setFiles(prev => {
            const copy = [...prev];
            copy[index].selected = !copy[index].selected;
            return copy;
        });
    };

    const toggleAll = (checked: boolean) => {
        setFiles(prev => prev.map(f => ({ ...f, selected: checked })));
    };

    const handleImport = async () => {
        const targetName = selectedLocation
            ? locations.find(l => l.id.toString() === selectedLocation)?.name || 'Storage'
            : 'public/songs';

        if (!confirm(`Import ${files.filter(f => f.selected).length} songs to "${targetName}"?`)) return;

        startTransition(async () => {
            const toImport = files.filter(f => f.selected).map(f => ({
                title: f.title,
                artist: f.artist,
                fileUrl: f.relativePath,
                language: selectedCategory,
                genre: ""
            }));

            // Convert selectedLocation to number if present
            const targetId = selectedLocation ? parseInt(selectedLocation) : undefined;

            const res = await bulkAddSongs(toImport, targetId);
            if (res.success) {
                let message = `Successfully imported ${res.count} songs!`;
                if (targetId) {
                    message += `\nFiles have been moved to: ${targetName}`;
                }
                if (res.errors && res.errors > 0) {
                    message += `\n\n${res.errors} file(s) had errors (kept in original location).`;
                }
                alert(message);
                setFiles([]);
                setScanned(false);
                setStatusMessage(`Imported ${res.count} songs${targetId ? ` and moved to ${targetName}` : ''}.`);
            } else {
                alert("Import failed: " + res.error);
            }
        });
    };

    const selectedCount = files.filter(f => f.selected).length;

    return (
        <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6 space-y-6">
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-xl font-bold text-white mb-2">Bulk Import Songs</h3>
                    <p className="text-gray-400 text-sm">
                        Scan the <code className="bg-white/10 px-1 rounded text-violet-300">public/songs</code> folder on the server for new .mp4/.mp3/.mpg files.
                    </p>
                </div>
                <button
                    onClick={handleScan}
                    disabled={isPending}
                    className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all disabled:opacity-50"
                >
                    {isPending && !scanned ? <RefreshCw className="animate-spin" size={20} /> : <FolderSearch size={20} />}
                    Scan Directory
                </button>
            </div>

            {statusMessage && (
                <div className="p-4 bg-white/5 border border-white/10 rounded-lg text-gray-300 text-sm">
                    {statusMessage}
                </div>
            )}

            {scanned && files.length > 0 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-4">
                    {/* Controls */}
                    <div className="flex flex-wrap gap-4 items-end bg-black/20 p-4 rounded-xl border border-white/5">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase">Naming Format</label>
                            <div className="flex bg-black/40 rounded-lg p-1 border border-white/10">
                                <button
                                    onClick={() => reparseFiles("artist-title")}
                                    className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${formatMode === "artist-title" ? "bg-violet-600 text-white" : "text-gray-400 hover:text-white"}`}
                                >
                                    Artist - Title.mp4
                                </button>
                                <button
                                    onClick={() => reparseFiles("title-artist")}
                                    className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${formatMode === "title-artist" ? "bg-violet-600 text-white" : "text-gray-400 hover:text-white"}`}
                                >
                                    Title - Artist.mp4
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase">Default Category</label>
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 min-w-[150px]"
                            >
                                {categories.map(c => (
                                    <option key={c.id} value={c.code}>{c.name} ({c.code})</option>
                                ))}
                                {categories.length === 0 && <option value="ID">Indonesian</option>}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase">Target Storage</label>
                            <select
                                value={selectedLocation}
                                onChange={(e) => setSelectedLocation(e.target.value)}
                                className="bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 min-w-[200px]"
                            >
                                <option value="">Do Not Move (Keep in /public)</option>
                                {locations.map(l => (
                                    <option key={l.id} value={l.id}>{l.name} ({l.isOnline ? 'Online' : 'Offline'})</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex-1"></div>

                        <div className="text-right">
                            <div className="text-xs text-gray-500 mb-1">{selectedCount} files selected</div>
                            <button
                                onClick={handleImport}
                                disabled={selectedCount === 0 || isPending}
                                className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold flex items-center gap-2 transition-all disabled:opacity-50"
                            >
                                {isPending ? <RefreshCw className="animate-spin" size={18} /> : <Save size={18} />}
                                Import Selected
                            </button>
                        </div>
                    </div>

                    {/* Table */}
                    <div className="border border-white/10 rounded-xl overflow-hidden max-h-[500px] overflow-y-auto custom-scrollbar">
                        <table className="w-full text-left">
                            <thead className="bg-[#111116] text-gray-400 text-xs uppercase font-bold sticky top-0 z-10">
                                <tr>
                                    <th className="px-4 py-3 w-10">
                                        <input
                                            type="checkbox"
                                            checked={selectedCount === files.length && files.length > 0}
                                            onChange={(e) => toggleAll(e.target.checked)}
                                            className="rounded border-white/20 bg-white/5"
                                        />
                                    </th>
                                    <th className="px-4 py-3">Filename</th>
                                    <th className="px-4 py-3 text-violet-400">Detected Artist</th>
                                    <th className="px-4 py-3 text-green-400">Detected Title</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 bg-[#1a1a20]">
                                {files.map((file, i) => (
                                    <tr key={i} className={`hover:bg-white/5 ${!file.selected && 'opacity-50'}`}>
                                        <td className="px-4 py-3">
                                            <input
                                                type="checkbox"
                                                checked={file.selected}
                                                onChange={() => toggleSelection(i)}
                                                className="rounded border-white/20 bg-white/5"
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-xs text-gray-400 font-mono truncate max-w-[200px]" title={file.filename}>
                                            {file.filename}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-white font-medium">
                                            <input
                                                type="text"
                                                value={file.artist}
                                                onChange={(e) => {
                                                    const newFiles = [...files];
                                                    newFiles[i].artist = e.target.value;
                                                    setFiles(newFiles);
                                                }}
                                                className="bg-transparent border-b border-transparent focus:border-violet-500 focus:outline-none w-full"
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-sm text-white font-medium">
                                            <input
                                                type="text"
                                                value={file.title}
                                                onChange={(e) => {
                                                    const newFiles = [...files];
                                                    newFiles[i].title = e.target.value;
                                                    setFiles(newFiles);
                                                }}
                                                className="bg-transparent border-b border-transparent focus:border-green-500 focus:outline-none w-full"
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
