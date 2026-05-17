"use client";

import { Save, Volume2, Monitor, DollarSign, Lock } from "lucide-react";
import { useState, useEffect } from "react";

export default function SettingsPage() {
    const [theme, setTheme] = useState('dark');
    const [language, setLanguage] = useState('en');
    const [saveStatus, setSaveStatus] = useState('');

    useEffect(() => {
        // Load settings from localStorage
        const storedTheme = localStorage.getItem('theme') || 'dark';
        const storedLang = localStorage.getItem('language') || 'en';
        setTheme(storedTheme);
        setLanguage(storedLang);

        // Apply theme
        if (storedTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, []);

    const handleSave = () => {
        localStorage.setItem('theme', theme);
        localStorage.setItem('language', language);

        // Apply theme immediately
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }

        setSaveStatus('Settings saved successfully!');
        setTimeout(() => setSaveStatus(''), 3000);
    };

    return (
        <div className="p-8 max-w-4xl h-full overflow-y-auto">
            <header className="mb-10 flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-bold text-white">System Settings</h2>
                    <p className="text-gray-400">Configure global application preferences</p>
                </div>
                {saveStatus && (
                    <div className="bg-green-500/10 border border-green-500/20 text-green-500 px-4 py-2 rounded-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                        {saveStatus}
                    </div>
                )}
            </header>

            <div className="space-y-8 pb-8">
                {/* Section 1: General */}
                <div className="bg-[#111116] border border-white/10 rounded-2xl p-8">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                        <Monitor className="text-violet-500" /> Interface & Display
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm text-gray-400 block">Theme Mode</label>
                            <select
                                value={theme}
                                onChange={(e) => setTheme(e.target.value)}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="dark">Dark Mode</option>
                                <option value="light">Light Mode</option>
                            </select>
                            <p className="text-xs text-gray-600">Note: Light mode is currently in beta.</p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-400 block">Language</label>
                            <select
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value="en">English</option>
                                <option value="id">Indonesian (Bahasa)</option>
                            </select>
                            <p className="text-xs text-gray-600">Requires restart to apply fully.</p>
                        </div>
                    </div>
                </div>

                {/* Info about Admin-level settings */}
                <div className="bg-violet-500/10 border border-violet-500/20 rounded-2xl p-6 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-violet-500/20 flex items-center justify-center flex-shrink-0">
                        <DollarSign className="text-violet-400" size={20} />
                    </div>
                    <div>
                        <h4 className="text-white font-bold mb-1">Looking for Pricing Settings?</h4>
                        <p className="text-gray-400 text-sm">Room pricing, F&B menu prices, and other business configurations are managed in the <a href="/admin/settings" className="text-violet-400 underline hover:text-violet-300">Admin Settings</a> panel.</p>
                    </div>
                </div>

                {/* Section 3: Audio */}
                <div className="bg-[#111116] border border-white/10 rounded-2xl p-8">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                        <Volume2 className="text-cyan-500" /> Default Audio
                    </h3>

                    <div className="space-y-6">
                        <div>
                            <div className="flex justify-between text-sm text-gray-400 mb-2">
                                <span>Master Volume Limit</span>
                                <span>80%</span>
                            </div>
                            <input type="range" className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" defaultValue="80" />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end pt-4 sticky bottom-8">
                    <button
                        onClick={handleSave}
                        className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white px-8 py-4 rounded-xl font-bold flex items-center gap-3 shadow-lg shadow-violet-600/20 hover:scale-105 transition-transform"
                    >
                        <Save size={20} /> Save Changes
                    </button>
                </div>
            </div>
        </div>
    );
}
