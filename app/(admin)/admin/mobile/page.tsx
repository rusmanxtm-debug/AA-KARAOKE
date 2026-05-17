import { getAdminDashboardStats, getApprovalCounts, getProfitLossReport } from "@/app/actions/admin";
import { DollarSign, Package, CheckSquare, BarChart3, TrendingUp, TrendingDown, ArrowRight, Shield, Settings, User, LogOut as LogOutIcon, Tag, Mic2 } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function MobileAdminDashboard() {
    const stats = await getAdminDashboardStats();
    const approvals = await getApprovalCounts();
    const pl = await getProfitLossReport(); // current month

    return (
        <div className="space-y-6">
            {/* Hero Profile section */}
            <div className="bg-gradient-to-br from-violet-600 to-indigo-900 p-6 rounded-b-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <Shield size={120} />
                </div>
                <div className="flex items-center justify-between relative z-10">
                    <div>
                        <h2 className="text-2xl font-bold text-white tracking-tight">Admin Portal</h2>
                        <p className="text-violet-200 text-sm opacity-80">Welcome back, Boss</p>
                    </div>
                    <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/30">
                        <User className="text-white" size={24} />
                    </div>
                </div>

                <div className="mt-8 bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-4 flex justify-between items-center relative z-10">
                    <div>
                        <p className="text-xs text-violet-200 uppercase font-bold tracking-widest mb-1 opacity-70">Omzet Bulan Ini</p>
                        <h3 className="text-2xl font-bold text-white">Rp {pl.totalRevenue.toLocaleString("id-ID")}</h3>
                    </div>
                    <div className="bg-green-500/20 px-3 py-1.5 rounded-full flex items-center gap-1 border border-green-500/30">
                        <TrendingUp size={14} className="text-green-400" />
                        <span className="text-green-400 text-xs font-bold font-mono">LIVE</span>
                    </div>
                </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="px-5 grid grid-cols-2 gap-4 -mt-3 relative z-20">
                <StatCard 
                    icon={<DollarSign size={20} />} 
                    label="Today's Rev" 
                    value={`Rp ${stats.todayRevenue.toLocaleString("id-ID")}`}
                    color="bg-green-500"
                />
                <StatCard 
                    icon={<CheckSquare size={20} />} 
                    label="Pending Appr" 
                    value={approvals.total.toString()}
                    color="bg-amber-500"
                    badge={approvals.total > 0 ? approvals.total : undefined}
                />
            </div>

            {/* Main Menu Grid */}
            <div className="px-5">
                <h3 className="text-gray-400 text-xs font-bold uppercase tracking-[0.2em] mb-4">Quick Navigation</h3>
                <div className="grid grid-cols-2 gap-4">
                    <MenuBtn 
                        href="/admin/mobile/inventory" 
                        icon={<Package size={28} />} 
                        label="Prices & Items" 
                        sub="Stock & Harga"
                        color="text-blue-400"
                        bg="bg-blue-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/purchasing" 
                        icon={<TrendingUp size={28} />} 
                        label="Purchasing" 
                        sub="Belanja Stok"
                        color="text-purple-400"
                        bg="bg-purple-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/promos" 
                        icon={<Tag size={28} />} 
                        label="Promosi" 
                        sub="Diskon & Paket"
                        color="text-pink-400"
                        bg="bg-pink-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/approvals" 
                        icon={<CheckSquare size={28} />} 
                        label="Approvals" 
                        sub="Persetujuan"
                        color="text-amber-400"
                        bg="bg-amber-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/reports" 
                        icon={<BarChart3 size={28} />} 
                        label="Laba Rugi" 
                        sub="Financials"
                        color="text-cyan-400"
                        bg="bg-cyan-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/reports?view=expense" 
                        icon={<DollarSign size={28} />} 
                        label="Input Biaya" 
                        sub="Operasional"
                        color="text-red-400"
                        bg="bg-red-400/10"
                    />
                    <MenuBtn 
                        href="/admin/mobile/pemandu-lagu" 
                        icon={<Mic2 size={28} />} 
                        label="Pemandu Lagu" 
                        sub="Operational"
                        color="text-emerald-400"
                        bg="bg-emerald-400/10"
                    />
                </div>
            </div>

            {/* Bottom Actions */}
            <div className="px-5 pb-8 space-y-3">
                 <Link href="/admin" className="w-full flex items-center justify-between p-4 bg-[#111116] border border-white/5 rounded-2xl hover:bg-white/5 transition-colors group">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-gray-500/10 rounded-lg text-gray-400 group-hover:text-white transition-colors">
                            <Settings size={20} />
                        </div>
                        <span className="font-bold text-sm text-gray-300 group-hover:text-white transition-colors">Switch to Desktop Version</span>
                    </div>
                    <ArrowRight size={18} className="text-gray-600 group-hover:translate-x-1 transition-transform" />
                </Link>
                <div className="w-full flex items-center justify-between p-4 bg-red-500/5 border border-red-500/10 rounded-2xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-red-500/10 rounded-lg text-red-500">
                            <LogOutIcon size={20} />
                        </div>
                        <span className="font-bold text-sm text-red-400">Logout Administrative</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon, label, value, color, badge }: { icon: any, label: string, value: string, color: string, badge?: number }) {
    return (
        <div className="bg-[#111116] border border-white/5 p-4 rounded-3xl shadow-xl space-y-2 relative">
            <div className={`w-10 h-10 ${color}/10 rounded-xl flex items-center justify-center ${color.replace('bg-', 'text-')}`}>
                {icon}
            </div>
            {badge && (
                <div className="absolute top-4 right-4 bg-red-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center animate-pulse">
                    {badge}
                </div>
            )}
            <div>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">{label}</p>
                <p className="text-sm font-bold text-white truncate">{value}</p>
            </div>
        </div>
    );
}

function MenuBtn({ href, icon, label, sub, color, bg }: { href: string, icon: any, label: string, sub: string, color: string, bg: string }) {
    return (
        <Link href={href} className="bg-[#111116] border border-white/5 p-5 rounded-[2rem] space-y-3 hover:border-white/20 transition-all active:scale-95 flex flex-col items-center text-center">
            <div className={`w-14 h-14 ${bg} rounded-3xl flex items-center justify-center ${color} shadow-lg shadow-black/20`}>
                {icon}
            </div>
            <div>
                <p className="text-sm font-bold text-white leading-tight">{label}</p>
                <p className="text-[10px] text-gray-500 font-medium uppercase mt-0.5">{sub}</p>
            </div>
        </Link>
    );
}
