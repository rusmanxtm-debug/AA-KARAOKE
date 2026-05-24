import { getShiftReport } from "@/app/actions/shift";
import { format } from "date-fns";
import { id } from "date-fns/locale";

export default async function PrintShiftReport({ params }: { params: { id: string } }) {
    const data = await getShiftReport(params.id);

    if (!data) return <div>Data not found</div>;

    const { shift, paymentBreakdown, invoices, productUsage, lowStockProducts, cancelledItems } = data;
    const endTime = shift.endTime || new Date();

    // Helper for currency
    const fmt = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;

    // Calculate Grand Totals for Invoice Table
    const grandTotal = invoices.reduce((acc: any, curr: any) => ({
        subtotal: acc.subtotal + curr.subtotal,
        service: acc.service + curr.service,
        tax: acc.tax + curr.tax,
        total: acc.total + curr.total
    }), { subtotal: 0, service: 0, tax: 0, total: 0 });

    // Calculate reconciliations using only CASH payments (not all payment methods)
    const cashSales = paymentBreakdown['CASH'] || 0;
    const expectedCash = shift.startCash + cashSales + shift.cashIn - shift.cashOut;
    const actualCash = shift.endCash || 0;
    const diff = actualCash - expectedCash;


    return (
        <div className="max-w-[210mm] mx-auto p-8 font-mono text-sm text-black bg-white print:p-0">
            {/* Print Header */}
            <div className="text-center mb-6">
                <h1 className="text-xl font-bold uppercase mb-1">AA KARAOKE SYSTEM</h1>
                <p className="border-b-2 border-black inline-block pb-1 uppercase font-bold">Laporan Tutup Shift</p>
            </div>

            {/* Shift Info */}
            <div className="border-2 border-black p-4 mb-6">
                <table className="w-full">
                    <tbody>
                        <tr>
                            <td className="w-32">Shift ID</td>
                            <td className="font-bold text-right">#{shift.id.slice(-6)}</td>
                        </tr>
                        <tr>
                            <td>Kasir</td>
                            <td className="text-right">{shift.cashierName}</td>
                        </tr>
                        <tr>
                            <td>Mulai</td>
                            <td className="text-right">{format(new Date(shift.startTime), 'dd MMMM yyyy HH:mm', { locale: id })}</td>
                        </tr>
                        <tr>
                            <td>Selesai</td>
                            <td className="text-right">{format(new Date(endTime), 'dd MMMM yyyy HH:mm', { locale: id })}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* 1. Sales Summary */}
            <div className="mb-6">
                <h3 className="font-bold uppercase border-b-2 border-black mb-2">1. Ringkasan Sales</h3>
                <table className="w-full mb-2">
                    <tbody>
                        <tr>
                            <td>Total Transaksi</td>
                            <td className="text-right">{invoices.length}</td>
                        </tr>
                        {Object.entries(paymentBreakdown).map(([method, amount]) => (
                            <tr key={method}>
                                <td>{method}</td>
                                <td className="text-right">{fmt(amount as number)}</td>
                            </tr>
                        ))}
                        <tr className="font-bold border-t-2 border-black">
                            <td className="pt-2">TOTAL SALES</td>
                            <td className="text-right pt-2">{fmt(grandTotal.total)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* 2. Detailed Transactions */}
            <div className="mb-6">
                <h3 className="font-bold uppercase border-b-2 border-black mb-2">2. Detail Transaksi</h3>
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-black">
                            <th className="text-left py-1">Ref</th>
                            <th className="text-left py-1">Waktu</th>
                            <th className="text-left py-1">Tipe</th>
                            <th className="text-right py-1">Before</th>
                            <th className="text-right py-1">Srv</th>
                            <th className="text-right py-1">Tax</th>
                            <th className="text-right py-1">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {invoices.map((inv: any) => (
                            <tr key={inv.id} className="border-b border-gray-300 border-dotted">
                                <td className="py-1">{inv.id.slice(-6)}</td>
                                <td className="py-1">{format(new Date(inv.time), 'HH:mm')}</td>
                                <td className="py-1">{inv.type}</td>
                                <td className="text-right py-1">{fmt(inv.subtotal)}</td>
                                <td className="text-right py-1">{fmt(inv.service)}</td>
                                <td className="text-right py-1">{fmt(inv.tax)}</td>
                                <td className="text-right py-1 font-bold">{fmt(inv.total)}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr className="font-bold border-t-2 border-black">
                            <td colSpan={3} className="text-right pt-2">GRAND TOTAL</td>
                            <td className="text-right pt-2">{fmt(grandTotal.subtotal)}</td>
                            <td className="text-right pt-2">{fmt(grandTotal.service)}</td>
                            <td className="text-right pt-2">{fmt(grandTotal.tax)}</td>
                            <td className="text-right pt-2">{fmt(grandTotal.total)}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* 3. Product Usage */}
            <div className="mb-6">
                <h3 className="font-bold uppercase border-b-2 border-black mb-2">3. Laporan Barang Terpakai</h3>
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-black">
                            <th className="text-left py-1">Item</th>
                            <th className="text-right py-1">Qty Used</th>
                            <th className="text-right py-1">Sisa Stock</th>
                        </tr>
                    </thead>
                    <tbody>
                        {productUsage.map((p: any, idx: number) => (
                            <tr key={idx} className="border-b border-gray-300 border-dotted">
                                <td className="py-1">{p.name}</td>
                                <td className="text-right py-1">{p.qty}</td>
                                <td className="text-right py-1">{p.currentStock}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* 4. Stock Alerts */}
            {lowStockProducts.length > 0 && (
                <div className="mb-6">
                    <h3 className="font-bold uppercase border-b-2 border-black mb-2">4. Stock Alert (Low)</h3>
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-black">
                                <th className="text-left py-1">Item</th>
                                <th className="text-right py-1">Stock</th>
                                <th className="text-right py-1">Min</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lowStockProducts.map((p: any, idx: number) => (
                                <tr key={idx} className="border-b border-gray-300 border-dotted">
                                    <td className="py-1">{p.name}</td>
                                    <td className="text-right py-1 text-red-600 font-bold">{p.stock}</td>
                                    <td className="text-right py-1">{p.minStock}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* 5. Cancelled Items */}
            {cancelledItems.length > 0 && (
                <div className="mb-6">
                    <h3 className="font-bold uppercase border-b-2 border-black mb-2">5. Laporan Batal Order</h3>
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-black">
                                <th className="text-left py-1">Item</th>
                                <th className="text-right py-1">Qty</th>
                                <th className="text-left py-1 pl-4">Alasan</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cancelledItems.map((item: any, idx: number) => (
                                <tr key={idx} className="border-b border-gray-300 border-dotted">
                                    <td className="py-1">{item.name}</td>
                                    <td className="text-right py-1">{item.qty}</td>
                                    <td className="text-left py-1 pl-4">{item.reason}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* 6. Cash Summary */}
            <div className="mb-6 break-inside-avoid">
                <h3 className="font-bold uppercase border-b-2 border-black mb-2">6. Ringkasan Kas</h3>
                <div className="border-2 border-black p-4">
                    <table className="w-full">
                        <tbody>
                            <tr>
                                <td>Modal Awal</td>
                                <td className="text-right">{fmt(shift.startCash)}</td>
                            </tr>
                            <tr>
                                <td>Total Penjualan</td>
                                <td className="text-right">{fmt(grandTotal.total)}</td>
                            </tr>
                            <tr>
                                <td>Kas Masuk (Lainnya)</td>
                                <td className="text-right">{fmt(shift.cashIn)}</td>
                            </tr>
                            <tr>
                                <td>Kas Keluar (Expense)</td>
                                <td className="text-right text-red-600">- {fmt(shift.cashOut)}</td>
                            </tr>
                            <tr className="font-bold border-t border-black">
                                <td className="pt-2">Cash Akhir (Sistem)</td>
                                <td className="text-right pt-2">{fmt(expectedCash)}</td>
                            </tr>
                            <tr>
                                <td className="font-bold">Cash Akhir (Aktual)</td>
                                <td className="text-right font-bold">{fmt(actualCash)}</td>
                            </tr>
                            <tr>
                                <td className="font-bold">Selisih</td>
                                <td className={`text-right font-bold ${diff !== 0 ? 'text-red-500' : 'text-black'}`}>
                                    {fmt(diff)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Footer */}
            <div className="text-center text-[10px] text-gray-500 mt-8 print:mt-12">
                Timestamp: {new Date().toLocaleString('id-ID')}<br />
                Authorized by System
            </div>

            {/* Print Button - Hidden on Print */}
            <div className="fixed bottom-8 right-8 print:hidden">
                <button
                    onClick={() => window.print()}
                    className="bg-blue-600 text-white px-6 py-3 rounded-full shadow-lg font-bold hover:bg-blue-700 transition"
                >
                    🖨️ Print Report
                </button>
            </div>
            <script dangerouslySetInnerHTML={{
                __html: `
                // Auto print check
                // window.print();
            `}} />
        </div>
    );
}
