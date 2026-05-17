"use client";

import { useState, useTransition } from "react";
import { updateBranchSettings, batchUpdateBranchProductPrices } from "@/app/actions/organization";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Store, Tags } from "lucide-react";

export default function BranchConfigClient({ 
    branch, 
    initialSettings, 
    branchPrices, 
    products 
}: { 
    branch: any, 
    initialSettings: Record<string, string>, 
    branchPrices: any[], 
    products: any[] 
}) {
    const [activeTab, setActiveTab] = useState<"GENERAL" | "PRICING">("GENERAL");
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Settings State
    const [settings, setSettings] = useState({
        storeName: initialSettings.storeName || "",
        storeAddress: initialSettings.storeAddress || "",
        storePhone: initialSettings.storePhone || "",
        taxRate: initialSettings.taxRate || "",
        serviceRate: initialSettings.serviceRate || ""
    });

    // Pricing State
    const [prices, setPrices] = useState<Record<number, string>>(
        branchPrices.reduce((acc, bp) => {
            acc[bp.productId] = bp.price.toString();
            return acc;
        }, {} as Record<number, string>)
    );

    const handleSaveSettings = () => {
        startTransition(async () => {
            await updateBranchSettings(branch.id, settings);
            alert("Settings saved successfully!");
            router.refresh();
        });
    };

    const handleSavePricing = () => {
        startTransition(async () => {
            const batchData = Object.entries(prices).map(([productId, priceStr]) => ({
                productId: Number(productId),
                price: priceStr && priceStr.trim() !== "" ? Number(priceStr) : null
            }));
            await batchUpdateBranchProductPrices(branch.id, batchData);
            alert("Pricing overrides saved successfully!");
            router.refresh();
        });
    };

    const categories = Array.from(new Set(products.map(p => p.category)));

    return (
        <div className="max-w-6xl mx-auto">
            <header className="mb-8">
                <Link href="/admin/settings/branches" className="text-violet-400 hover:text-violet-300 flex items-center gap-2 mb-4 w-fit">
                    <ArrowLeft size={16} /> Back to Branches
                </Link>
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-3xl font-bold text-white flex items-center gap-3">
                            <span className="bg-violet-600 w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-lg shadow-violet-600/20">
                                {branch.name.charAt(0)}
                            </span>
                            {branch.name} Configuration
                        </h2>
                        <p className="text-gray-400 mt-2">Manage tax, store profile, and product pricing specific to this branch.</p>
                    </div>
                </div>
            </header>

            {/* Tabs */}
            <div className="flex space-x-1 border-b border-white/10 mb-8">
                <button
                    onClick={() => setActiveTab("GENERAL")}
                    className={`flex items-center gap-2 px-6 py-3 font-medium text-sm transition-all border-b-2 ${
                        activeTab === "GENERAL" 
                            ? "border-violet-500 text-violet-400" 
                            : "border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-700"
                    }`}
                >
                    <Store size={18} /> General Settings
                </button>
                <button
                    onClick={() => setActiveTab("PRICING")}
                    className={`flex items-center gap-2 px-6 py-3 font-medium text-sm transition-all border-b-2 ${
                        activeTab === "PRICING" 
                            ? "border-violet-500 text-violet-400" 
                            : "border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-700"
                    }`}
                >
                    <Tags size={18} /> Pricing Overrides
                </button>
            </div>

            {/* General Settings Tab */}
            {activeTab === "GENERAL" && (
                <div className="bg-[#1a1a20] rounded-xl border border-white/10 p-6 space-y-6">
                    <h3 className="text-xl font-bold text-white mb-4">Branch Defaults</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Store Name on Receipt</label>
                            <input 
                                value={settings.storeName}
                                onChange={(e) => setSettings({...settings, storeName: e.target.value})}
                                placeholder="Leave empty for global default"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Store Phone Number</label>
                            <input 
                                value={settings.storePhone}
                                onChange={(e) => setSettings({...settings, storePhone: e.target.value})}
                                placeholder="Leave empty for global default"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-bold text-gray-400">Store Address on Receipt</label>
                            <textarea 
                                value={settings.storeAddress}
                                onChange={(e) => setSettings({...settings, storeAddress: e.target.value})}
                                placeholder="Leave empty for global default"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                rows={3}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Tax Rate (%)</label>
                            <input 
                                type="number" step="any"
                                value={settings.taxRate}
                                onChange={(e) => setSettings({...settings, taxRate: e.target.value})}
                                placeholder="e.g. 11 (Leave empty for global)"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Service Rate (%)</label>
                            <input 
                                type="number" step="any"
                                value={settings.serviceRate}
                                onChange={(e) => setSettings({...settings, serviceRate: e.target.value})}
                                placeholder="e.g. 5 (Leave empty for global)"
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                            />
                        </div>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex justify-end">
                        <button 
                            onClick={handleSaveSettings}
                            disabled={isPending}
                            className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50"
                        >
                            <Save size={20} /> {isPending ? "Saving..." : "Save Settings"}
                        </button>
                    </div>
                </div>
            )}

            {/* Pricing Overrides Tab */}
            {activeTab === "PRICING" && (
                <div className="space-y-8">
                    <div className="flex justify-between items-center bg-[#1a1a20] p-4 rounded-xl border border-white/10">
                        <p className="text-gray-400">Leave price empty to use the <strong className="text-white">Global Default Price</strong>.</p>
                        <button 
                            onClick={handleSavePricing}
                            disabled={isPending}
                            className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20 disabled:opacity-50"
                        >
                            <Save size={20} /> {isPending ? "Saving..." : "Save Pricing"}
                        </button>
                    </div>

                    {categories.map((category) => {
                        const catProducts = products.filter(p => p.category === category);
                        if (catProducts.length === 0) return null;
                        
                        return (
                            <div key={category} className="bg-[#1a1a20] rounded-xl border border-white/10 overflow-hidden">
                                <div className="bg-white/5 py-3 px-6 font-bold text-white border-b border-white/10 flex justify-between items-center">
                                    <span>{category}</span>
                                    <span className="text-xs text-gray-500 uppercase tracking-wider">{catProducts.length} Items</span>
                                </div>
                                <div className="divide-y divide-white/5">
                                    {catProducts.map(product => {
                                        const isOverridden = !!prices[product.id] && prices[product.id] !== "";
                                        return (
                                            <div key={product.id} className="p-4 px-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                                                <div>
                                                    <h4 className="text-white font-medium">{product.name}</h4>
                                                    <p className="text-sm text-gray-500">Default: Rp {product.price.toLocaleString("id-ID")}</p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    {isOverridden && (
                                                        <span className="text-xs bg-violet-500/20 text-violet-400 px-2 py-1 rounded-md">Overridden</span>
                                                    )}
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">Rp</span>
                                                        <input 
                                                            type="number"
                                                            value={prices[product.id] || ""}
                                                            onChange={(e) => setPrices({...prices, [product.id]: e.target.value})}
                                                            placeholder={product.price.toString()}
                                                            className={`pl-10 pr-4 py-2 w-40 bg-[#111116] border rounded-lg text-white focus:outline-none focus:border-violet-500 transition-colors ${
                                                                isOverridden ? "border-violet-500/50" : "border-white/10"
                                                            }`}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
