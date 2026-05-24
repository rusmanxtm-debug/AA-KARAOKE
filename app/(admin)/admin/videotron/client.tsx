"use client";

import React, { useState, useTransition, useEffect, useRef } from "react";
import { saveVideotronAdminData } from "@/app/actions/videotron";
import QRCode from "qrcode";
import { Smartphone, Check, AlertCircle, ArrowRight, Plus, Trash2, MessageSquare, Monitor, Image as ImageIcon, Video as VideoIcon, QrCode, ExternalLink, Download } from "lucide-react";

interface ProductItem {
    id: number;
    name: string;
    price: number;
    category: string;
    isService: boolean;
}

interface RoomItem {
    id: string;
    name: string;
    type: string;
    token: string;
}

interface ClientProps {
    initialData: {
        localIp: string;
        publicUrl?: string;
        connectionType?: string;
        oscHost?: string;
        oscPort?: number;
        minTipRunning: number;
        minTipText: number;
        minTipImage: number;
        minTipVideo: number;
        productId: number | null;
        templates: string[];
        operatorTemplates: string[];
        products: ProductItem[];
        activeRooms: RoomItem[];
    };
}

export default function VideotronSettingsClient({ initialData }: ClientProps) {
    // State Pilihan Koneksi Output
    const [connectionType, setConnectionType] = useState<string>(initialData.connectionType || "WEBPAGE");
    const [oscHost, setOscHost] = useState<string>(initialData.oscHost || "127.0.0.1");
    const [oscPort, setOscPort] = useState<number>(initialData.oscPort || 7000);
    const [publicUrl, setPublicUrl] = useState<string>(initialData.publicUrl || "");

    const [minTipRunning, setMinTipRunning] = useState<number>(initialData.minTipRunning || 50000);
    const [minTipText, setMinTipText] = useState<number>(initialData.minTipText || 100000);
    const [minTipImage, setMinTipImage] = useState<number>(initialData.minTipImage || 150000);
    const [minTipVideo, setMinTipVideo] = useState<number>(initialData.minTipVideo || 300000);
    
    const [selectedProductId, setSelectedProductId] = useState<string>(
        initialData.productId ? String(initialData.productId) : ""
    );
    
    // State Template Tamu
    const [templates, setTemplates] = useState<string[]>(initialData.templates || []);
    const [newTemplateInput, setNewTemplateInput] = useState<string>("");

    // State Template Operator
    const [operatorTemplates, setOperatorTemplates] = useState<string[]>(initialData.operatorTemplates || []);
    const [newOperatorInput, setNewOperatorInput] = useState<string>("");

    // State untuk QR Code generator
    const [activeTab, setActiveTab] = useState<"CONFIG" | "QR">("CONFIG");
    const [selectedRoomForQr, setSelectedRoomForQr] = useState<RoomItem | null>(initialData.activeRooms?.[0] || null);
    const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const [isPending, startTransition] = useTransition();
    const [successMsg, setSuccessMsg] = useState<string>("");

    // Handler Tamu
    const handleAddTemplate = () => {
        if (!newTemplateInput.trim()) return;
        setTemplates([...templates, newTemplateInput.trim()]);
        setNewTemplateInput("");
    };

    const handleRemoveTemplate = (index: number) => {
        setTemplates(templates.filter((_, i) => i !== index));
    };

    // Handler Operator
    const handleAddOperatorTemplate = () => {
        if (!newOperatorInput.trim()) return;
        setOperatorTemplates([...operatorTemplates, newOperatorInput.trim()]);
        setNewOperatorInput("");
    };

    const handleRemoveOperatorTemplate = (index: number) => {
        setOperatorTemplates(operatorTemplates.filter((_, i) => i !== index));
    };

    const handleSave = () => {
        setSuccessMsg("");
        startTransition(async () => {
            try {
                const targetId = selectedProductId ? parseInt(selectedProductId, 10) : null;
                await saveVideotronAdminData({
                    connectionType,
                    oscHost,
                    oscPort,
                    minTipRunning,
                    minTipText,
                    minTipImage,
                    minTipVideo,
                    productId: targetId,
                    templates,
                    operatorTemplates,
                    publicUrl
                });
                setSuccessMsg("Pembaruan metode penyiaran, tarif, pemetaan akuntansi, dan seluruh templat berhasil diterapkan!");
                setTimeout(() => setSuccessMsg(""), 5000);
            } catch (err: any) {
                alert("Gagal menyimpan konfigurasi: " + err.message);
            }
        });
    };

    useEffect(() => {
        if (activeTab === "QR" && selectedRoomForQr && qrCanvasRef.current) {
            const hostBase = publicUrl.trim() 
                ? (publicUrl.trim().endsWith("/") ? publicUrl.trim().slice(0, -1) : publicUrl.trim()) 
                : `http://${initialData.localIp}:3001`;
            
            const baseUrl = `${hostBase}/tv/guest-request.html`;
            const fullUrl = selectedRoomForQr.token 
                ? `${baseUrl}?roomToken=${encodeURIComponent(selectedRoomForQr.token)}`
                : `${baseUrl}?roomId=${encodeURIComponent(selectedRoomForQr.id)}`;
            
            QRCode.toCanvas(
                qrCanvasRef.current,
                fullUrl,
                {
                    width: 250,
                    margin: 2,
                    color: { dark: "#0f172a", light: "#ffffff" }
                },
                (error) => { if (error) console.error("Gagal menggambar QR Code:", error); }
            );
        }
    }, [activeTab, selectedRoomForQr, initialData.localIp, publicUrl]);

    const downloadQrCode = () => {
        if (!qrCanvasRef.current || !selectedRoomForQr) return;
        const dataUrl = qrCanvasRef.current.toDataURL("image/png");
        const link = document.createElement("a");
        link.download = `QR_Videotron_${selectedRoomForQr.name.replace(/\s+/g, "_")}.png`;
        link.href = dataUrl;
        link.click();
    };

    return (
        <div className="space-y-6">
            {/* Header / Tab Navigasi */}
            <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                    type="button"
                    onClick={() => setActiveTab("CONFIG")}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        activeTab === "CONFIG"
                            ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20"
                            : "text-gray-400 hover:text-white hover:bg-white/5"
                    }`}
                >
                    <Smartphone size={18} />
                    <span>Konfigurasi & Tarif</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("QR")}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        activeTab === "QR"
                            ? "bg-cyan-600 text-white shadow-lg shadow-cyan-600/20"
                            : "text-gray-400 hover:text-white hover:bg-white/5"
                    }`}
                >
                    <QrCode size={18} />
                    <span>Cetak QR Room & Meja (Auto-Lock)</span>
                </button>
            </div>

            {/* TAB 1: KONFIGURASI */}
            {activeTab === "CONFIG" && (
                <div className="space-y-6 animate-fade-in">
                    <div className="bg-gradient-to-r from-violet-950/40 via-slate-900/60 to-cyan-950/40 border border-violet-500/20 p-6 rounded-2xl shadow-xl backdrop-blur-md">
                        <div className="flex gap-4 items-start">
                            <div className="p-3 bg-violet-600/20 text-violet-400 rounded-xl border border-violet-500/30 shrink-0">
                                <Smartphone size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-white uppercase tracking-wider">Manajemen Terpusat & Templat Ganda</h3>
                                <p className="text-sm text-gray-300 mt-1.5 leading-relaxed">
                                    Atur pemetaan omset kasir, variasi tarif independen, serta prasetel teks ganda. Himpunan prasetel terbagi atas ucapan yang ditujukan bagi layar kustomer, serta himpunan pengumuman internal yang mempermudah manuver kru VJ/Operator di panggung.
                                </p>
                            </div>
                        </div>
                    </div>

                    {successMsg && (
                        <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-xl">
                            <Check size={20} className="shrink-0" />
                            <span className="font-medium text-sm">{successMsg}</span>
                        </div>
                    )}

                    <div className="bg-[#18181f] border border-white/5 p-6 rounded-2xl space-y-6">
                        {/* Domain Publik / Host URL */}
                        <div className="bg-[#0f0f13] p-5 rounded-xl border border-white/5 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-violet-400 uppercase tracking-wider mb-1">
                                    Domain Publik / Host URL (Untuk Akses QR Code Luar)
                                </label>
                                <p className="text-xs text-gray-400">
                                    Isi dengan domain publik (misal: <code>https://saweran.mykaraoke.com</code>) jika Anda menggunakan Cloudflare Tunnel untuk mengekspos web saweran ke internet seluler tamu. Kosongkan untuk menggunakan IP Lokal.
                                </p>
                            </div>
                            <input
                                type="text"
                                value={publicUrl}
                                onChange={(e) => setPublicUrl(e.target.value)}
                                placeholder="Contoh: https://saweran.mykaraoke.com"
                                className="w-full bg-[#18181f] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>

                        {/* Pilihan Metode Koneksi Output */}
                        <div className="bg-[#0f0f13] p-5 rounded-xl border border-white/5 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-violet-400 uppercase tracking-wider mb-1">
                                    Metode Koneksi Penyiaran Output Layar
                                </label>
                                <p className="text-xs text-gray-400">
                                    Pilih protokol komunikasi penyiaran dari server menuju ke pemutar visual panggung.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                                    connectionType === "WEBPAGE"
                                        ? "bg-violet-600/10 border-violet-500 text-white"
                                        : "border-white/5 bg-[#18181f] text-gray-400 hover:border-white/10"
                                }`}>
                                    <input
                                        type="radio"
                                        name="connectionType"
                                        value="WEBPAGE"
                                        checked={connectionType === "WEBPAGE"}
                                        onChange={() => setConnectionType("WEBPAGE")}
                                        className="mt-1 accent-violet-500"
                                    />
                                    <div>
                                        <span className="text-sm font-bold block text-gray-200">Koneksi 1: Web Page Overlay</span>
                                        <span className="text-xs text-gray-400 block mt-0.5">
                                            Penyiaran standar berbasis Web Browser Source / Socket.IO overlay.
                                        </span>
                                    </div>
                                </label>

                                <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                                    connectionType === "OSC"
                                        ? "bg-cyan-600/10 border-cyan-500 text-white"
                                        : "border-white/5 bg-[#18181f] text-gray-400 hover:border-white/10"
                                }`}>
                                    <input
                                        type="radio"
                                        name="connectionType"
                                        value="OSC"
                                        checked={connectionType === "OSC"}
                                        onChange={() => setConnectionType("OSC")}
                                        className="mt-1 accent-cyan-500"
                                    />
                                    <div>
                                        <span className="text-sm font-bold block text-gray-200">Koneksi 2: Protokol OSC</span>
                                        <span className="text-xs text-gray-400 block mt-0.5">
                                            Komunikasi UDP real-time ultra-rendah latensi langsung ke Resolume VJ.
                                        </span>
                                    </div>
                                </label>
                            </div>

                            {connectionType === "OSC" && (
                                <div className="pt-3 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                                            Alamat IP Target (Host Resolume)
                                        </label>
                                        <input
                                            type="text"
                                            value={oscHost}
                                            onChange={(e) => setOscHost(e.target.value)}
                                            placeholder="127.0.0.1"
                                            className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                                            Port Target OSC
                                        </label>
                                        <input
                                            type="number"
                                            value={oscPort}
                                            onChange={(e) => setOscPort(parseInt(e.target.value, 10) || 7000)}
                                            placeholder="7000"
                                            className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Pilihan Produk */}
                        <div>
                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                                Koneksi Barang / Produk POS Penampung Saweran
                            </label>
                            <select
                                value={selectedProductId}
                                onChange={(e) => setSelectedProductId(e.target.value)}
                                className="w-full bg-[#0f0f13] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors"
                            >
                                <option value="">-- Otomatis Buat Item "Saweran Videotron" --</option>
                                {initialData.products.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.category}) - Rp {p.price.toLocaleString("id-ID")}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Variasi Tarif Minimal per Media */}
                        <div className="pt-4 border-t border-white/5">
                            <label className="block text-xs font-bold text-violet-400 uppercase tracking-wider mb-4">
                                Variasi Batas Minimum Saweran (Berdasarkan Tipe Media)
                            </label>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-[#0f0f13] p-4 rounded-xl border border-white/5 flex flex-col justify-between">
                                    <div className="flex items-center gap-2 mb-3">
                                        <MessageSquare size={18} className="text-cyan-400" />
                                        <span className="text-sm font-bold text-gray-200 uppercase">1. Running Text</span>
                                    </div>
                                    <input
                                        type="number"
                                        value={minTipRunning}
                                        onChange={(e) => setMinTipRunning(parseInt(e.target.value, 10) || 0)}
                                        className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
                                    />
                                </div>

                                <div className="bg-[#0f0f13] p-4 rounded-xl border border-white/5 flex flex-col justify-between">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Monitor size={18} className="text-amber-400" />
                                        <span className="text-sm font-bold text-gray-200 uppercase">2. Videotron Text</span>
                                    </div>
                                    <input
                                        type="number"
                                        value={minTipText}
                                        onChange={(e) => setMinTipText(parseInt(e.target.value, 10) || 0)}
                                        className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500"
                                    />
                                </div>

                                <div className="bg-[#0f0f13] p-4 rounded-xl border border-white/5 flex flex-col justify-between">
                                    <div className="flex items-center gap-2 mb-3">
                                        <ImageIcon size={18} className="text-emerald-400" />
                                        <span className="text-sm font-bold text-gray-200 uppercase">3. Videotron Gambar</span>
                                    </div>
                                    <input
                                        type="number"
                                        value={minTipImage}
                                        onChange={(e) => setMinTipImage(parseInt(e.target.value, 10) || 0)}
                                        className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                                    />
                                </div>

                                <div className="bg-[#0f0f13] p-4 rounded-xl border border-white/5 flex flex-col justify-between">
                                    <div className="flex items-center gap-2 mb-3">
                                        <VideoIcon size={18} className="text-rose-400" />
                                        <span className="text-sm font-bold text-gray-200 uppercase">4. Videotron Video</span>
                                    </div>
                                    <input
                                        type="number"
                                        value={minTipVideo}
                                        onChange={(e) => setMinTipVideo(parseInt(e.target.value, 10) || 0)}
                                        className="w-full bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Pengaturan Template Ganda (Grid 2 Kolom) */}
                        <div className="pt-4 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Kolom Kiri: Template Tamu */}
                            <div className="space-y-4 bg-[#0f0f13] p-4 rounded-xl border border-white/5">
                                <div>
                                    <label className="block text-xs font-bold text-cyan-400 uppercase tracking-wider">
                                        Prasetel Ucapan Kustomer (Tamu)
                                    </label>
                                    <p className="text-[11px] text-gray-500 mt-0.5">Muncul di portal mobile kustomer</p>
                                </div>
                                
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                                    {templates.map((tpl, index) => (
                                        <div key={index} className="flex items-center justify-between bg-[#18181f] border border-white/5 px-3 py-2 rounded-lg">
                                            <span className="text-xs text-gray-300 italic truncate max-w-[200px]">"{tpl}"</span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveTemplate(index)}
                                                className="text-gray-500 hover:text-rose-400"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex gap-1.5 pt-1">
                                    <input
                                        type="text"
                                        value={newTemplateInput}
                                        onChange={(e) => setNewTemplateInput(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && handleAddTemplate()}
                                        placeholder="Ketik ucapan baru..."
                                        className="flex-grow bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddTemplate}
                                        className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-3 py-2 rounded-lg text-xs"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                            </div>

                            {/* Kolom Kanan: Template Operator */}
                            <div className="space-y-4 bg-[#0f0f13] p-4 rounded-xl border border-white/5">
                                <div>
                                    <label className="block text-xs font-bold text-amber-400 uppercase tracking-wider">
                                        Prasetel Pengumuman Kru VJ/Operator
                                    </label>
                                    <p className="text-[11px] text-gray-500 mt-0.5">Muncul di dashboard HP internal kru</p>
                                </div>
                                
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                                    {operatorTemplates.map((tpl, index) => (
                                        <div key={index} className="flex items-center justify-between bg-[#18181f] border border-white/5 px-3 py-2 rounded-lg">
                                            <span className="text-xs text-gray-300 italic truncate max-w-[200px]">"{tpl}"</span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveOperatorTemplate(index)}
                                                className="text-gray-500 hover:text-rose-400"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex gap-1.5 pt-1">
                                    <input
                                        type="text"
                                        value={newOperatorInput}
                                        onChange={(e) => setNewOperatorInput(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && handleAddOperatorTemplate()}
                                        placeholder="Ketik instruksi kru..."
                                        className="flex-grow bg-[#18181f] border border-white/10 rounded-lg px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddOperatorTemplate}
                                        className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-2 rounded-lg text-xs"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Tombol Simpan */}
                        <div className="pt-4 border-t border-white/5 flex justify-end">
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={handleSave}
                                className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50 text-sm tracking-wide uppercase"
                            >
                                {isPending ? "Menyimpan..." : "Simpan Pengaturan"}
                                <ArrowRight size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: QR CODE GENERATOR */}
            {activeTab === "QR" && (
                <div className="bg-[#18181f] border border-white/5 p-6 rounded-2xl space-y-6 animate-fade-in">
                    <div className="border-b border-white/5 pb-4">
                        <h3 className="text-base font-bold text-cyan-400 uppercase tracking-wide flex items-center gap-2">
                            <QrCode size={20} />
                            <span>Pusat Cetak Stiker QR Code Room & Meja (Auto-Locking)</span>
                        </h3>
                        <p className="text-xs text-gray-400 mt-1">
                            Pindai stiker QR untuk mengunci otomatis pilihan room/meja kustomer, mencegah kesalahan input tagihan saweran.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="md:col-span-1 space-y-2 max-h-96 overflow-y-auto pr-2 custom-scrollbar border-r border-white/5">
                            {initialData.activeRooms?.map((room) => (
                                <button
                                    key={room.id}
                                    type="button"
                                    onClick={() => setSelectedRoomForQr(room)}
                                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-all text-xs flex justify-between items-center ${
                                        selectedRoomForQr?.id === room.id
                                            ? "bg-cyan-600/20 border border-cyan-500/40 text-cyan-300 font-bold"
                                            : "text-gray-400 hover:bg-white/5"
                                    }`}
                                >
                                    <span>{room.name}</span>
                                    <span className="text-[10px] bg-white/5 px-1.5 py-0.5 rounded text-gray-500 uppercase">{room.type}</span>
                                </button>
                            ))}
                        </div>

                        <div className="md:col-span-2 flex flex-col items-center justify-center bg-[#0f0f13] border border-white/5 rounded-2xl p-6 text-center">
                            {selectedRoomForQr && (
                                <div className="space-y-4 flex flex-col items-center">
                                    <div className="bg-white p-3 rounded-2xl shadow-xl border-4 border-cyan-500/20">
                                        <canvas ref={qrCanvasRef} className="rounded-lg block mx-auto"></canvas>
                                    </div>
                                    <h4 className="text-sm font-bold text-white uppercase">{selectedRoomForQr.name}</h4>
                                    <button
                                        type="button"
                                        onClick={downloadQrCode}
                                        className="flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-4 py-2 rounded-xl text-xs uppercase"
                                    >
                                        <Download size={14} /><span>Unduh PNG</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
