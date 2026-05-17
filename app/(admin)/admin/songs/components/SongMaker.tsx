"use client";

import { useState, useEffect, useTransition } from "react";
import { Youtube, Download, Search, Sparkles, Folder, Play, CheckCircle, AlertCircle, Loader2, ListMusic, TrendingUp, History } from "lucide-react";
import { getTrendingKaraoke, getNewKaraokeReleases } from "@/app/actions/discovery";
import { createKaraoke } from "@/app/actions/maker";
import { browseServerDirectory } from "@/app/actions/storage";
import { getVideoInfo } from "@/app/actions/youtube";

interface SongMakerProps {
    locations: any[];
    categories: any[];
}

export default function SongMaker({ locations, categories }: SongMakerProps) {
    const [tab, setTab] = useState<"discovery" | "maker" | "history">("discovery");
    
    // Discovery State
    const [trending, setTrending] = useState<any[]>([]);
    const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false);

    // Maker State
    const [url, setUrl] = useState("");
    const [info, setInfo] = useState<any>(null);
    const [customTitle, setCustomTitle] = useState("");
    const [customArtist, setCustomArtist] = useState("");
    const [selectedCategory, setSelectedCategory] = useState(categories.length > 0 ? categories[0].code : "ID");
    
    // Folder Picker State
    const [currentPath, setCurrentPath] = useState("");
    const [directories, setDirectories] = useState<string[]>([]);
    const [parentPath, setParentPath] = useState<string | null>(null);
    const [isBrowsing, setIsBrowsing] = useState(false);
    const [selectedPath, setSelectedPath] = useState("");

    // Process State
    const [isProcessing, setIsProcessing] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [processResult, setProcessResult] = useState<{ success: boolean; message: string } | null>(null);

    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        if (tab === "discovery") {
            loadDiscovery();
        }
    }, [tab]);

    const loadDiscovery = async () => {
        setIsLoadingDiscovery(true);
        const res = await getTrendingKaraoke();
        if (res.success) {
            setTrending(res.results ?? []);
        }
        setIsLoadingDiscovery(false);
    };

    const handleSelectFromDiscovery = (video: any) => {
        setUrl(video.url);
        setCustomTitle(video.title);
        setTab("maker");
        // Automatically fetch info
        fetchVideoInfo(video.url);
    };

    const fetchVideoInfo = async (videoUrl: string) => {
        startTransition(async () => {
            const res = await getVideoInfo(videoUrl);
            if (!res.error) {
                setInfo(res);
                setCustomTitle(res.title);
                setCustomArtist(res.artist || "");
            }
        });
    };

    const handleBrowse = async (path?: string) => {
        setIsBrowsing(true);
        const res = await browseServerDirectory(path || "");
        if (!res.error) {
            setCurrentPath(res.currentPath);
            setDirectories(res.directories);
            setParentPath(res.parentPath ?? null);
            setSelectedPath(res.currentPath); // Default to current
        }
        setIsBrowsing(false);
    };

    const handleStartMaker = async () => {
        if (!url || !selectedPath) return;
        
        setIsProcessing(true);
        setLogs(["Starting process...", "Queueing task..."]);
        setProcessResult(null);

        const res = await createKaraoke(url, selectedPath, customTitle, customArtist, selectedCategory);
        
        if (res.success) {
            setProcessResult({ success: true, message: "Karaoke created successfully!" });
            setLogs(prev => [...prev, "SUCCESS: File saved and added to library."]);
        } else {
            setProcessResult({ success: false, message: res.error || "Failed to create karaoke." });
            setLogs(prev => [...prev, `ERROR: ${res.error}`]);
        }
        setIsProcessing(false);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Inner Tabs */}
            <div className="flex gap-2 p-1 bg-white/5 rounded-xl w-fit">
                <button 
                    onClick={() => setTab("discovery")}
                    className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${tab === "discovery" ? "bg-violet-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                >
                    <TrendingUp size={16} /> Discovery
                </button>
                <button 
                    onClick={() => setTab("maker")}
                    className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${tab === "maker" ? "bg-violet-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                >
                    <Sparkles size={16} /> Song Maker
                </button>
                <button 
                    onClick={() => setTab("history")}
                    className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${tab === "history" ? "bg-violet-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                >
                    <History size={16} /> History
                </button>
            </div>

            {tab === "discovery" && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {isLoadingDiscovery ? (
                            Array(8).fill(0).map((_, i) => (
                                <div key={i} className="aspect-video bg-white/5 rounded-xl animate-pulse" />
                            ))
                        ) : (
                            trending.map((video) => (
                                <div key={video.videoId} className="group relative bg-[#1a1a20] border border-white/10 rounded-xl overflow-hidden hover:border-violet-500/50 transition-all hover:shadow-2xl hover:shadow-violet-500/10">
                                    <div className="aspect-video relative">
                                        <img src={video.thumbnail} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt="" />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <button 
                                                onClick={() => handleSelectFromDiscovery(video)}
                                                className="p-3 bg-violet-600 text-white rounded-full scale-90 group-hover:scale-100 transition-transform shadow-xl"
                                            >
                                                <Sparkles size={24} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        <h4 className="text-white text-sm font-medium line-clamp-2 leading-tight h-10 mb-2">{video.title}</h4>
                                        <button 
                                            onClick={() => handleSelectFromDiscovery(video)}
                                            className="w-full py-2 bg-white/5 hover:bg-violet-600/20 text-violet-400 text-xs font-bold rounded-lg transition-colors border border-violet-500/20"
                                        >
                                            Make Karaoke
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {tab === "maker" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Left: Input Form */}
                    <div className="bg-[#1a1a20] border border-white/10 rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="space-y-4">
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <Sparkles className="text-violet-400" /> Create New Karaoke
                            </h3>
                            
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase">YouTube Link</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={url}
                                        onChange={e => setUrl(e.target.value)}
                                        placeholder="Paste link here..."
                                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500 transition-all"
                                    />
                                    <button 
                                        onClick={() => fetchVideoInfo(url)}
                                        disabled={isPending || !url}
                                        className="px-4 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-all disabled:opacity-50"
                                    >
                                        {isPending ? <Loader2 size={20} className="animate-spin" /> : <Search size={20} />}
                                    </button>
                                </div>
                            </div>

                            {info && (
                                <div className="p-4 bg-white/5 rounded-xl border border-white/5 flex gap-4 animate-in slide-in-from-top-2">
                                    <img src={info.thumbnail} className="w-24 aspect-video object-cover rounded-lg" alt="" />
                                    <div className="flex-1 min-w-0">
                                        <input 
                                            value={customTitle} 
                                            onChange={e => setCustomTitle(e.target.value)}
                                            className="w-full bg-transparent border-b border-white/10 text-white font-bold mb-1 focus:outline-none focus:border-violet-500"
                                            placeholder="Title"
                                        />
                                        <input 
                                            value={customArtist} 
                                            onChange={e => setCustomArtist(e.target.value)}
                                            className="w-full bg-transparent border-b border-white/10 text-gray-400 text-sm focus:outline-none focus:border-violet-500"
                                            placeholder="Artist"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase">Save to Folder</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={selectedPath}
                                        readOnly
                                        placeholder="Select destination folder..."
                                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none text-xs"
                                    />
                                    <button 
                                        onClick={() => handleBrowse(currentPath)}
                                        className="px-4 bg-violet-600/10 text-violet-400 border border-violet-500/20 hover:bg-violet-600/20 rounded-xl transition-all flex items-center gap-2"
                                    >
                                        <Folder size={18} /> Browse
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase">Category</label>
                                <select 
                                    value={selectedCategory}
                                    onChange={e => setSelectedCategory(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500"
                                >
                                    {categories.map(c => (
                                        <option key={c.id} value={c.code}>{c.name} ({c.code})</option>
                                    ))}
                                </select>
                            </div>

                            <button 
                                onClick={handleStartMaker}
                                disabled={isProcessing || !url || !selectedPath}
                                className="w-full py-4 bg-violet-600 hover:bg-violet-700 disabled:bg-gray-700 text-white rounded-xl font-bold text-lg shadow-xl shadow-violet-600/20 transition-all flex items-center justify-center gap-3"
                            >
                                {isProcessing ? (
                                    <>
                                        <Loader2 className="animate-spin" /> Processing AI...
                                    </>
                                ) : (
                                    <>
                                        <Download /> Create Karaoke
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Right: Browse & Logs */}
                    <div className="space-y-6">
                        {isBrowsing || directories.length > 0 ? (
                            <div className="bg-[#1a1a20] border border-white/10 rounded-2xl overflow-hidden flex flex-col h-[300px]">
                                <div className="p-3 bg-white/5 border-b border-white/10 flex items-center justify-between">
                                    <span className="text-[10px] text-gray-400 font-mono truncate max-w-[80%]">{currentPath || "Root"}</span>
                                    {parentPath && (
                                        <button onClick={() => handleBrowse(parentPath)} className="text-violet-400 text-xs font-bold hover:underline">Back</button>
                                    )}
                                </div>
                                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                                    {directories.map(dir => (
                                        <button 
                                            key={dir} 
                                            onClick={() => handleBrowse(currentPath ? `${currentPath}\\${dir}` : `${dir}:`)}
                                            className="w-full text-left px-3 py-2 rounded-lg text-gray-300 text-sm hover:bg-white/5 flex items-center gap-2 group"
                                        >
                                            <Folder size={14} className="text-violet-400" />
                                            <span className="flex-1 truncate">{dir}</span>
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); setSelectedPath(currentPath ? `${currentPath}\\${dir}` : `${dir}:`); }}
                                                className="opacity-0 group-hover:opacity-100 px-2 py-1 bg-green-500/20 text-green-400 text-[10px] rounded border border-green-500/20 font-bold"
                                            >
                                                Select
                                            </button>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-[#1a1a20] border border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-4 h-[300px]">
                                <Folder size={48} className="text-gray-700" />
                                <div>
                                    <p className="text-gray-400 text-sm">No folder selected</p>
                                    <p className="text-gray-600 text-[10px]">Click Browse to pick where your karaoke files will be saved.</p>
                                </div>
                                <button onClick={() => handleBrowse()} className="px-6 py-2 bg-white/5 text-white rounded-lg text-sm font-bold border border-white/10 hover:bg-white/10 transition-all">Browse PC</button>
                            </div>
                        )}

                        {/* Logs Window */}
                        <div className="bg-black/40 border border-white/10 rounded-2xl p-4 flex-1 font-mono text-xs space-y-1 h-[200px] overflow-y-auto">
                            <div className="text-gray-500 mb-2 border-b border-white/5 pb-1 uppercase font-bold tracking-widest text-[9px]">Process Log</div>
                            {logs.length === 0 && <div className="text-gray-700 italic">Idle...</div>}
                            {logs.map((log, i) => (
                                <div key={i} className={log.startsWith("ERROR") ? "text-red-400" : log.startsWith("SUCCESS") ? "text-green-400" : "text-gray-400"}>
                                    {log}
                                </div>
                            ))}
                            {processResult && (
                                <div className={`mt-4 p-3 rounded-lg flex items-center gap-3 ${processResult.success ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                    {processResult.success ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
                                    <span className="font-bold">{processResult.message}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {tab === "history" && (
                <div className="bg-[#1a1a20] border border-white/10 rounded-2xl p-12 text-center space-y-4">
                    <ListMusic size={48} className="mx-auto text-gray-700" />
                    <div>
                        <p className="text-gray-400">Process history will appear here.</p>
                        <p className="text-gray-600 text-xs">Keep track of all your created karaoke files.</p>
                    </div>
                </div>
            )}
        </div>
    );
}
