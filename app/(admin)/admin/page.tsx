import { DollarSign, Music, Users, ArrowUpRight, ArrowDownRight, CheckSquare, TrendingUp, BarChart3, Calculator, Smartphone, ArrowRight } from "lucide-react";
import { getAdminDashboardStats, getRevenueTrends, getProfitLossReport, getApprovalCounts } from "@/app/actions/admin";
import Link from "next/link";
import DashboardFilter from "./components/DashboardFilter";

export const dynamic = "force-dynamic";

interface PageProps {
    searchParams: {
        date?: string;
    };
}

export default async function AdminPage({ searchParams }: PageProps) {
    const dateStr = searchParams.date || new Date().toISOString().split("T")[0];
    const stats = await getAdminDashboardStats(dateStr);
    const trends = await getRevenueTrends(7, dateStr);
    const pl = await getProfitLossReport(undefined, undefined, undefined, dateStr);
    const approvals = await getApprovalCounts();

    return (
        <div className="max-w-7xl mx-auto space-y-8">
            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Dashboard Overview</h1>
                    <p className="text-gray-400 text-sm mt-1">Welcome back, Administrator</p>
                </div>
                <div className="flex gap-3 items-center">
                    <DashboardFilter initialDate={dateStr} />
                    <Link href="/admin/mobile" className="bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-600/20">
                        <Smartphone size={18} />
                        Buka Mobile Portal
                    </Link>
                    <span className="bg-white/5 border border-white/10 px-3 py-1 rounded-lg text-xs text-gray-400 flex items-center gap-2 h-9">
                        Last Updated: {new Date().toLocaleTimeString("id-ID")}
                    </span>
                </div>
            </header>

            {/* Approval Alert if any */}
            {approvals.total > 0 && (
                <Link href="/admin/mobile/approvals" className="block bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl flex items-center justify-between group hover:bg-amber-500/20 transition-all">
                    <div className="flex items-center gap-4">
                        <div className="p-2 bg-amber-500 rounded-lg text-black">
                            <CheckSquare size={20} />
                        </div>
                        <div>
                            <p className="text-amber-500 font-bold text-sm">Ada {approvals.total} permintaan persetujuan (approval) yang tertunda</p>
                            <p className="text-amber-500/60 text-xs">Termasuk Purchase Orders dan Pembatalan Pesanan (Void)</p>
                        </div>
                    </div>
                    <ArrowRight className="text-amber-500 group-hover:translate-x-1 transition-transform" size={20} />
                </Link>
            )}

            {/* Main KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-[#1a1a20] p-6 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-all group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-3 bg-green-500/10 rounded-xl text-green-500 group-hover:bg-green-500/20 transition-colors"><DollarSign size={24} /></div>
                        {stats.todayRevenue > 0 && (
                            <span className="text-xs font-bold text-green-500 flex items-center bg-green-500/10 px-2.5 py-1 rounded-full border border-green-500/20">
                                Live <ArrowUpRight size={12} className="ml-1" />
                            </span>
                        )}
                    </div>
                    <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Revenue Today</div>
                    <div className="text-2xl font-bold text-white mt-1">Rp {stats.todayRevenue.toLocaleString("id-ID")}</div>
                </div>

                <div className="bg-[#1a1a20] p-6 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-all group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500 group-hover:bg-blue-500/20 transition-colors"><TrendingUp size={24} /></div>
                    </div>
                    <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Monthly Revenue</div>
                    <div className="text-2xl font-bold text-white mt-1">Rp {pl.totalRevenue.toLocaleString("id-ID")}</div>
                </div>

                <div className="bg-[#1a1a20] p-6 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-all group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500 group-hover:bg-amber-500/20 transition-colors"><Calculator size={24} /></div>
                    </div>
                    <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Net Profit (Estimasi)</div>
                    <div className={`text-2xl font-bold mt-1 ${pl.netProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        Rp {pl.netProfit.toLocaleString("id-ID")}
                    </div>
                </div>

                <div className="bg-[#1a1a20] p-6 rounded-2xl border border-white/5 hover:border-violet-500/30 transition-all group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-3 bg-violet-500/10 rounded-xl text-violet-500 group-hover:bg-violet-500/20 transition-colors"><Users size={24} /></div>
                    </div>
                    <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Current Occupancy</div>
                    <div className="text-2xl font-bold text-white mt-1">{stats.occupancyRate}% <span className="text-[10px] font-normal text-gray-500 uppercase ml-1">Utilization</span></div>
                </div>
            </div>

            {/* Main Chart Section */}
            <div className="bg-[#1a1a20] p-6 rounded-2xl border border-white/5">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-xl text-white">Revenue Trends</h3>
                    <div className="flex gap-2 bg-black/20 p-1 rounded-lg">
                        <button className="px-3 py-1.5 text-xs font-bold bg-violet-600 text-white rounded-md shadow-lg">Last 7 Days</button>
                    </div>
                </div>

                {(() => {
                    const maxRevenue = Math.max(...trends.map(t => t.revenue), 1);
                    const hasData = trends.some(t => t.revenue > 0);
                    const maxBarHeight = 180; // pixels

                    return (
                        <div className="flex items-end justify-between gap-2 px-2" style={{ height: `${maxBarHeight + 60}px` }}>
                             {trends.map((day, i) => {
                                const barHeight = day.revenue > 0
                                    ? Math.max((day.revenue / maxRevenue) * maxBarHeight, 8)
                                    : 2;
                                const barClass = day.revenue > 0
                                    ? "w-full bg-gradient-to-t from-violet-600 to-violet-400 rounded-t-lg hover:from-violet-500 hover:to-violet-300 transition-all cursor-pointer"
                                    : "w-full bg-white/10 rounded-t-lg transition-all cursor-default";
                                return (
                                    <div key={i} className="flex-1 flex flex-col items-center group">
                                        {/* Tooltip - shows on hover */}
                                        <div className="h-6 mb-1 flex items-center justify-center">
                                            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-violet-600 text-white px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap">
                                                Rp {day.revenue.toLocaleString("id-ID")}
                                            </div>
                                        </div>
                                        {/* Bar */}
                                        <div
                                            className={barClass}
                                            style={{ height: `${barHeight}px` }}
                                        ></div>
                                        {/* Label */}
                                        <div className="text-[10px] text-gray-500 mt-2 font-bold text-center whitespace-nowrap">{day.date}</div>
                                    </div>
                                );
                            })}
                        </div>
                    );
                })()}

                {trends.every(t => t.revenue === 0) && (
                    <div className="text-center py-4 text-gray-500">No revenue data for this period</div>
                )}
            </div>

            {/* Recent Transactions Table */}
            <div className="bg-[#1a1a20] rounded-2xl border border-white/5 overflow-hidden">
                <div className="p-6 border-b border-white/5 flex justify-between items-center">
                    <h3 className="font-bold text-xl text-white">Recent Transactions</h3>
                    <button className="text-sm text-violet-400 hover:text-violet-300 font-bold">View All</button>
                </div>
                <table className="w-full text-left text-sm">
                    <thead className="bg-black/20 text-gray-400 font-bold uppercase text-xs tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Time</th>
                            <th className="px-6 py-4">Room</th>
                            <th className="px-6 py-4">Items</th>
                            <th className="px-6 py-4">Amount</th>
                            <th className="px-6 py-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {stats.recentTransactions.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">No transactions yet today</td>
                            </tr>
                        ) : (
                            stats.recentTransactions.map((row, i) => (
                                <tr key={i} className="hover:bg-white/5 transition-colors group">
                                    <td className="px-6 py-4 text-gray-400 font-mono">{row.time}</td>
                                    <td className="px-6 py-4 font-bold text-white group-hover:text-violet-400 transition-colors">{row.room}</td>
                                    <td className="px-6 py-4 text-gray-300">{row.items || "-"}</td>
                                    <td className="px-6 py-4 font-mono font-bold text-white">Rp {row.amount.toLocaleString("id-ID")}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${row.status === "Completed" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                                            }`}>
                                            {row.status}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

