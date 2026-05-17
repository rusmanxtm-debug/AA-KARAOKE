
import React, { useState, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import { Printer, Settings, Monitor, Globe, Smartphone, Save } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export type PrinterType = "BROWSER" | "FULLY_KIOSK" | "RAWBT" | "LAN" | "ANDROID_NATIVE";

interface PrinterSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentSettings: Record<string, string>;
    onSave: (settings: Record<string, string>) => void;
    onTestPrint: (settings: Record<string, string>) => void;
}

export default function PrinterSettingsModal({ isOpen, onClose, currentSettings, onSave, onTestPrint }: PrinterSettingsModalProps) {
    const { t } = useLanguage();
    const [printerType, setPrinterType] = useState<PrinterType>("BROWSER");
    const [printerAddress, setPrinterAddress] = useState("");
    const [cashierName, setCashierName] = useState("");
    const [autoPrint, setAutoPrint] = useState(false);
    const [paperSize, setPaperSize] = useState("80mm");

    useEffect(() => {
        if (isOpen) {
            setPrinterType((currentSettings.printer_type as PrinterType) || "BROWSER");
            setPrinterAddress(currentSettings.printer_address || "");
            setCashierName(currentSettings.cashier_name || "Admin");
            setAutoPrint(currentSettings.auto_print === "true");
            setPaperSize(currentSettings.paper_size || "80mm");
        }
    }, [isOpen, currentSettings]);

    const handleSave = () => {
        onSave({
            printer_type: printerType,
            printer_address: printerAddress,
            cashier_name: cashierName,
            auto_print: autoPrint ? "true" : "false",
            paper_size: paperSize
        });
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Printer & Cashier Setup" maxWidth="max-w-md">
            <div className="space-y-6">

                {/* Connection Type Selection */}
                <div className="space-y-3">
                    <label className="text-sm font-bold text-gray-400 uppercase block">Connection Method</label>
                    <div className="grid grid-cols-1 gap-3">
                        <button
                            onClick={() => setPrinterType("BROWSER")}
                            className={`flex items-center gap-4 p-4 rounded-xl border transition-all text-left ${printerType === "BROWSER"
                                ? "bg-violet-600/20 border-violet-500 text-white"
                                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${printerType === "BROWSER" ? "bg-violet-500" : "bg-gray-700"}`}>
                                <Globe size={20} className="text-white" />
                            </div>
                            <div>
                                <div className="font-bold text-sm">Browser Print</div>
                                <div className="text-xs opacity-70">Use standard browser print dialog</div>
                            </div>
                        </button>

                        <button
                            onClick={() => setPrinterType("FULLY_KIOSK")}
                            className={`flex items-center gap-4 p-4 rounded-xl border transition-all text-left ${printerType === "FULLY_KIOSK"
                                ? "bg-violet-600/20 border-violet-500 text-white"
                                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${printerType === "FULLY_KIOSK" ? "bg-violet-500" : "bg-gray-700"}`}>
                                <Monitor size={20} className="text-white" />
                            </div>
                            <div>
                                <div className="font-bold text-sm">Fully Kiosk (Android)</div>
                                <div className="text-xs opacity-70">Direct print via Fully Kiosk JS Interface</div>
                            </div>
                        </button>

                        <button
                            onClick={() => setPrinterType("RAWBT")}
                            className={`flex items-center gap-4 p-4 rounded-xl border transition-all text-left ${printerType === "RAWBT"
                                ? "bg-violet-600/20 border-violet-500 text-white"
                                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${printerType === "RAWBT" ? "bg-violet-500" : "bg-gray-700"}`}>
                                <Smartphone size={20} className="text-white" />
                            </div>
                            <div>
                                <div className="font-bold text-sm">RawBT App</div>
                                <div className="text-xs opacity-70">Send via RawBT URI Scheme</div>
                            </div>
                        </button>

                        <button
                            onClick={() => setPrinterType("LAN")}
                            className={`flex items-center gap-4 p-4 rounded-xl border transition-all text-left ${printerType === "LAN"
                                ? "bg-violet-600/20 border-violet-500 text-white"
                                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${printerType === "LAN" ? "bg-violet-500" : "bg-gray-700"}`}>
                                <Settings size={20} className="text-white" />
                            </div>
                            <div>
                                <div className="font-bold text-sm">Direct LAN (Server)</div>
                                <div className="text-xs opacity-70">Direct TCP Print (No App)</div>
                            </div>
                        </button>

                        <button
                            onClick={() => setPrinterType("ANDROID_NATIVE")}
                            className={`flex items-center gap-4 p-4 rounded-xl border transition-all text-left ${printerType === "ANDROID_NATIVE"
                                ? "bg-violet-600/20 border-violet-500 text-white"
                                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${printerType === "ANDROID_NATIVE" ? "bg-violet-500" : "bg-gray-700"}`}>
                                <Smartphone size={20} className="text-white" />
                            </div>
                            <div>
                                <div className="font-bold text-sm">Android Native App (Recommended)</div>
                                <div className="text-xs opacity-70">Direct Bluetooth/USB via APK wrapper</div>
                            </div>
                        </button>
                    </div>
                </div>



                {/* Cashier Name Setting */}
                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-400 uppercase block">Cashier / Terminal Name</label>
                    <input
                        type="text"
                        value={cashierName}
                        onChange={(e) => setCashierName(e.target.value)}
                        placeholder="e.g. Kasir 1"
                        className="w-full p-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-600 focus:outline-none focus:border-violet-500 transition-colors"
                    />
                </div>

                {/* Store Name & Address */}
                <div className="bg-white/5 border border-white/10 p-4 rounded-xl space-y-2">
                    <div className="text-sm font-bold text-gray-400 uppercase">Receipt Header</div>
                    <div className="text-xs text-gray-400">
                        Company Name and Address are now managed in <span className="text-violet-400 font-bold">Admin Settings</span>.
                    </div>
                </div>

                {/* Native Bluetooth Selection */}
                {printerType === "ANDROID_NATIVE" && (
                    <div className="space-y-3 bg-violet-500/10 border border-violet-500/20 p-4 rounded-xl">
                        <label className="text-sm font-bold text-violet-300 uppercase block">Bluetooth Device (NATIVE)</label>

                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={printerAddress}
                                onChange={(e) => setPrinterAddress(e.target.value)}
                                placeholder="AA:BB:CC:11:22:33"
                                className="flex-1 bg-black/20 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono text-sm"
                            />
                            <button
                                onClick={() => {
                                    if ((window as any).AndroidPrint) {
                                        try {
                                            // 1. Check/Request Permissions
                                            // The Java interface now has checkPermissions() and requestPermissions()

                                            const devicesStr = (window as any).AndroidPrint.getBondedDevices();
                                            const devices = JSON.parse(devicesStr);

                                            // Check if backend returned explicit permission error
                                            if (devices.error === "PERMISSION_MISSING" || devices.error === "PERMISSION_DENIED") {
                                                alert("Izin Bluetooth dibutuhkan. Mohon klik Allow/Izinkan pada popup.");
                                                (window as any).AndroidPrint.requestPermissions();
                                                return;
                                            }

                                            if (devices.length === 0) {
                                                // If empty, it might still be a permission issue in some edge cases or just no devices
                                                const retry = confirm("Tidak ada perangkat Bluetooth ditemukan atau Izin belum diberikan.\n\nPASTIKAN:\n1. Bluetooth sudah NYALA.\n2. Printer sudah di-PAIRING di Settingan HP.\n3. Izin 'Nearby Devices' sudah diberikan.\n\nKlik OK untuk Request Izin lagi.");
                                                if (retry) {
                                                    (window as any).AndroidPrint.requestPermissions();
                                                }
                                            } else {
                                                let msg = "Ditemukan Perangkat:\n";
                                                devices.forEach((d: any, i: number) => msg += `${i + 1}. ${d.name} (${d.address})\n`);
                                                const choice = prompt(msg + "\nMasukkan nomor untuk memilih:");
                                                if (choice) {
                                                    const idx = parseInt(choice) - 1;
                                                    if (devices[idx]) setPrinterAddress(devices[idx].address);
                                                }
                                            }
                                        } catch (e: any) {
                                            alert("Error getting devices: " + e.message);
                                        }
                                    } else {
                                        alert("Native Interface not found. Are you on the generated APK?");
                                    }
                                }}
                                className="bg-violet-600 hover:bg-violet-700 text-white px-4 rounded-xl font-bold text-sm"
                            >
                                SCAN
                            </button>
                        </div>
                        <p className="text-xs text-gray-400">
                            * Pair printer in Android Bluetooth Settings first.<br />
                            * Click SCAN to pick from paired devices.
                        </p>
                    </div>
                )}

                {/* Printer Address Input (Required for LAN and RAWBT) */}
                {(printerType === "LAN" || printerType === "RAWBT") && (
                    <div className="space-y-2">
                        <div>
                            <label className="block text-sm font-bold text-gray-400 uppercase mb-2">Printer IP / Address</label>
                            <input
                                type="text"
                                value={printerAddress}
                                onChange={(e) => setPrinterAddress(e.target.value)}
                                placeholder={printerType === 'RAWBT' ? "ws://localhost:40213" : "192.168.1.87"}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-violet-500"
                            />
                            {printerType === 'RAWBT' && (
                                <p className="text-xs text-gray-400 mt-1">Default: ws://localhost:40213 (Atau coba 9100 jika Settings RawBT 9100)</p>
                            )}
                        </div>
                        {['LAN', 'RAWBT'].includes(printerType) && (
                            <div className="text-xs text-orange-400">
                                * Printer must be on the same network as the Server.
                            </div>
                        )}
                    </div>
                )}

                {/* Specific Settings */}
                {printerType === "FULLY_KIOSK" && (
                    <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl text-xs text-blue-200">
                        <p className="font-bold mb-1">Fully Kiosk Setup:</p>
                        <ul className="list-disc pl-4 space-y-1 opacity-80">
                            <li>Ensure Blueprint BP-Lite80 is connected via Bluetooth/USB to Android device.</li>
                            <li>Enable "Javascript Interface" in Fully Kiosk Settings.</li>
                            <li>Configure "Recommended Settings" in Fully Kiosk for best results.</li>
                        </ul>
                    </div>
                )}

                {/* Auto Print Toggle */}
                <div className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl">
                    <div className="flex items-center gap-3">
                        <Printer size={20} className="text-gray-400" />
                        <div>
                            <div className="font-bold text-sm text-white">Auto-Print Receipt</div>
                            <div className="text-xs text-gray-500">Automatically print after payment</div>
                        </div>
                    </div>
                    <button
                        onClick={() => setAutoPrint(!autoPrint)}
                        className={`w-12 h-6 rounded-full transition-colors relative ${autoPrint ? 'bg-green-500' : 'bg-gray-700'}`}
                    >
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${autoPrint ? 'left-7' : 'left-1'}`} />
                    </button>
                </div>

                {/* Paper Size Setting */}
                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-400 uppercase block">Paper Size</label>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => setPaperSize("80mm")}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${paperSize === "80mm" ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400'}`}
                        >
                            80mm (Standard)
                        </button>
                        <button
                            onClick={() => setPaperSize("58mm")}
                            className={`p-3 rounded-xl border text-sm font-bold transition-all ${paperSize === "58mm" ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400'}`}
                        >
                            58mm (Small)
                        </button>
                    </div>
                </div>

                <div className="pt-4 flex flex-col gap-3">
                    <button
                        onClick={() => onTestPrint({
                            printer_type: printerType,
                            printer_address: printerAddress,
                            cashier_name: cashierName,
                            auto_print: autoPrint ? "true" : "false",
                            paper_size: paperSize
                        })}
                        className="w-full py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                        <Printer size={20} className="text-violet-400" />
                        Test Print
                    </button>

                    <button
                        onClick={handleSave}
                        className="w-full py-4 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-violet-600/20"
                    >
                        <Save size={20} />
                        Save Configuration
                    </button>
                </div>
            </div>
        </Modal >
    );
}
