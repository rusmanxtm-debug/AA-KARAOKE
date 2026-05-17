"use client";

import { useState, useTransition } from "react";
import { Youtube, Download, Play, Save, Loader2, AlertCircle } from "lucide-react";
import { getVideoInfo, downloadYoutubeVideo } from "@/app/actions/youtube";

interface YoutubeImportProps {
    locations: any[];
    categories: any[];
}

export default function YoutubeImport({ locations, categories }: YoutubeImportProps) {
    const [url, setUrl] = useState("");
    const [info, setInfo] = useState<any>(null);
    const [isPending, startTransition] = useTransition();
    const [selectedLocation, setSelectedLocation] = useState("");
    const [selectedCategory, setSelectedCategory] = useState(categories.length > 0 ? categories[0].code : "ID");
    const [customTitle, setCustomTitle] = useState("");
    const [customArtist, setCustomArtist] = useState("");
    const [error, setError] = useState("");

    const handleFetchInfo = () => {
        if (!url) return;
        setError("");
        setInfo(null);
        setCustomTitle("");
        setCustomArtist("");

        startTransition(async () => {
            const res = await getVideoInfo(url);
            if (res.error) {
                setError(res.error);
            } else {
                setInfo(res);
                setCustomTitle(res.title || "");
                setCustomArtist(res.artist || "");
            }
        });
    };

    interface DownloadItem {
        id: string;
        title: string;
        artist: string;
        status: 'pending' | 'downloading' | 'success' | 'error';
        message?: string;
    }

    const [downloadQueue, setDownloadQueue] = useState<DownloadItem[]>([]);

    const handleDownload = async () => {
        if (!info) return;

        const newItem: DownloadItem = {
            id: Date.now().toString(),
            title: customTitle || info.title,
            artist: customArtist || info.artist,
            status: 'downloading'
        };

        setDownloadQueue(prev => [newItem, ...prev]);

        // Reset Inputs immediately so user can search for next song
        setUrl("");
        setInfo(null);
        setCustomTitle("");
        setCustomArtist("");

        // Async Processing
        const targetId = selectedLocation ? parseInt(selectedLocation) : undefined;
        const category = selectedCategory;
        const titleToUse = newItem.title;
        const artistToUse = newItem.artist;

        try {
            const res = await downloadYoutubeVideo(url, category, targetId, titleToUse, artistToUse);

            setDownloadQueue(prev => prev.map(item =>
                item.id === newItem.id
                    ? { ...item, status: res.success ? 'success' : 'error', message: res.success ? 'Added to library' : res.error }
                    : item
            ));
        } catch (err: any) {
            setDownloadQueue(prev => prev.map(item =>
                item.id === newItem.id
                    ? { ...item, status: 'error', message: err.message }
                    : item
            ));
        }
    };

    return (
        <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6 space-y-6">
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                        <Youtube className="text-red-500" /> YouTube Import
                    </h3>
                    <p className="text-gray-400 text-sm">
                        Download karaoke videos directly from YouTube.
                    </p>
                </div>
            </div>

            {/* URL Input */}
            <div className="flex gap-4">
                <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Paste YouTube Link here (e.g. https://youtube.com/watch?v=...)"
                    className="flex-1 bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-colors"
                />
                <button
                    onClick={handleFetchInfo}
                    disabled={isPending || !url}
                    className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all disabled:opacity-50"
                >
                    {isPending ? <Loader2 className="animate-spin" /> : <SearchIcon />}
                    Process
                </button>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center gap-3 text-red-400">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {/* Preview Card */}
            {info && (
                <div className="bg-white/5 rounded-xl p-6 border border-white/10 animate-in fade-in slide-in-from-top-4">
                    <div className="flex flex-col md:flex-row gap-6">
                        <img
                            src={info.thumbnail}
                            alt="Thumbnail"
                            className="w-full md:w-64 aspect-video object-cover rounded-lg shadow-lg"
                        />
                        <div className="flex-1 space-y-4">
                            <div>
                                <h4 className="text-lg font-bold text-white mb-4">Song Details</h4>
                                <div className="grid grid-cols-1 gap-4 mb-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Title</label>
                                        <input
                                            type="text"
                                            value={customTitle}
                                            onChange={e => setCustomTitle(e.target.value)}
                                            className="w-full bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Artist</label>
                                        <input
                                            type="text"
                                            value={customArtist}
                                            onChange={e => setCustomArtist(e.target.value)}
                                            className="w-full bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                                        />
                                    </div>
                                </div>
                                <p className="text-gray-400 text-xs flex items-center gap-2">
                                    <span className="bg-white/10 px-2 py-0.5 rounded">Duration: {Math.floor(info.duration / 60)}:{(info.duration % 60).toString().padStart(2, '0')}</span>
                                    {info.artist !== customArtist && <span className="text-orange-400 italic">Original Artist: {info.artist}</span>}
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Target Storage</label>
                                    <select
                                        value={selectedLocation}
                                        onChange={(e) => setSelectedLocation(e.target.value)}
                                        className="w-full bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                                    >
                                        <option value="">Default (Public Folder)</option>
                                        {locations.map(l => (
                                            <option key={l.id} value={l.id}>{l.name} ({l.isOnline ? 'Online' : 'Offline'})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Category (Language)</label>
                                    <select
                                        value={selectedCategory}
                                        onChange={(e) => setSelectedCategory(e.target.value)}
                                        className="w-full bg-[#111116] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                                    >
                                        {categories.map(c => (
                                            <option key={c.id} value={c.code}>{c.name} ({c.code})</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="pt-2">
                                <button
                                    onClick={handleDownload}
                                    className="w-full md:w-auto px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all"
                                >
                                    <Download size={20} /> Add to Queue
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Active Downloads List */}
            {downloadQueue.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Active Downloads</h4>
                    <div className="grid gap-2">
                        {downloadQueue.map((item) => (
                            <div key={item.id} className="bg-black/30 border border-white/10 p-3 rounded-lg flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-full ${item.status === 'downloading' ? 'bg-blue-500/20 text-blue-400' :
                                        item.status === 'success' ? 'bg-green-500/20 text-green-400' :
                                            'bg-red-500/20 text-red-400'
                                        }`}>
                                        {item.status === 'downloading' && <Loader2 size={16} className="animate-spin" />}
                                        {item.status === 'success' && <Download size={16} />}
                                        {item.status === 'error' && <AlertCircle size={16} />}
                                    </div>
                                    <div>
                                        <div className="text-white font-medium text-sm">{item.title}</div>
                                        <div className="text-gray-500 text-xs">{item.artist}</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className={`text-xs font-bold px-2 py-1 rounded ${item.status === 'downloading' ? 'bg-blue-500/10 text-blue-400' :
                                        item.status === 'success' ? 'bg-green-500/10 text-green-400' :
                                            'bg-red-500/10 text-red-400'
                                        }`}>
                                        {item.status === 'downloading' ? 'DOWNLOADING...' :
                                            item.status === 'success' ? 'COMPLETED' : 'FAILED'}
                                    </span>
                                    {item.message && <div className="text-[10px] text-gray-500 mt-1">{item.message}</div>}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function SearchIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
    )
}
