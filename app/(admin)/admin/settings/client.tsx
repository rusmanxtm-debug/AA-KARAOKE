"use client";

import { useState, useTransition, useEffect } from "react";
import { Save, Store, User, Camera, Smartphone, CreditCard, RefreshCw, LogOut, CheckCircle, XCircle, QrCode, DollarSign, Shield, Key } from "lucide-react";
import { updateSettings, getServerLocalIp, getLicenseInfo, clearTransactions } from "@/app/actions/settings";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import io from "socket.io-client";

export default function SettingsClient({ initialSettings }: { initialSettings: Record<string, string> }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [settings, setSettings] = useState({
        storeName: "AA Karaoke System",
        storeAddress: "123 Karaoke St",
        storePhone: "+62 812 3456 7890",
        priceStandard: "100000",
        priceVip: "250000",
        priceVvip: "500000",
        serviceRate: "5",
        taxRate: "11",
        autoLogout: "30",
        retention: "1y",
        midtrans_env: "sandbox",
        serverIp: "",
        admin_phone_1: "",
        admin_phone_2: "",
        admin_phone_3: "",
        midtrans_merchant_id: "",
        midtrans_client_key: "",
        midtrans_server_key: "",
        qris_fee_percent: "0",
        LICENSE_KEY: "", // Add License Key
        ...initialSettings
    });
    const [activeTab, setActiveTab] = useState("general");

    // License State
    const [licenseInfo, setLicenseInfo] = useState<{ machineId: string, status: any }>({ machineId: "Loading...", status: { valid: false } });

    useEffect(() => {
        getLicenseInfo().then(info => {
            setLicenseInfo(info);
            // Don't overwrite LICENSE_KEY from settings if user is typing, but usually it's masked or from DB
            if (info.licenseKey) {
                // We keep the masked key from server or rely on initialSettings
            }
        });
    }, []);

    // WA State
    const [waStatus, setWaStatus] = useState("DISCONNECTED");
    const [waQr, setWaQr] = useState<string | null>(null);
    const [socket, setSocket] = useState<any>(null);
    const [socketConnected, setSocketConnected] = useState(false);

    useEffect(() => {
        // Connect to Socket for WA
        const socketInstance = io(`http://${window.location.hostname}`);
        setSocket(socketInstance);

        socketInstance.on("connect", () => {
            console.log("Connected to socket");
            setSocketConnected(true);
            socketInstance.emit("admin-action", { action: "get-wa-status" });
        });

        socketInstance.on("disconnect", () => {
            console.log('Socket Disconnected');
            setSocketConnected(false);
        });

        socketInstance.on('connect_error', (err) => {
            console.error('Socket Connection Error:', err);
            setSocketConnected(false);
        });

        socketInstance.on("admin-wa-status", (status: string) => {
            setWaStatus(status);
        });

        socketInstance.on("admin-wa-qr", (qrRaw: string) => {
            console.log("Received QR");
            QRCode.toDataURL(qrRaw, (err, url) => {
                if (!err) setWaQr(url);
            });
        });

        return () => {
            socketInstance.disconnect();
        };
    }, []);

    const handleWaAction = (action: string) => {
        if (socket) {
            socket.emit("admin-action", { action });
        }
    };

    const handleChange = (key: string, value: string) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        startTransition(async () => {
            try {
                await updateSettings(settings);
                alert("Settings saved successfully!"); // Feedback success
                router.refresh();
            } catch (error) {
                console.error("Failed to save settings:", error);
                alert("Failed to save settings. Please check console for details.");
            }
        });
    };

    return (
        <div className="space-y-6">
            {/* Tabs */}
            <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                    onClick={() => setActiveTab("general")}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "general" ? "bg-violet-600 text-white" : "text-gray-400 hover:bg-white/5"}`}
                >
                    General
                </button>
                <button
                    onClick={() => setActiveTab("integrations")}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "integrations" ? "bg-violet-600 text-white" : "text-gray-400 hover:bg-white/5"}`}
                >
                    Integrations (WA & Pay)
                </button>
                <button
                    onClick={() => setActiveTab("license")}
                    className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "license" ? "bg-violet-600 text-white" : "text-gray-400 hover:bg-white/5"}`}
                >
                    License & Activation
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
                {activeTab === "general" && (
                    <div className="space-y-6">
                        {/* Store Info */}
                        <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                <Store className="text-violet-500" /> Store Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-400">Store Name</label>
                                    <input name="storeName" type="text" value={settings.storeName || "AA Karaoke System"} onChange={e => handleChange('storeName', e.target.value)} className="w-full px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-400">Address</label>
                                    <input name="storeAddress" type="text" value={settings.storeAddress || "123 Karaoke St"} onChange={e => handleChange('storeAddress', e.target.value)} className="w-full px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-400">Phone</label>
                                    <input name="storePhone" type="text" value={settings.storePhone || "+62 812 3456 7890"} onChange={e => handleChange('storePhone', e.target.value)} className="w-full px-4 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                </div>
                            </div>
                        </div>

                        {/* System Prefs */}
                        <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                <QrCode className="text-purple-500" /> System Preferences
                            </h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-white font-medium">Automatic Logout</div>
                                        <div className="text-gray-400 text-sm">Automatically log out inactive staff after period</div>
                                    </div>
                                    <select name="autoLogout" value={settings.autoLogout || "30"} onChange={e => handleChange('autoLogout', e.target.value)} className="px-3 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:outline-none">
                                        <option value="15">15 Minutes</option>
                                        <option value="30">30 Minutes</option>
                                        <option value="60">1 Hour</option>
                                        <option value="never">Never</option>
                                    </select>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-white font-medium">Data Retention</div>
                                        <div className="text-gray-400 text-sm">How long to keep transaction logs</div>
                                    </div>
                                    <select name="retention" value={settings.retention || "1y"} onChange={e => handleChange('retention', e.target.value)} className="px-3 py-2 bg-[#111116] border border-white/10 rounded-lg text-white focus:outline-none">
                                        <option value="1y">1 Year</option>
                                        <option value="3y">3 Years</option>
                                        <option value="forever">Forever</option>
                                    </select>
                                </div>

                                <div className="pt-4 border-t border-white/5 space-y-2">
                                    <label className="text-white font-medium">Server IP Address (for Mobile QR)</label>
                                    <p className="text-gray-400 text-sm">Enter the local IP address of this server (e.g. 192.168.1.XX) to ensure QR codes work correctly on mobile devices.</p>
                                    <div className="flex gap-2">
                                        <input
                                            name="serverIp"
                                            type="text"
                                            value={settings.serverIp || ""}
                                            onChange={e => handleChange('serverIp', e.target.value)}
                                            className="w-full px-4 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-white focus:ring-2 focus:ring-violet-600 focus:outline-none placeholder-gray-600"
                                            placeholder="Auto-detect (Recommended only if static)"
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const ip = await getServerLocalIp();
                                                if (ip) handleChange('serverIp', ip);
                                            }}
                                            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-bold whitespace-nowrap transition-colors"
                                        >
                                            Auto Detect
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Room Pricing Defaults */}
                        <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                <Camera className="text-orange-500" /> Default Room Pricing
                            </h3>
                            <p className="text-sm text-gray-400 mb-4">These are default values displayed. Actual pricing is controlled in Rooms &gt; Pricing.</p>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                    <div className="text-white font-medium">Standard Room Rate</div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-gray-500 text-sm">Rp</span>
                                        <input name="priceStandard" type="number" value={settings.priceStandard || "100000"} onChange={e => handleChange('priceStandard', e.target.value)} className="w-32 px-3 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-right text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                    </div>
                                </div>
                                <div className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                    <div className="text-white font-medium">VIP Room Rate</div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-gray-500 text-sm">Rp</span>
                                        <input name="priceVip" type="number" value={settings.priceVip || "250000"} onChange={e => handleChange('priceVip', e.target.value)} className="w-32 px-3 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-right text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                    </div>
                                </div>
                                <div className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                    <div className="text-white font-medium">VVIP Room Rate</div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-gray-500 text-sm">Rp</span>
                                        <input name="priceVvip" type="number" value={settings.priceVvip || "500000"} onChange={e => handleChange('priceVvip', e.target.value)} className="w-32 px-3 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-right text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                    </div>
                                </div>
                            </div>
                        </div>


                        {/* Tax & Service Configuration */}
                        <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                <DollarSign className="text-green-500" /> Tax & Service Rates
                            </h3>
                            <p className="text-sm text-gray-400 mb-4">Set the global percentage for Tax (PB1) and Service Charge.</p>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                    <div className="text-white font-medium">Service Charge</div>
                                    <div className="flex items-center gap-2">
                                        <input name="serviceRate" type="number" step="0.5" value={settings.serviceRate || "5"} onChange={e => handleChange('serviceRate', e.target.value)} className="w-24 px-3 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-right text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                        <span className="text-gray-500 text-sm font-bold">%</span>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between p-4 bg-[#111116] rounded-xl border border-white/5">
                                    <div className="text-white font-medium">Tax (PB1)</div>
                                    <div className="flex items-center gap-2">
                                        <input name="taxRate" type="number" step="0.5" value={settings.taxRate || "11"} onChange={e => handleChange('taxRate', e.target.value)} className="w-24 px-3 py-2 bg-[#1a1a20] border border-white/10 rounded-lg text-right text-white focus:ring-2 focus:ring-violet-600 focus:outline-none" />
                                        <span className="text-gray-500 text-sm font-bold">%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )
                }

                {
                    activeTab === "integrations" && (
                        <div className="space-y-6">
                            {/* Socket Connection Error */}
                            {!socketConnected && (
                                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-center gap-3 text-red-500">
                                    <XCircle size={20} />
                                    <div className="text-sm font-bold">
                                        Cannot connect to Server. Please ensure 'start-server.bat' is running.
                                    </div>
                                </div>
                            )}

                            {/* WhatsApp Integration */}
                            <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                                <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                    <Smartphone className="text-green-500" /> WhatsApp Integration
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                                    <div>
                                        <p className="text-gray-400 text-sm mb-4">
                                            Scan the QR code to connect the system's WhatsApp account for notifications.
                                            This runs on the server.
                                        </p>
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className={`w-3 h-3 rounded-full ${waStatus === 'CONNECTED' || waStatus === 'AUTHENTICATED' ? 'bg-green-500' :
                                                waStatus.includes('INITIALIZING') ? 'bg-yellow-500 animate-pulse' :
                                                    waStatus === 'SCAN_QR' ? 'bg-blue-500' : 'bg-red-500'
                                                }`}></div>
                                            <span className="font-mono font-bold text-xs">{waStatus}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button type="button" onClick={() => handleWaAction('wa-restart')} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-xs font-bold flex items-center gap-2">
                                                <RefreshCw size={14} /> Restart Service
                                            </button>
                                            <button type="button" onClick={() => handleWaAction('wa-logout')} className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs font-bold flex items-center gap-2">
                                                <LogOut size={14} /> Logout
                                            </button>
                                            <button type="button" onClick={() => {
                                                if (confirm("This will delete the current session files and restart. Use only if stuck.")) {
                                                    handleWaAction('wa-hard-reset');
                                                }
                                            }} className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs font-bold flex items-center gap-2">
                                                <XCircle size={14} /> Hard Reset
                                            </button>
                                        </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-xl w-48 h-48 flex items-center justify-center mx-auto md:mx-0 overflow-hidden relative">
                                        {waStatus === 'CONNECTED' || waStatus === 'AUTHENTICATED' ? (
                                            <div className="text-center text-green-600">
                                                <CheckCircle size={48} className="mx-auto mb-2" />
                                                <span className="font-bold text-xs">CONNECTED</span>
                                            </div>
                                        ) : waQr && (waStatus === 'SCAN_QR' || waStatus === 'DISCONNECTED') ? (
                                            <img src={waQr} alt="WA QR" className="w-full h-full object-contain" />
                                        ) : (
                                            <div className="text-center text-gray-400">
                                                <RefreshCw size={24} className="mx-auto mb-2 animate-spin" />
                                                <span className="text-xs">
                                                    {waStatus.includes('INITIALIZING') ? 'Initializing...' : 'Waiting for QR...'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Admin Numbers */}
                            <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                                <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                    <User className="text-blue-500" /> Admin Report Numbers
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Admin 1 (WhatsApp)</label>
                                        <input
                                            type="text"
                                            value={settings.admin_phone_1 || ""}
                                            onChange={(e) => handleChange("admin_phone_1", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                                            placeholder="e.g. 628123456789"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Admin 2</label>
                                        <input
                                            type="text"
                                            value={settings.admin_phone_2 || ""}
                                            onChange={(e) => handleChange("admin_phone_2", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                                            placeholder="e.g. 62812..."
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Admin 3</label>
                                        <input
                                            type="text"
                                            value={settings.admin_phone_3 || ""}
                                            onChange={(e) => handleChange("admin_phone_3", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                                            placeholder="e.g. 62812..."
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Midtrans Configuration */}
                            <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                                <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                    <CreditCard className="text-sky-500" /> Midtrans Payment Gateway
                                </h3>
                                <div className="grid grid-cols-1 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Merchant ID</label>
                                        <input
                                            type="text"
                                            value={settings.midtrans_merchant_id || ""}
                                            onChange={(e) => handleChange("midtrans_merchant_id", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-sky-500 transition-colors font-mono"
                                            placeholder="G...."
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Client Key</label>
                                        <input
                                            type="text"
                                            value={settings.midtrans_client_key || ""}
                                            onChange={(e) => handleChange("midtrans_client_key", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-sky-500 transition-colors font-mono"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Server Key</label>
                                        <input
                                            type="password"
                                            value={settings.midtrans_server_key || ""}
                                            onChange={(e) => handleChange("midtrans_server_key", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-sky-500 transition-colors font-mono"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">Environment</label>
                                        <select
                                            value={settings.midtrans_env || "sandbox"}
                                            onChange={(e) => handleChange("midtrans_env", e.target.value)}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-sky-500 transition-colors"
                                        >
                                            <option value="sandbox">Sandbox (Test)</option>
                                            <option value="production">Production</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-400">QRIS Fee / Bunga (%)</label>
                                        <p className="text-xs text-gray-500">Biaya tambahan yang dikenakan saat pelanggan membayar menggunakan QRIS. Set 0 untuk tidak ada biaya.</p>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                max="100"
                                                value={settings.qris_fee_percent || "0"}
                                                onChange={(e) => handleChange("qris_fee_percent", e.target.value)}
                                                className="w-32 bg-black/20 border border-white/10 rounded-xl p-3 text-white text-right focus:outline-none focus:border-sky-500 transition-colors font-mono"
                                            />
                                            <span className="text-gray-400 font-bold">%</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )
                }



                {activeTab === "license" && (
                    <div className="space-y-6">
                        <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 space-y-6">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                                <Shield className="text-yellow-500" /> License & Activation
                            </h3>

                            {/* Status Banner */}
                            <div className={`p-4 rounded-xl border flex items-center gap-3 ${licenseInfo.status.valid ? "bg-green-500/10 border-green-500/20 text-green-500" : "bg-red-500/10 border-red-500/20 text-red-500"}`}>
                                {licenseInfo.status.valid ? <CheckCircle size={24} /> : <XCircle size={24} />}
                                <div>
                                    <div className="font-bold text-lg">{licenseInfo.status.valid ? "License Active" : "License Invalid / Not Activated"}</div>
                                    <div className="text-sm opacity-80">
                                        {licenseInfo.status.valid
                                            ? `Allowed: ${licenseInfo.status.data?.maxRooms || "Unlimited"} Rooms, ${licenseInfo.status.data?.maxTables || 0} Tables`
                                            : "You are running on Trial Mode (Max 1 Room, 1 Table)."}
                                        {licenseInfo.status.message && ` (${licenseInfo.status.message})`}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Machine ID (Hardware ID)</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            readOnly
                                            value={licenseInfo.machineId}
                                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white font-mono opacity-70 cursor-not-allowed"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const text = licenseInfo.machineId;
                                                if (navigator.clipboard && navigator.clipboard.writeText) {
                                                    navigator.clipboard.writeText(text).then(() => alert("Machine ID Copied!"));
                                                } else {
                                                    // Fallback for insecure contexts (HTTP)
                                                    const textArea = document.createElement("textarea");
                                                    textArea.value = text;
                                                    textArea.style.position = "fixed";
                                                    textArea.style.left = "-9999px";
                                                    document.body.appendChild(textArea);
                                                    textArea.focus();
                                                    textArea.select();
                                                    try {
                                                        document.execCommand('copy');
                                                        alert("Machine ID Copied!");
                                                    } catch (err) {
                                                        console.error('Fallback: Oops, unable to copy', err);
                                                        alert("Manual copy required (Clipboard API unavailable)");
                                                    }
                                                    document.body.removeChild(textArea);
                                                }
                                            }}
                                            className="px-4 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-white transition-colors"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500">Send this ID to the administrator to generate your license key.</p>
                                </div>

                                <div className="pt-4 border-t border-white/5 space-y-2">
                                    <label className="text-sm font-bold text-gray-400">Activation Key</label>
                                    <textarea
                                        name="LICENSE_KEY"
                                        value={settings.LICENSE_KEY || ""}
                                        onChange={(e) => handleChange("LICENSE_KEY", e.target.value)}
                                        className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white font-mono focus:outline-none focus:border-yellow-500 transition-colors h-32"
                                        placeholder="Paste your license key here..."
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Sticky Save Button */}
                <div className="sticky bottom-0 pt-4 bg-[#050508]/80 backdrop-blur-xl border-t border-white/10 flex justify-end">
                    <button
                        type="submit"
                        disabled={isPending}
                        className="px-8 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                        {isPending ? (
                            <>
                                <RefreshCw className="animate-spin" size={20} /> Saving...
                            </>
                        ) : (
                            <>
                                <Save size={20} /> Save Settings
                            </>
                        )}
                    </button>
                </div>
            </form >


            {/* Danger Zone */}
            {activeTab === "general" && (
                <div className="bg-red-900/10 border border-red-500/20 rounded-2xl p-6 space-y-6 mt-8">
                    <h3 className="text-xl font-bold flex items-center gap-2 text-red-500">
                        <XCircle className="text-red-500" /> Danger Zone
                    </h3>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-white font-medium">Clear All Transactions</div>
                                <div className="text-red-300 text-sm">
                                    Permanently delete all Orders, Sessions, Shifts, and History.
                                    <br />This cannot be undone. Master data (Rooms, products) will remain.
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (confirm("ARE YOU SURE? This will wipe all sales data!")) {
                                        if (confirm("Double check: This cannot be undone. Proceed?")) {
                                            const pwd = prompt("SECURITY CHECK: Enter Administrator Password to confirm wipe:");
                                            if (pwd === "Superuser99") {
                                                startTransition(async () => {
                                                    await clearTransactions();
                                                    alert("All transactions have been cleared.");
                                                    window.location.reload();
                                                });
                                            } else if (pwd !== null) {
                                                alert("Wrong Password! Action cancelled.");
                                            }
                                        }
                                    }
                                }}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold"
                            >
                                Clear Data
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
