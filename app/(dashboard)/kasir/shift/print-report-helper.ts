export const generateShiftReportHtml = (report: any) => {
    const { shift, paymentBreakdown, invoices, productUsage, lowStockProducts, cancelledItems, storeName, storeAddress, storePhone, orders } = report;

    return `
        <div style="font-family: monospace; padding: 20px;">
            <h2 style="text-align: center; margin-bottom: 5px;">${storeName || 'AA KARAOKE'}</h2>
            ${storeAddress ? `<p style="text-align: center; margin: 0; font-size: 10px;">${storeAddress}</p>` : ''}
            ${storePhone ? `<p style="text-align: center; margin: 0; font-size: 10px;">Tel: ${storePhone}</p>` : ''}
            <p style="text-align: center; margin-top: 10px; font-weight: bold; font-size: 12px;">LAPORAN TUTUP SHIFT</p>
            <hr style="margin: 10px 0; border: 1px dashed #000;">
            
            <div style="font-size: 12px; margin-bottom: 15px;">
                <div>Shift ID: ${shift.id.slice(-6)}</div>
                <div>Kasir: ${shift.cashierName}</div>
                <div>Mulai: ${new Date(shift.startTime).toLocaleString('id-ID')}</div>
                <div>Selesai: ${shift.endTime ? new Date(shift.endTime).toLocaleString('id-ID') : 'ACTIVE'}</div>
            </div>

            <h3 style="font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 3px;">1. RINCIAN PENERIMAAN</h3>
            <table style="width: 100%; font-size: 12px; margin-bottom: 15px; border-collapse: collapse;">
                ${Object.entries(paymentBreakdown).map(([method, amount]) => `
                    <tr>
                        <td style="padding: 2px 0;">${method}</td>
                        <td style="text-align: right; font-weight: bold;">Rp ${Number(amount).toLocaleString('id-ID')}</td>
                    </tr>
                `).join('')}
                <tr>
                    <td style="padding-top: 5px; font-weight: bold; border-top: 1px dashed #000;">TOTAL SALES</td>
                    <td style="padding-top: 5px; text-align: right; font-weight: bold; border-top: 1px dashed #000;">
                        Rp ${(Object.values(paymentBreakdown) as number[]).reduce((a, b) => Number(a) + Number(b), 0).toLocaleString('id-ID')}
                    </td>
                </tr>
            </table>

             <h3 style="border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 10px;">2. RANGKUMAN TRANSAKSI PER NOTA</h3>
             <table style="width: 100%; font-size: 10px; margin-bottom: 15px;">
                <thead>
                    <tr style="text-align: left;">
                        <th style="width: 30px;">No.</th>
                        <th>No. Nota</th>
                        <th>Nama Pelanggan</th>
                        <th style="text-align: right;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${invoices.map((inv: any, index: number) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${inv.id ? inv.id.slice(-6).toUpperCase() : '-'}</td>
                            <td>${inv.customerName || 'Guest'}</td>
                            <td style="text-align: right;">${inv.total.toLocaleString('id-ID')}</td>
                        </tr>
                    `).join('')}
                </tbody>
             </table>

             <h3 style="font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 3px;">3. LAPORAN BARANG TERPAKAI</h3>
             <table style="width: 100%; font-size: 11px; margin-bottom: 15px;">
                <tbody>
                    ${productUsage.map((p: any) => `
                        <tr>
                            <td>${p.name}</td>
                            <td style="text-align: right;">${p.qty} Used</td>
                            <td style="text-align: right;">Stock: ${p.currentStock}</td>
                        </tr>
                    `).join('')}
                </tbody>
             </table>

             <h3 style="font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 3px;">4. STOCK ALERT (REORDER)</h3>
             ${lowStockProducts.length > 0 ? `
             <div style="font-size: 10px; color: gray; margin-bottom: 2px;">(Alert: Stock Low)</div>
             <table style="width: 100%; font-size: 11px; margin-bottom: 15px;">
                <tbody>
                    ${lowStockProducts.map((p: any) => `
                        <tr>
                            <td>${p.name}</td>
                            <td style="text-align: right; color: red;">Stock: ${p.stock}</td>
                            <td style="text-align: right;">(Min: ${p.minStock})</td>
                        </tr>
                    `).join('')}
                </tbody>
             </table>` : '<div style="font-size:11px; color:gray; margin-bottom:15px;">Safe.</div>'}

             <h3 style="font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 3px;">5. LAPORAN BATAL ORDER</h3>
             <table style="width: 100%; font-size: 11px; margin-bottom: 15px;">
                <thead>
                    <tr style="text-align: left;">
                        <th>Item</th>
                        <th style="text-align: center;">Qty</th>
                        <th>Ket</th>
                        <th style="text-align: right;">Waktu</th>
                    </tr>
                </thead>
                <tbody>
                    ${cancelledItems && cancelledItems.length > 0 ? cancelledItems.map((p: any) => `
                        <tr>
                            <td>${p.name}</td>
                            <td style="text-align: center;">${p.qty}</td>
                            <td>${p.reason}</td>
                            <td style="text-align: right;">${new Date(p.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                        </tr>
                    `).join('') : `
                        <tr>
                            <td colspan="4" style="text-align: center; color: gray; padding: 5px;">Tidak ada pembatalan</td>
                        </tr>
                    `}
                </tbody>
             </table>

             <h4 style="margin-top: 20px; border-bottom: 1px solid #ccc; padding-bottom: 5px;">Rangkuman Pernota</h4>
             <table style="width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 20px;">
                <thead>
                    <tr style="text-align: left; border-bottom: 1px solid #000;">
                        <th style="padding: 5px;">Ref</th>
                        <th style="padding: 5px;">Waktu</th>
                        <th style="padding: 5px; text-align: right;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${orders && orders.length > 0 ? orders.map((o: any) => `
                        <tr>
                            <td style="padding: 5px; border-bottom: 1px dotted #ccc;">#${o.sessionId?.slice(-6).toUpperCase() || o.id.slice(-6).toUpperCase()}</td>
                            <td style="padding: 5px; border-bottom: 1px dotted #ccc;">${new Date(o.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                            <td style="padding: 5px; border-bottom: 1px dotted #ccc; text-align: right;">Rp ${o.total.toLocaleString('id-ID')}</td>
                        </tr>
                    `).join('') : ''}
                </tbody>
             </table>

             <div style="text-align: center; margin-top: 30px; font-size: 10px;">
                <p>Dicetak Oleh: ${shift.cashierName}</p>
                <p>${new Date().toLocaleString('id-ID')}</p>
             </div>
        </div>
    `;
}

// Generate ESC/POS Commands for RawBT
export const generateEscPosShiftReport = (report: any, printerSettings: any = {}) => {
    const { shift, paymentBreakdown, invoices, productUsage, lowStockProducts, cancelledItems, storeName, storeAddress, storePhone, orders } = report;

    // ESC/POS Constants
    const ESC = 0x1B;
    const GS = 0x1D;
    const LF = 0x0A;

    const buffer: number[] = [];
    const addBytes = (bytes: number[]) => buffer.push(...bytes);
    const addText = (text: string) => {
        // Sanitize: Only allow ASCII. Replace others with '?'
        const safeText = text.replace(/[^\x00-\x7F]/g, "?");
        for (let i = 0; i < safeText.length; i++) buffer.push(safeText.charCodeAt(i));
    };

    const init = () => addBytes([ESC, 0x40]);
    const alignLeft = () => addBytes([ESC, 0x61, 0x00]);
    const alignCenter = () => addBytes([ESC, 0x61, 0x01]);
    const alignRight = () => addBytes([ESC, 0x61, 0x02]);
    const boldOn = () => addBytes([ESC, 0x45, 0x01]);
    const boldOff = () => addBytes([ESC, 0x45, 0x00]);
    const cut = () => addBytes([GS, 0x56, 0x42, 0x00]);
    const sizeDouble = () => addBytes([GS, 0x21, 0x11]);
    const sizeNormal = () => addBytes([GS, 0x21, 0x00]);

    // Helpers
    const currency = (val: number) => Math.round(Number(val)).toLocaleString('id-ID');

    // Determine Width based on settings (default 80mm = 48 chars)
    const is58mm = printerSettings?.paper_size === '58mm';
    const width = is58mm ? 32 : 48;
    const separator = "-".repeat(width) + "\n";
    const addRow = (left: string, right: string) => {
        // Simple spacing approach
        const space = width - left.length - right.length;
        const padding = space > 0 ? " ".repeat(space) : " ";
        addText(left + padding + right + "\n");
    };
    const addRow3 = (col1: string, col2: string, col3: string) => {
        // Rough 3 column layout
        const col1W = 20;
        const col2W = 10;
        // Remaining for col3

        let c1 = col1.padEnd(col1W).substring(0, col1W);
        let c2 = col2.padEnd(col2W).substring(0, col2W);
        addText(c1 + c2 + col3 + "\n");
    }


    // --- BUILD REPORT ---
    init();

    // Header
    alignCenter();
    boldOn(); sizeDouble();
    addText((storeName || "AA KARAOKE") + "\n");
    sizeNormal(); boldOff();
    if (storeAddress) addText(storeAddress + "\n");
    if (storePhone) addText(storePhone + "\n");
    addText("\n");
    boldOn(); addText("LAPORAN TUTUP SHIFT\n"); boldOff();
    addText(separator);

    alignLeft();
    addText(`Shift ID : ${shift.id.slice(-6)}\n`);
    addText(`Kasir    : ${shift.cashierName}\n`);
    addText(`Mulai    : ${new Date(shift.startTime).toLocaleString('id-ID')}\n`);
    addText(`Selesai  : ${shift.endTime ? new Date(shift.endTime).toLocaleString('id-ID') : 'ACTIVE'}\n`);
    addText("\n");

    // 1. Penerimaan
    boldOn(); addText("1. RINCIAN PENERIMAAN\n"); boldOff();
    addText(separator);
    Object.entries(paymentBreakdown).forEach(([method, amount]) => {
        addRow(method, "Rp " + currency(Number(amount)));
    });
    addText(separator);
    const totalSales = (Object.values(paymentBreakdown) as number[]).reduce((a, b) => Number(a) + Number(b), 0);
    boldOn(); addRow("TOTAL SALES", "Rp " + currency(totalSales)); boldOff();
    addText("\n");

    // 2. Transaksi
    boldOn(); addText("2. RANGKUMAN TRANSAKSI\n"); boldOff();
    addText(separator);
    invoices.forEach((inv: any, idx: number) => {
        const no = (idx + 1) + ".";
        const id = inv.id ? inv.id.slice(-6).toUpperCase() : '-';
        const name = (inv.customerName || 'Guest').substring(0, 15);
        const tot = currency(inv.total);
        // Custom Row format: No ID Name Total
        // 1. A1B2C Guest Rp 10.000
        addText(`${no.padEnd(3)} ${id.padEnd(7)} ${name.padEnd(16)} ${tot.padStart(15)}\n`);
    });
    addText("\n");

    // 3. Barang Terpakai
    boldOn(); addText("3. BARANG TERPAKAI\n"); boldOff();
    addText(separator);
    productUsage.forEach((p: any) => {
        // Name   Qty   Stock
        addRow(p.name, `${p.qty} Used (S:${p.currentStock})`);
    });
    addText("\n");

    // 5. Batal Order (Skipping Stock Alert for brevity or adding if needed)
    boldOn(); addText("4. BATAL ORDER (VOID)\n"); boldOff();
    addText("------------------------------------------------\n");
    if (cancelledItems && cancelledItems.length > 0) {
        cancelledItems.forEach((p: any) => {
            addText(`${p.name} (${p.qty}x) - ${p.reason}\n`);
            addText(`   @ ${new Date(p.time).toLocaleTimeString('id-ID')}\n`);
        });
    } else {
        addText("   (Tidak ada data)\n");
    }

    addText("\n");
    alignCenter();
    addText(`Updated: ${new Date().toLocaleString()}\n`);
    addText("\n\n\n\n");
    cut();

    // Convert to Base64
    const uint8 = new Uint8Array(buffer);
    let binary = '';
    const len = uint8.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(uint8[i]);
    }
    return window.btoa(binary);
};
