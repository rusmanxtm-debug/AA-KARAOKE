"use client";

import { Save, Mail, Server, Lock, User, Key, Send } from "lucide-react";
import { useState, useEffect, useTransition } from "react";
import { updateSettings } from "@/app/actions/settings";
import { useRouter } from "next/navigation";

export default function EmailSettingsClient({ initialSettings }: { initialSettings: Record<string, string> }) {
    const [settings, setSettings] = useState(initialSettings);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const [socket, setSocket] = useState<any>(null);
    const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
    const [isTesting, setIsTesting] = useState(false);

    useEffect(() => {
        const ioClient = require("socket.io-client");
        const skt = ioClient(`http://${window.location.hostname}`);
        setSocket(skt);

        skt.on("admin-email-test-result", (result: any) => {
            setIsTesting(false);
            setTestResult(result);
            if (result.success) alert("Connection Successful!");
            else alert("Connection Failed: " + result.message);
        });

        return () => {
            skt.disconnect();
        };
    }, []);

    const handleTestConnection = () => {
        if (!socket) return;
        setIsTesting(true);
        setTestResult(null);

        socket.emit("admin-action", {
            action: "test-email-config",
            config: {
                host: settings.SMTP_HOST,
                port: settings.SMTP_PORT,
                secure: settings.SMTP_SECURE === "true",
                user: settings.SMTP_USER,
                pass: settings.SMTP_PASS,
                from: settings.SMTP_FROM
            }
        });
    };

    const pushConfigToSocket = (newSettings: any) => {
        if (socket) {
            socket.emit("admin-action", {
                action: "update-email-config",
                config: {
                    host: newSettings.SMTP_HOST,
                    port: newSettings.SMTP_PORT,
                    secure: newSettings.SMTP_SECURE === "true",
                    user: newSettings.SMTP_USER,
                    pass: newSettings.SMTP_PASS,
                    from: newSettings.SMTP_FROM
                }
            });
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        const data = {
            SMTP_HOST: formData.get("SMTP_HOST") as string,
            SMTP_PORT: formData.get("SMTP_PORT") as string,
            SMTP_SECURE: formData.get("SMTP_SECURE") === "on" ? "true" : "false",
            SMTP_USER: formData.get("SMTP_USER") as string,
            SMTP_PASS: formData.get("SMTP_PASS") as string,
            SMTP_FROM: formData.get("SMTP_FROM") as string,
            EMAIL_RECIPIENT: formData.get("EMAIL_RECIPIENT") as string,
        };

        startTransition(async () => {
            // Save to DB
            await updateSettings(data);

            // Push to Socket Server
            pushConfigToSocket(data);

            router.refresh();
            alert("Settings saved and service updated!");
        });
    };

    const smtpPresets = {
        custom: { name: "Custom SMTP", host: "", port: "587", secure: false },
        gmail: { name: "Gmail", host: "smtp.gmail.com", port: "587", secure: false }, // TLS is standard for 587
        outlook: { name: "Outlook / Office 365", host: "smtp.office365.com", port: "587", secure: false },
        yahoo: { name: "Yahoo Mail", host: "smtp.mail.yahoo.com", port: "465", secure: true },
        zoho: { name: "Zoho Mail", host: "smtp.zoho.com", port: "465", secure: true }
    };

    const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const key = e.target.value as keyof typeof smtpPresets;
        if (key && smtpPresets[key]) {
            const preset = smtpPresets[key];
            // We can't easily update defaultValues of uncontrolled inputs, so we might need controlled state for these or just let user edit.
            // Better: Update state 'settings' which we passed as defaultValue? No, defaultValue only works on mount.
            // We should switch to controlled inputs for these fields OR use DOM manipulation (less react-y) OR simply key the inputs to force re-render (ugly).
            // Best: Switch inputs to be controlled by 'settings' state.
            setSettings(prev => ({
                ...prev,
                SMTP_HOST: preset.host,
                SMTP_PORT: preset.port,
                SMTP_SECURE: preset.secure ? "true" : "false"
            }));
        }
    };

    // Helper to detect preset from curren settings
    const currentPreset = Object.keys(smtpPresets).find(key =>
        key !== 'custom' && smtpPresets[key as keyof typeof smtpPresets].host === settings.SMTP_HOST
    ) || 'custom';


    return (
        <div className="max-w-4xl mx-auto">
            {/* ... Header ... */}
            <header className="mb-8">
                <h2 className="text-3xl font-bold text-white flex items-center gap-3">
                    <Mail className="text-violet-500" />
                    Email Reporting Setup
                </h2>
                <p className="text-gray-400">Configure SMTP settings to enable email reports.</p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-[#1a1a20] p-6 rounded-xl border border-white/10 shadow-sm space-y-6">
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <Server size={20} className="text-blue-400" /> SMTP Server
                    </h3>

                    {/* Preset Selection */}
                    <div className="space-y-2 mb-4">
                        <label className="text-sm font-bold text-gray-400">SMTP Provider</label>
                        <select
                            onChange={handlePresetChange}
                            defaultValue={currentPreset}
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                        >
                            {Object.entries(smtpPresets).map(([key, val]) => (
                                <option key={key} value={key}>{val.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">SMTP Host</label>
                            <input
                                name="SMTP_HOST"
                                type="text"
                                value={settings.SMTP_HOST || ""}
                                onChange={e => setSettings({ ...settings, SMTP_HOST: e.target.value })}
                                placeholder="smtp.gmail.com"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Port</label>
                                <input
                                    name="SMTP_PORT"
                                    type="number"
                                    value={settings.SMTP_PORT || "587"}
                                    onChange={e => setSettings({ ...settings, SMTP_PORT: e.target.value })}
                                    placeholder="587"
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                />
                            </div>
                            <div className="space-y-2 flex items-end pb-3">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        name="SMTP_SECURE"
                                        type="checkbox"
                                        checked={settings.SMTP_SECURE === "true"}
                                        onChange={e => setSettings({ ...settings, SMTP_SECURE: e.target.checked ? "true" : "false" })}
                                        className="w-5 h-5 rounded bg-[#111116] border-white/10 text-violet-600 focus:ring-violet-500"
                                    />
                                    <span className="text-sm font-bold text-gray-400">Use SSL/TLS</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Username / Email</label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                                <input
                                    name="SMTP_USER"
                                    type="text"
                                    defaultValue={settings.SMTP_USER}
                                    placeholder="your-email@gmail.com"
                                    className="w-full pl-10 bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Password / App Password</label>
                            <div className="relative">
                                <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                                <input
                                    name="SMTP_PASS"
                                    type="password"
                                    defaultValue={settings.SMTP_PASS}
                                    placeholder="••••••••"
                                    className="w-full pl-10 bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Sender Name (From)</label>
                        <input
                            name="SMTP_FROM"
                            type="text"
                            defaultValue={settings.SMTP_FROM || "AA POS System <no-reply@example.com>"}
                            placeholder="My Cafe <...>"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                        />
                    </div>
                </div>

                <div className="bg-[#1a1a20] p-6 rounded-xl border border-white/10 shadow-sm space-y-6">
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <Send size={20} className="text-green-400" /> Default Recipient
                    </h3>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Send Reports To</label>
                        <input
                            name="EMAIL_RECIPIENT"
                            type="email"
                            defaultValue={settings.EMAIL_RECIPIENT}
                            placeholder="admin@example.com"
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                        />
                        <p className="text-xs text-gray-500">Leaving this blank will prompt specifically or use logged-in user email if available.</p>
                    </div>
                </div>

                <div className="flex justify-end pt-4 gap-4">
                    <button
                        type="button"
                        onClick={handleTestConnection}
                        disabled={isTesting || isPending}
                        className="bg-white/5 hover:bg-white/10 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all border border-white/10 disabled:opacity-50"
                    >
                        {isTesting ? "Testing..." : "Test Connection"}
                    </button>
                    <button
                        type="submit"
                        disabled={isPending}
                        className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50"
                    >
                        <Save size={20} />
                        {isPending ? "Saving..." : "Save Configuration"}
                    </button>
                </div>
            </form>
        </div>
    );
}
