"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { Search, Plus, Trash2, Music2, Globe, Edit2, CheckCircle, AlertTriangle, RefreshCw, Filter, CheckSquare, Square, ChevronLeft, ChevronRight } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { addSong, deleteSong, addCategory, deleteCategory, updateSong, bulkDeleteSongs, verifySongFiles, syncAllToMeilisearch } from "@/app/actions/songs";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

import StorageSettings from "./StorageSettings";
import BulkImport from "./components/BulkImport";
import YoutubeImport from "./components/YoutubeImport";

type Pagination = { total: number; page: number; pageSize: number; totalPages: number };

export default function SongsClient({
    initialSongs,
    locations,
    categories = [],
    settings = {},
    pagination
}: {
    initialSongs: any[];
    locations: any[];
    categories: any[];
    settings?: Record<string, string>;
    pagination?: Pagination;
}) {
    const [activeTab, setActiveTab] = useState("library");
    // Server drives the data — no local filter state
    const songs = initialSongs;
    const [isAddSongOpen, setIsAddSongOpen] = useState(false);
    const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
    const [editingSong, setEditingSong] = useState<any>(null);
    const [selectedSongs, setSelectedSongs] = useState<number[]>([]);

    // Form State for Song
    const [title, setTitle] = useState("");
    const [artist, setArtist] = useState("");
    const [fileUrl, setFileUrl] = useState("");
    const [language, setLanguage] = useState(categories.length > 0 ? categories[0].code : "ID");

    // Form State for Category
    const [catName, setCatName] = useState("");
    const [catCode, setCatCode] = useState("");

    // URL-driven search state (debounced)
    const [searchInput, setSearchInput] = useState("");

    const [isPending, startTransition] = useTransition();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Push filter changes to URL so server re-fetches
    const updateFilter = useCallback((key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value && value !== "ALL" && value !== "") {
            params.set(key, value);
        } else {
            params.delete(key);
        }
        params.delete("page"); // reset to page 1 on filter change
        router.push(`${pathname}?${params.toString()}`);
    }, [searchParams, pathname, router]);

    // Debounce search input
    useEffect(() => {
        const t = setTimeout(() => updateFilter("q", searchInput), 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    const goToPage = (p: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", String(p));
        router.push(`${pathname}?${params.toString()}`);
    };

    const handleAddSong = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            await addSong({ title, artist, language, genre: "", fileUrl });
            setIsAddSongOpen(false);
            resetSongForm();
            router.refresh();
        });
    }

    const handleUpdateSong = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingSong) return;
        startTransition(async () => {
            await updateSong(editingSong.id, { title, artist, language, fileUrl });
            setEditingSong(null);
            resetSongForm();
            router.refresh();
        });
    }

    const resetSongForm = () => {
        setTitle("");
        setArtist("");
        setFileUrl("");
        setLanguage(categories.length > 0 ? categories[0].code : "ID");
    }

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            await addCategory({ name: catName, code: catCode.toUpperCase() });
            setIsAddCategoryOpen(false);
            setCatName("");
            setCatCode("");
            router.refresh();
        });
    }

    const handleDeleteSong = async (id: number) => {
        if (!confirm("Are you sure you want to delete this song?")) return;
        startTransition(async () => {
            await deleteSong(id);
            router.refresh();
        });
    }

    const handleBulkDelete = async () => {
        if (!confirm(`Delete ${selectedSongs.length} selected songs?`)) return;
        startTransition(async () => {
            await bulkDeleteSongs(selectedSongs);
            setSelectedSongs([]);
            router.refresh();
        });
    }

    const handleVerifyFiles = async () => {
        startTransition(async () => {
            const res = await verifySongFiles();
            alert(`Verifikasi selesai. ${res.updated} status lagu diperbarui.`);
            router.refresh();
        });
    }

    const handleSyncMeilisearch = async () => {
        if (!confirm("This will push all active songs from the database to the fast search engine. It may take a few seconds. Continue?")) return;
        startTransition(async () => {
            const res = await syncAllToMeilisearch();
            if (res.success) {
                alert(`Successfully synchronized ${res.count} songs to the fast search engine! Your controllers are now fully up to date.`);
            } else {
                alert(`Failed to sync to search engine: ${res.error}`);
            }
        });
    }

    const handleDeleteCategory = async (id: number) => {
        if (!confirm("Are you sure you want to delete this category?")) return;
        startTransition(async () => {
            await deleteCategory(id);
            router.refresh();
        });
    }

    const toggleSelectAll = () => {
        if (selectedSongs.length === songs.length) {
            setSelectedSongs([]);
        } else {
            setSelectedSongs(songs.map((s: any) => s.id));
        }
    }

    const toggleSelect = (id: number) => {
        setSelectedSongs(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    }

    const openEdit = (song: any) => {
        setEditingSong(song);
        setTitle(song.title);
        setArtist(song.artist);
        setFileUrl(song.fileUrl);
        setLanguage(song.language);
    }

    // Clear selection when page changes (server-driven data)
    useEffect(() => { setSelectedSongs([]); }, [initialSongs]);

    return (
        <div className="space-y-6">
            <header className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white">Song Library</h2>
                    <p className="text-gray-400">Manage karaoke songs database</p>
                </div>
                {activeTab === 'library' && (
                    <button
                        onClick={() => setIsAddSongOpen(true)}
                        className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold flex items-center gap-2"
                    >
                        <Plus size={18} /> Add New Song
                    </button>
                )}
                {activeTab === 'categories' && (
                    <button
                        onClick={() => setIsAddCategoryOpen(true)}
                        className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold flex items-center gap-2"
                    >
                        <Plus size={18} /> Add Category
                    </button>
                )}
            </header>

            {/* Tabs */}
            <div className="flex gap-4 border-b border-white/10">
                <button
                    onClick={() => setActiveTab('library')}
                    className={`pb-4 px-2 font-bold transition-colors relative ${activeTab === 'library' ? 'text-violet-400' : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Library
                    {activeTab === 'library' && (
                        <div className="absolute bottom-0 left-0 w-full h-0.5 bg-violet-400 rounded-t-full" />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('categories')}
                    className={`pb-4 px-2 font-bold transition-colors relative ${activeTab === 'categories' ? 'text-violet-400' : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Categories
                    {activeTab === 'categories' && (
                        <div className="absolute bottom-0 left-0 w-full h-0.5 bg-violet-400 rounded-t-full" />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('storage')}
                    className={`pb-4 px-2 font-bold transition-colors relative ${activeTab === 'storage' ? 'text-violet-400' : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Storage Settings
                    {activeTab === 'storage' && (
                        <div className="absolute bottom-0 left-0 w-full h-0.5 bg-violet-400 rounded-t-full" />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('import')}
                    className={`pb-4 px-2 font-bold transition-colors relative ${activeTab === 'import' ? 'text-violet-400' : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Bulk Import
                    {activeTab === 'import' && (
                        <div className="absolute bottom-0 left-0 w-full h-0.5 bg-violet-400 rounded-t-full" />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('youtube')}
                    className={`pb-4 px-2 font-bold transition-colors relative ${activeTab === 'youtube' ? 'text-violet-400' : 'text-gray-400 hover:text-white'
                        }`}
                >
                    YouTube
                    {activeTab === 'youtube' && (
                        <div className="absolute bottom-0 left-0 w-full h-0.5 bg-violet-400 rounded-t-full" />
                    )}
                </button>
            </div>

            {activeTab === 'library' && (
                <div className="space-y-4">
                    {/* Filter & Search Bar */}
                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-4 flex flex-wrap gap-4 items-center">
                        <div className="relative flex-1 min-w-[250px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                            <input
                                type="text"
                                placeholder="Search by title or artist..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        
                        <div className="flex gap-2 items-center">
                            <span className="text-gray-500 text-xs font-bold uppercase"><Filter size={12} className="inline mr-1"/>Language</span>
                            <select
                                defaultValue={searchParams.get("lang") || "ALL"}
                                onChange={(e) => updateFilter("lang", e.target.value)}
                                className="bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
                            >
                                <option value="ALL">All Languages</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.code}>{c.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex gap-2 items-center">
                            <span className="text-gray-500 text-xs font-bold uppercase">Status</span>
                            <select
                                defaultValue={searchParams.get("status") || "ALL"}
                                onChange={(e) => updateFilter("status", e.target.value)}
                                className="bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
                            >
                                <option value="ALL">All Status</option>
                                <option value="ACTIVE">Active (File OK)</option>
                                <option value="MISSING">Missing (Broken Link)</option>
                            </select>
                        </div>

                        <div className="ml-auto flex gap-2">
                            <button 
                                onClick={handleSyncMeilisearch}
                                disabled={isPending}
                                className="px-4 py-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-lg text-xs font-bold flex items-center gap-2 transition-all border border-blue-500/20"
                                title="Force sync all songs to search engine for mobile controllers"
                            >
                                <RefreshCw size={14} className={isPending ? "animate-spin" : ""} /> Sync Search
                            </button>
                            <button 
                                onClick={handleVerifyFiles}
                                disabled={isPending}
                                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-xs font-bold flex items-center gap-2 transition-all border border-white/5"
                                title="Check if all files exist on disk"
                            >
                                <CheckCircle size={14} /> Verify Files
                            </button>
                        </div>
                    </div>

                    {/* Bulk Action Bar */}
                    {selectedSongs.length > 0 && (
                        <div className="bg-violet-600/10 border border-violet-600/30 rounded-xl p-3 flex justify-between items-center animate-in slide-in-from-top-2">
                            <div className="flex items-center gap-3 ml-2">
                                <span className="text-violet-400 font-bold text-sm">
                                    {selectedSongs.length} songs selected
                                </span>
                                <button 
                                    onClick={() => setSelectedSongs([])}
                                    className="text-gray-500 hover:text-white text-xs"
                                >
                                    Deselect all
                                </button>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    onClick={handleBulkDelete}
                                    className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs font-bold flex items-center gap-2 border border-red-500/20 transition-all"
                                >
                                    <Trash2 size={14} /> Delete Selected
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-white/5 text-gray-400 text-[10px] uppercase font-bold tracking-widest">
                                    <tr>
                                        <th className="px-6 py-4 w-10">
                                            <button onClick={toggleSelectAll} className="p-1 hover:bg-white/10 rounded">
                                                {selectedSongs.length === songs.length && songs.length > 0 ? <CheckSquare size={16} className="text-violet-500" /> : <Square size={16} />}
                                            </button>
                                        </th>
                                        <th className="px-6 py-4">Title</th>
                                        <th className="px-6 py-4">Artist</th>
                                        <th className="px-6 py-4">Meta</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {songs.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-20 text-center text-gray-500">
                                                <Music2 size={48} className="mx-auto mb-2 opacity-20" />
                                                No songs match your criteria
                                            </td>
                                        </tr>
                                    ) : (
                                        songs.map((song) => (
                                            <tr key={song.id} className={`hover:bg-white/5 transition-colors group ${selectedSongs.includes(song.id) ? 'bg-violet-600/5' : ''}`}>
                                                <td className="px-6 py-4">
                                                    <button onClick={() => toggleSelect(song.id)} className="p-1 hover:bg-white/10 rounded transition-colors">
                                                        {selectedSongs.includes(song.id) ? <CheckSquare size={16} className="text-violet-500" /> : <Square size={16} className="text-gray-600" />}
                                                    </button>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-medium text-white">{song.title}</div>
                                                    <div className="text-[10px] text-gray-500 font-mono truncate max-w-[200px]">{song.fileUrl}</div>
                                                </td>
                                                <td className="px-6 py-4 text-gray-400 text-sm">{song.artist}</td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-1.5 py-0.5 bg-white/5 text-gray-400 rounded text-[9px] font-bold border border-white/5 uppercase">
                                                            {song.language}
                                                        </span>
                                                        {song.locationId && (
                                                            <span className="px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded text-[9px] font-bold border border-blue-500/10 uppercase">
                                                                {locations.find(l => l.id === song.locationId)?.name || 'Disk'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {song.active ? (
                                                        <span className="inline-flex items-center gap-1.5 text-xs text-green-500 font-bold">
                                                            <CheckCircle size={12} /> OK
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 text-xs text-red-500 font-bold">
                                                            <AlertTriangle size={12} /> MISSING
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button
                                                            onClick={() => openEdit(song)}
                                                            className="p-2 hover:bg-blue-500/10 hover:text-blue-400 rounded-lg transition-colors"
                                                            title="Edit Song"
                                                        >
                                                            <Edit2 size={16} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteSong(song.id)}
                                                            className="p-2 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-colors"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination Controls */}
                    {pagination && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between bg-[#1a1a20] border border-white/10 rounded-xl px-5 py-3">
                            <span className="text-gray-400 text-sm">
                                Menampilkan {((pagination.page - 1) * pagination.pageSize) + 1}–{Math.min(pagination.page * pagination.pageSize, pagination.total)} dari <span className="text-white font-bold">{pagination.total.toLocaleString('id-ID')}</span> lagu
                            </span>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => goToPage(pagination.page - 1)}
                                    disabled={pagination.page <= 1}
                                    className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    <ChevronLeft size={16} />
                                </button>
                                {/* Page number buttons (show max 7 around current) */}
                                {Array.from({ length: Math.min(7, pagination.totalPages) }, (_, i) => {
                                    const start = Math.max(1, pagination.page - 3);
                                    const p = start + i;
                                    if (p > pagination.totalPages) return null;
                                    return (
                                        <button
                                            key={p}
                                            onClick={() => goToPage(p)}
                                            className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
                                                p === pagination.page
                                                    ? 'bg-violet-600 text-white'
                                                    : 'text-gray-400 hover:bg-white/10 hover:text-white'
                                            }`}
                                        >{p}</button>
                                    );
                                })}
                                <button
                                    onClick={() => goToPage(pagination.page + 1)}
                                    disabled={pagination.page >= pagination.totalPages}
                                    className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'categories' && (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-white/5 text-gray-400 text-xs uppercase font-bold">
                                <tr>
                                    <th className="px-6 py-4">Name</th>
                                    <th className="px-6 py-4">Code</th>
                                    <th className="px-6 py-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {categories.length === 0 ? (
                                    <tr>
                                        <td colSpan={3} className="px-6 py-10 text-center text-gray-500">
                                            <Globe size={48} className="mx-auto mb-2 opacity-20" />
                                            No categories found
                                        </td>
                                    </tr>
                                ) : (
                                    categories.map((cat) => (
                                        <tr key={cat.id} className="hover:bg-white/5 transition-colors group">
                                            <td className="px-6 py-4 font-medium text-white">{cat.name}</td>
                                            <td className="px-6 py-4 text-gray-400">{cat.code}</td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleDeleteCategory(cat.id)}
                                                    className="p-2 bg-white/5 hover:bg-red-500/20 hover:text-red-500 rounded-lg transition-colors"
                                                    disabled={isPending}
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
                </div>
            )}

            {activeTab === 'storage' && (
                <StorageSettings locations={locations} settings={settings} />
            )}

            {activeTab === 'import' && (
                <BulkImport categories={categories} locations={locations} />
            )}

            {activeTab === 'youtube' && (
                <YoutubeImport locations={locations} categories={categories} />
            )}

            {/* Modal Add Song */}
            <Modal isOpen={isAddSongOpen} onClose={() => setIsAddSongOpen(false)} title="Add New Song">
                <form onSubmit={handleAddSong} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Title</label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. Bohemian Rhapsody"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Artist</label>
                        <input
                            type="text"
                            required
                            value={artist}
                            onChange={(e) => setArtist(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. Queen"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">File Name / URL</label>
                        <input
                            type="text"
                            required
                            value={fileUrl}
                            onChange={(e) => setFileUrl(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. /songs/bohemian.mp4 or YouTube URL"
                        />
                        <p className="text-xs text-gray-500">Put .mp4 files in 'public/songs' folder and enter '/songs/filename.mp4' here.</p>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Language</label>
                        <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        >
                            {/* Dynamically render categories */}
                            {categories.map((cat) => (
                                <option key={cat.id} value={cat.code}>
                                    {cat.name} ({cat.code})
                                </option>
                            ))}
                            {categories.length === 0 && (
                                <option value="ID">Indonesian (Default)</option>
                            )}
                        </select>
                    </div>
                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors"
                        >
                            {isPending ? "Adding..." : "Add Song"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Add Category */}
            <Modal isOpen={isAddCategoryOpen} onClose={() => setIsAddCategoryOpen(false)} title="Add New Category">
                <form onSubmit={handleAddCategory} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Category Name</label>
                        <input
                            type="text"
                            required
                            value={catName}
                            onChange={(e) => setCatName(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. Indonesian"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Category Code (Short)</label>
                        <input
                            type="text"
                            required
                            value={catCode}
                            onChange={(e) => setCatCode(e.target.value)}
                            maxLength={3}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            placeholder="e.g. ID"
                        />
                        <p className="text-xs text-gray-500">Maximum 3 characters (e.g. ID, EN, KR)</p>
                    </div>
                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors"
                        >
                            {isPending ? "Adding..." : "Add Category"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Edit Song */}
            <Modal isOpen={!!editingSong} onClose={() => setEditingSong(null)} title="Edit Song Metadata">
                {editingSong && (
                    <form onSubmit={handleUpdateSong} className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Title</label>
                            <input
                                type="text"
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Artist</label>
                            <input
                                type="text"
                                required
                                value={artist}
                                onChange={(e) => setArtist(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Language / Category</label>
                            <select
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.code}>
                                        {cat.name} ({cat.code})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">File Path (Reference Only)</label>
                            <input
                                type="text"
                                value={fileUrl}
                                readOnly
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-gray-500 font-mono text-xs cursor-not-allowed"
                            />
                        </div>
                        <div className="pt-4 flex gap-3">
                            <button
                                type="button"
                                onClick={() => setEditingSong(null)}
                                className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-bold transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isPending}
                                className="flex-2 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors"
                            >
                                {isPending ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
}
