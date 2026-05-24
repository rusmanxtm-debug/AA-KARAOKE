"use client";

import { useState, useEffect } from "react";
import { getShiftDetails } from "@/app/actions/shift";
import { ArrowLeft, Clock, DollarSign, Receipt, AlertCircle, FileText, CreditCard } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function ShiftDetailPage() {
    const params = useParams();
    const [shift, setShift] = useState<any>(null);
    const [breakdown, setBreakdown] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!params.id) return;
        const load = async () => {
            setLoading(true);
            const data = await getShiftDetails(params.id as string);
            setShift(data);

            // Calculate Payment Breakdown
            if (data?.orders || data?.sessions) {
                const bd: Record<string, number> = {
                    "CASH": 0,
                    "QRIS": 0,
                    "DEBIT": 0,
                    "TRANSFER": 0
                };

                // Process Orders (F&B)
                data.orders?.forEach((o: any) => {
                    let method = o.paymentMethod || o.session?.paymentMethod || "CASH";
                    method = method.toUpperCase();
                    if (!bd[method]) bd[method] = 0;
                    bd[method] += o.total;
                });

                // Process Room Sessions (Room Revenue)
                // Note: If session.totalAmount includes orders, we might double count if fetching orders. 
                // But normally totalAmount IS the grand total of session.
                // However, our backend fetches Orders separately.
                // So we should verify: Does session.totalAmount include orders?
                // Answer: Yes, usually. But `recordTransactionInShift` records the NET transaction.
                // Simplified approach for Shift Report:
                // We show REVENUE.
                // Total Sales (Shift) = sum(orders) + sum(completed_sessions_room_only_or_net?).
                // Let's assume for this specific Report Page, we want to reconstruct the view.

                // Let's treat standard Orders as F&B.
                // And Sessions as Room Charge ONLY? Or full session?
                // Logic: 
                // Session Payment usually covers everything at the end.
                // But our `orders` list contains "Direct" orders + "Room" orders.
                // If we sum everything in `orders`, we get F&B total.
                // Sessions contain `totalAmount` which is Room + F&B.
                // To isolate Room Revenue: Session.totalAmount - (Sum of Orders in that session).
                // OR simpler: List Sessions as separate line items for "Room Charge"?
                // Let's try to add Session Revenue to Breakdown.

                data.sessions?.forEach((s: any) => {
                    let method = s.paymentMethod || "CASH";
                    method = method.toUpperCase();
                    if (!bd[method]) bd[method] = 0;

                    // We need to be careful not to double count orders that might be in data.orders AND in session total.
                    // But `orders` fetched in getShiftDetails are usually ALL orders in that shift time.
                    // So if we add session.totalAmount, we double count F&B.
                    // We should add ONLY the Room part if possible. 
                    // Or, since we want to show Room Revenue, let's use a heuristic:
                    // If we trust `session.totalAmount`, we should probably subtract Order totals linked to this session?
                    // But wait, `data.orders` filters by `createdAt`. Session `totalAmount` is confirmed at `endTime`.
                    // A session might have orders from yesterday (if open long? unlikely).

                    // SAFE BET: Use `totalAmount` from session, but acknowledge `orders` list might overlap.
                    // Actually, for "Payment Breakdown", we care about the MONEY RECEIVED.
                    // Money is received when Session Ends (for full bill) OR when Direct Order is paid.
                    // Regular Room Orders are paid via Session.
                    // So... Room Orders should NOT be in the breakdown if they are paid via Session.
                    // Check `orders` loop above: `o.session?.paymentMethod` implies it checks session.
                    // IF we want accurate cash breakdown:
                    // 1. Direct Orders -> Add to Breakdown.
                    // 2. Completed Sessions -> Add Total Amount to Breakdown.
                    // 3. Room Orders (accumulated in sessions) -> DO NOT Add to Breakdown (covered by 2).

                    // Let's REWRITE the breakdown logic.
                    if (!bd[method]) bd[method] = 0;
                    // Only add session total. The F&B items are part of this total.
                    bd[method] += s.totalAmount;
                });

                // Re-process Direct Orders ONLY for breakdown
                // (Reset and loop again correctly)
                const correctBd: Record<string, number> = {
                    "CASH": 0, "QRIS": 0, "DEBIT": 0, "TRANSFER": 0
                };

                // 1. Sessions (Covers Room + Room Orders)
                data.sessions?.forEach((s: any) => {
                    let method = s.paymentMethod || "CASH";
                    method = method.toUpperCase();
                    if (!correctBd[method]) correctBd[method] = 0;
                    // REVENUE = Total - Discount
                    const net = (s.totalAmount || 0) - (s.discount || 0);
                    correctBd[method] += Math.max(0, net);
                });

                // 2. Direct Orders (Walk-in / Pay Immediately)
                data.orders?.forEach((o: any) => {
                    if (o.type === 'DIRECT') {
                        let method = o.paymentMethod || "CASH";
                        method = method.toUpperCase();
                        if (!correctBd[method]) correctBd[method] = 0;
                        correctBd[method] += o.total;
                    }
                });

                setBreakdown(correctBd);
            }

            setLoading(false);
        };
        load();
    }, [params.id]);

    if (loading) return <div className="p-12 text-center text-gray-500">Loading shift details...</div>;
    if (!shift) return <div className="p-12 text-center text-red-500">Shift not found</div>;

    const cashSales = breakdown["CASH"] || 0;
    const variance = shift.endCash - shift.expectedCash;
    const hasVariance = variance !== 0 && shift.status === 'CLOSED';

    return (
        <div className="max-w-5xl mx-auto">
            <Link href="/admin/reports?tab=shifts" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors">
                <ArrowLeft size={18} /> Back to History
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                {/* Main Info */}
                <div className="lg:col-span-2 bg-[#1a1a20] rounded-2xl p-6 border border-white/10">
                    <div className="flex justify-between items-start mb-6">
                        <div>
                            <h1 className="text-2xl font-bold text-white mb-1">Shift Details</h1>
                            <div className="text-gray-400 flex items-center gap-2 text-sm">
                                <Clock size={14} />
                                {new Date(shift.startTime).toLocaleString()} -
                                {shift.endTime ? new Date(shift.endTime).toLocaleString() : ' Running...'}
                            </div>
                        </div>
                        <div className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border ${shift.status === 'OPEN' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-gray-500/10 text-gray-400 border-white/5'
                            }`}>
                            {shift.status}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-black/20 p-4 rounded-xl">
                            <div className="text-gray-500 text-xs uppercase mb-1">Cashier</div>
                            <div className="text-white font-bold">{shift.cashierName}</div>
                        </div>
                        <div className="bg-black/20 p-4 rounded-xl">
                            <div className="text-gray-500 text-xs uppercase mb-1">Notes</div>
                            <div className="text-white italic">{shift.notes || '-'}</div>
                        </div>
                    </div>

                    {/* Cash Reconciliation */}
                    <div className="border-t border-white/10 pt-6">
                        <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                            <DollarSign size={18} className="text-violet-500" /> Cash Reconciliation
                        </h3>
                        <div className="space-y-3 bg-black/20 p-5 rounded-xl text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Modal Awal (Start Cash)</span>
                                <span className="font-mono text-white">Rp {shift.startCash.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Penjualan Tunai (Cash Sales)</span>
                                <span className="font-mono text-green-400">+ Rp {cashSales.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Cash In (Manual)</span>
                                <span className="font-mono text-green-400">+ Rp {shift.cashIn.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between pb-3 border-b border-white/10">
                                <span className="text-gray-400">Cash Out (Manual)</span>
                                <span className="font-mono text-red-400">- Rp {shift.cashOut.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between pt-1">
                                <span className="text-white font-bold">Expected Cash (System)</span>
                                <span className="font-mono text-white font-bold">Rp {shift.expectedCash?.toLocaleString() || '-'}</span>
                            </div>
                            {shift.status === 'CLOSED' && (
                                <>
                                    <div className="flex justify-between items-center bg-white/5 p-2 rounded -mx-2">
                                        <span className="text-gray-300">Actual Counted Cash</span>
                                        <span className="font-mono text-white font-bold text-lg">Rp {shift.endCash.toLocaleString()}</span>
                                    </div>
                                    {hasVariance && (
                                        <div className="flex justify-between items-center text-yellow-500 font-bold bg-yellow-500/10 p-2 rounded -mx-2 border border-yellow-500/20">
                                            <span className="flex items-center gap-2"><AlertCircle size={14} /> Variance</span>
                                            <span className="font-mono">{variance > 0 ? '+' : ''}{variance.toLocaleString()}</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Sidebar Stats */}
                <div className="space-y-4">
                    <div className="bg-[#1a1a20] rounded-2xl p-6 border border-white/10">
                        <h3 className="text-gray-400 font-bold text-xs uppercase mb-4">Performance</h3>
                        <div className="space-y-4">
                            <div>
                                <div className="text-3xl font-bold text-white mb-1">{shift.transactions}</div>
                                <div className="text-sm text-gray-500">Transactions Processed</div>
                            </div>
                            <div>
                                <div className="text-3xl font-bold text-white mb-1">
                                    {shift.transactions > 0 ? `Rp ${Math.round(shift.totalSales / shift.transactions).toLocaleString()}` : '0'}
                                </div>
                                <div className="text-sm text-gray-500">Avg. Transaction Value</div>
                            </div>
                        </div>
                    </div>

                    {/* Payment Breakdown */}
                    <div className="bg-[#1a1a20] rounded-2xl p-6 border border-white/10">
                        <h3 className="text-gray-400 font-bold text-xs uppercase mb-4 flex items-center gap-2">
                            <CreditCard size={14} /> Payment Methods
                        </h3>
                        <div className="space-y-3">
                            {Object.entries(breakdown).map(([method, amount]) => (
                                <div key={method} className="flex justify-between items-center text-sm">
                                    <div className="flex items-center gap-2">
                                        <span className={`w-2 h-2 rounded-full ${method === 'CASH' ? 'bg-green-500' : 'bg-blue-500'}`}></span>
                                        <span className="text-gray-300">{method}</span>
                                    </div>
                                    <div className="font-mono text-white">Rp {amount.toLocaleString()}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Transactions List */}
            <div className="bg-[#1a1a20] rounded-2xl border border-white/10 overflow-hidden">
                <div className="p-6 border-b border-white/10">
                    <h3 className="font-bold text-white flex items-center gap-2">
                        <Receipt size={18} className="text-blue-500" /> Transaction Log
                    </h3>
                </div>

                {(() => {
                    // Combine all orders (DIRECT, ROOM, ROOM_CHARGE)
                    // We prefer using 'orders' as they are granular transactions.
                    // If we use sessions, we mask the individual F&B orders.

                    const transactions = shift.orders?.map((o: any) => {
                        // Calculate Breakdown
                        let subtotal = 0;
                        let service = 0;
                        let tax = 0;

                        const TAX_RATE = (shift.rates?.taxRate || 11) / 100;
                        const SERVICE_RATE = (shift.rates?.serviceRate || 5) / 100;

                        o.items?.forEach((item: any) => {
                            const raw = item.price * item.qty;
                            let s = 0;
                            let t = 0;

                            if (item.product?.hasService) s = raw * SERVICE_RATE;
                            if (item.product?.hasTax) t = (raw + s) * TAX_RATE;

                            subtotal += raw;
                            service += s;
                            tax += t;
                        });

                        return {
                            id: o.id,
                            time: o.createdAt,
                            type: o.type === 'ROOM_CHARGE' ? 'ROOM' : (o.type === 'DIRECT' ? 'F&B (Direct)' : 'F&B (Room)'),
                            ref: o.id.slice(-4).toUpperCase(),
                            subtotal,
                            service,
                            tax,
                            total: o.total,
                            payment: o.paymentMethod || '-'
                        };
                    }) || [];

                    if (transactions.length === 0) return <div className="p-8 text-center text-gray-500">No transactions.</div>;

                    // Totals for Footer
                    const grandTotal = transactions.reduce((a: any, b: any) => ({
                        subtotal: a.subtotal + b.subtotal,
                        service: a.service + b.service,
                        tax: a.tax + b.tax,
                        total: a.total + b.total
                    }), { subtotal: 0, service: 0, tax: 0, total: 0 });

                    return (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-[#111116] text-gray-400 font-bold uppercase text-xs">
                                    <tr>
                                        <th className="px-6 py-4">Ref</th>
                                        <th className="px-6 py-4">Type</th>
                                        <th className="px-6 py-4 text-right">Before Tax & Srv</th>
                                        <th className="px-6 py-4 text-right">Service</th>
                                        <th className="px-6 py-4 text-right">Tax</th>
                                        <th className="px-6 py-4 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {transactions.map((t: any) => (
                                        <tr key={t.id} className="hover:bg-white/5 text-sm transition-colors">
                                            <td className="px-6 py-4 font-mono text-gray-500">
                                                #{t.ref}
                                                <div className="text-[10px] text-gray-600">{new Date(t.time).toLocaleTimeString()}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded text-xs font-bold ${t.type === 'ROOM' ? 'bg-violet-500/10 text-violet-400' : 'bg-blue-500/10 text-blue-400'
                                                    }`}>
                                                    {t.type}
                                                </span>
                                                <div className="text-[10px] text-gray-500 mt-1">{t.payment}</div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-gray-300">
                                                {Math.round(t.subtotal).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-gray-400">
                                                {Math.round(t.service).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-gray-400">
                                                {Math.round(t.tax).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono text-white font-bold">
                                                {t.total.toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-white/5 font-bold text-white border-t-2 border-white/10">
                                    <tr>
                                        <td colSpan={2} className="px-6 py-4 text-right uppercase text-xs tracking-wider text-gray-400">Grand Total</td>
                                        <td className="px-6 py-4 text-right">{Math.round(grandTotal.subtotal).toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right">{Math.round(grandTotal.service).toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right">{Math.round(grandTotal.tax).toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right text-lg text-green-400">{grandTotal.total.toLocaleString()}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    );
                })()}
            </div>
        </div>
    );
}
