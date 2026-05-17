function generateReportHTML(data) {
    const { shift, paymentBreakdown, invoices, productUsage, lowStockProducts, cancelledItems, actualCash, notes, storeName, storeAddress, storePhone, endTime } = data;

    // Helper to format currency
    const fmt = (n) => `Rp ${Number(n).toLocaleString('id-ID')}`;
    const dateFmt = (d) => new Date(d).toLocaleString('id-ID');

    const calculatedTotalSales = Object.values(paymentBreakdown).reduce((a, b) => Number(a) + Number(b), 0);

    let html = `
    <html>
    <head>
        <style>
            body { font-family: monospace; font-size: 12px; max-width: 800px; margin: 0 auto; color: #000; }
            h2, h3 { text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
            th, td { text-align: left; padding: 4px; border-bottom: 1px dotted #ccc; }
            .text-right { text-align: right; }
            .bold { font-weight: bold; }
            .summary-box { border: 2px solid #000; padding: 10px; margin-bottom: 20px; }
        </style>
    </head>
    <body>
        <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="margin: 0;">${storeName || 'AA KARAOKE SYSTEM'}</h1>
            ${storeAddress ? `<p style="margin: 2px 0; font-size: 10px;">${storeAddress}</p>` : ''}
            ${storePhone ? `<p style="margin: 2px 0; font-size: 10px;">Tel: ${storePhone}</p>` : ''}
            <h3 style="margin-top: 10px; border-bottom: none;">LAPORAN TUTUP SHIFT</h3>
        </div>

        <div class="summary-box">
             <table>
                <tr><td>Shift ID</td><td class="text-right bold">${shift.id.slice(-6)}</td></tr>
                <tr><td>Kasir</td><td class="text-right">${shift.cashierName}</td></tr>
                <tr><td>Mulai</td><td class="text-right">${dateFmt(shift.startTime)}</td></tr>
                <tr><td>Selesai</td><td class="text-right">${dateFmt(endTime)}</td></tr>
             </table>
        </div>

        <h3>1. Ringkasan Sales</h3>
        <table>
            <tr>
                <td>Total Transaksi</td>
                <td class="text-right">${invoices.length}</td>
            </tr>
             ${Object.entries(paymentBreakdown).map(([method, amount]) => `
                <tr>
                    <td>${method}</td>
                    <td class="text-right">${fmt(amount)}</td>
                </tr>
            `).join('')}
             <tr style="border-top: 2px solid #000;">
                <td class="bold">TOTAL SALES</td>
                <td class="text-right bold">${fmt(calculatedTotalSales)}</td>
            </tr>
        </table>

        <h3>2. Laporan Rangkuman Per Nota</h3>
        <table>
            <thead>
                <tr>
                    <th style="width: 30px;">No.</th>
                    <th>No. Nota</th>
                    <th>Nama Pelanggan</th>
                    <th class="text-right">Before Tax</th>
                    <th class="text-right">Service</th>
                    <th class="text-right">Tax</th>
                    <th class="text-right">Total</th>
                </tr>
            </thead>
            <tbody>
                ${invoices.map((inv, index) => `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${inv.id.slice(-6).toUpperCase()}</td>
                        <td>${inv.customerName || 'Guest'}</td>
                        <td class="text-right">${fmt(inv.subtotal)}</td>
                        <td class="text-right">${fmt(inv.service)}</td>
                        <td class="text-right">${fmt(inv.tax)}</td>
                        <td class="text-right bold">${fmt(inv.total)}</td>
                    </tr>
                `).join('')}
            </tbody>
            <tfoot>
                <tr style="border-top: 2px solid #000; font-weight: bold;">
                    <td colspan="3" class="text-right">GRAND TOTAL</td>
                    <td class="text-right">${fmt(invoices.reduce((a, b) => a + b.subtotal, 0))}</td>
                    <td class="text-right">${fmt(invoices.reduce((a, b) => a + b.service, 0))}</td>
                    <td class="text-right">${fmt(invoices.reduce((a, b) => a + b.tax, 0))}</td>
                    <td class="text-right">${fmt(invoices.reduce((a, b) => a + b.total, 0))}</td>
                </tr>
            </tfoot>
        </table>

        <h3>3. Laporan Barang Terpakai</h3>
        <table>
            <thead><tr><th>Item</th><th class="text-right">Qty Used</th><th class="text-right">Sisa Stock</th></tr></thead>
             <tbody>
                ${productUsage.map(p => `
                    <tr>
                        <td>${p.name}</td>
                        <td class="text-right">${p.qty}</td>
                        <td class="text-right">${p.currentStock}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

         ${lowStockProducts.length > 0 ? `
            <h3>4. Stock Alert (Low)</h3>
            <table>
                 <thead><tr><th>Item</th><th class="text-right">Stock</th><th class="text-right">Min</th></tr></thead>
                 <tbody>
                    ${lowStockProducts.map(p => `
                        <tr>
                            <td>${p.name}</td>
                            <td class="text-right" style="color: red;">${p.stock}</td>
                            <td class="text-right">${p.minStock}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : ''}

        ${cancelledItems.length > 0 ? `
             <h3>5. Laporan Batal Order</h3>
            <table>
                 <thead><tr><th>Item</th><th class="text-right">Qty</th><th>Alasan</th></tr></thead>
                 <tbody>
                    ${cancelledItems.map(item => `
                        <tr>
                            <td>${item.name}</td>
                            <td class="text-right">${item.qty}</td>
                            <td>${item.reason || '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        ` : ''}

        <h3>6. Ringkasan Kas</h3>
        <div class="summary-box">
             <table>
                <tr><td>Modal Awal</td><td class="text-right">${fmt(shift.startCash)}</td></tr>
                <tr><td>Total Penjualan</td><td class="text-right">${fmt(calculatedTotalSales)}</td></tr>
                <tr><td>Kas Masuk (Non-Sales)</td><td class="text-right">${fmt(shift.cashIn)}</td></tr>
                <tr><td>Kas Keluar (Expense)</td><td class="text-right text-red">- ${fmt(shift.cashOut)}</td></tr>
                <tr style="border-top: 1px solid #000;">
                    <td class="bold">Cash Akhir (Sistem)</td>
                    <td class="text-right bold">${fmt(shift.startCash + calculatedTotalSales + shift.cashIn - shift.cashOut)}</td>
                </tr>
                 <tr>
                    <td class="bold">Cash Akhir (Aktual)</td>
                    <td class="text-right bold">${fmt(actualCash)}</td>
                </tr>
                 <tr>
                    <td class="bold">Selisih</td>
                    <td class="text-right bold" style="color: ${actualCash - (shift.startCash + calculatedTotalSales + shift.cashIn - shift.cashOut) !== 0 ? 'red' : 'green'};">
                        ${fmt(actualCash - (shift.startCash + calculatedTotalSales + shift.cashIn - shift.cashOut))}
                    </td>
                </tr>
              </table>
        </div>
        
        ${notes ? `<p><strong>Catatan:</strong> ${notes}</p>` : ''}
        
        <div style="text-align: center; margin-top: 30px; font-size: 10px; color: #555;">
            Timestamp: ${new Date().toLocaleString('id-ID')}<br>
            Authorized by System
        </div>
    </body>
    </html>
    `;
    return html;
}

module.exports = { generateReportHTML };
