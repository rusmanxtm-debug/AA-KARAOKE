export const generateReceiptHtml = (order: any, store: any, rates: any, isCopy: boolean = false) => {
    const TAX_RATE = (rates?.taxRate ?? 11) / 100;
    const SERVICE_RATE = (rates?.serviceRate ?? 5) / 100;

    let subtotal = 0;
    let service = 0;
    let tax = 0;

    // 1. Calculate Room Charge
    if (order.roomBill > 0) {
        subtotal += order.roomBill;
    }

    // 2. Calculate Package
    if (order.packagePrice > 0) {
        subtotal += order.packagePrice;
        // Package price usually includes its own tax/service if configured, 
        // but for this breakdown we treat it as a base subtotal item.
    }

    // 3. Calculate Other Items (Price > 0)
    order.items?.filter((i: any) => i.price > 0).forEach((i: any) => {
        const raw = i.price * i.qty;
        let s = 0;
        if (i.product?.hasService) s = raw * SERVICE_RATE;
        let t = 0;
        if (i.product?.hasTax) t = (raw + s) * TAX_RATE;

        subtotal += raw;
        service += s;
        tax += t;
    });

    // 4. Calculate PL Items
    if (order.plItems && order.plItems.length > 0) {
        order.plItems.forEach((pl: any) => {
            subtotal += pl.total;
        });
    }

    const finalSubtotal = order.subtotal !== undefined ? order.subtotal : subtotal;
    const finalService = order.service !== undefined ? order.service : service;
    const finalTax = order.tax !== undefined ? order.tax : tax;

    const ref = order.sessionId ? order.sessionId.slice(-6).toUpperCase() : (order.id?.slice(-6).toUpperCase() || order.invoiceId || '---');
    const date = new Date(order.createdAt || new Date()).toLocaleDateString('id-ID');
    const time = new Date(order.createdAt || new Date()).toLocaleTimeString('id-ID');

    // BUILD HTML SECTIONS
    // Build Sections (Support Multiple Packages)
    const packageOrders = order.orders?.filter((o: any) => o.type?.startsWith('PACKAGE: ') && o.status !== 'CANCELLED') || [];
    const packageOrderIds = new Set(packageOrders.map((o: any) => o.id));
    const otherOrders = order.orders?.filter((o: any) => !packageOrderIds.has(o.id) && o.status !== 'CANCELLED') || [];

    const roomHtml = order.roomName ? `
        <div style="display:flex; justify-content:space-between; font-weight:bold; margin-bottom:2px;">
            <span>Room Charge</span>
            <span>${(order.roomBill || 0).toLocaleString('id-ID')}</span>
        </div>
        <div style="font-size:10px; color:#666; margin-bottom:8px;">
            Room ${order.roomName || ''} (${order.roomType || ''}) • ${order.duration || 1} Jam
        </div>
    ` : '';

    const packagesHtml = packageOrders.map((pkgOrder: any) => {
        const pkgName = pkgOrder.type.replace('PACKAGE: ', '');
        return `
            <div style="border-top:1px dashed #ccc; padding-top:4px; margin-top:4px;">
                <div style="display:flex; justify-content:space-between; font-weight:bold;">
                    <span>Package: ${pkgName}</span>
                    <span>${(pkgOrder.total || 0).toLocaleString('id-ID')}</span>
                </div>
                ${pkgOrder.items?.map((i: any) => `
                    <div style="display:flex; justify-content:space-between; font-size:10px; padding-left:8px; color:#444;">
                        <span>${i.qty}x ${i.product?.name || i.name}</span>
                        <span style="color:green; font-weight:bold;">FREE</span>
                    </div>
                `).join('')}
            </div>`;
    }).join('');

    // Aggregate other items
    const otherItemsMap = new Map();
    otherOrders.forEach((o: any) => {
        o.items?.forEach((item: any) => {
            const key = item.productId;
            if (otherItemsMap.has(key)) {
                otherItemsMap.get(key).qty += item.qty;
            } else {
                otherItemsMap.set(key, { ...item });
            }
        });
    });

    const otherItemsHtml = otherItemsMap.size > 0 ? `
        <div style="border-top:1px dashed #ccc; padding-top:4px; margin-top:4px;">
            <div style="text-align:center; font-size:10px; margin-bottom:4px;">--- F&B / ORDERS ---</div>
            ${Array.from(otherItemsMap.values()).map((i: any) => `
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:2px;">
                    <span>${i.qty}x ${i.product?.name || i.name}</span>
                    <span>${(i.price * i.qty).toLocaleString('id-ID')}</span>
                </div>
            `).join('')}
        </div>
    ` : (order.items && order.items.length > 0 ? `
        <div style="border-top:1px dashed #ccc; padding-top:4px; margin-top:4px;">
            <div style="text-align:center; font-size:10px; margin-bottom:4px;">--- F&B / ORDERS ---</div>
            ${order.items.map((i: any) => `
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:2px;">
                    <span>${i.qty}x ${i.product?.name || i.name}</span>
                    <span>${(i.price * i.qty).toLocaleString('id-ID')}</span>
                </div>
            `).join('')}
        </div>
    ` : '');

    let plItemsHtml = '';
    if ((order.plItems && order.plItems.length > 0) || (order.pemanduList && order.pemanduList.length > 0)) {
        const listHtml = order.plItems ? order.plItems.map((pl: any) => `
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:2px;">
                <span>${pl.name}</span>
                <span>${pl.total.toLocaleString('id-ID')}</span>
            </div>
        `).join('') : order.pemanduList.map((pl: any) => `<div style="font-size:12px;">${pl.className}</div>`).join('');

        plItemsHtml = `
            <div style="border-top:1px dashed #ccc; padding-top:4px; margin-top:4px;">
                <div style="text-align:center; font-size:10px; margin-bottom:4px;">--- . . . ---</div>
                ${listHtml}
            </div>`;
    }

    return `
        <html>
            <head>
                <title>Receipt #${ref}</title>
                <style>
                    body { font-family: 'Courier New', monospace; padding: 20px; font-size: 12px; max-width: 80mm; margin: 0 auto; }
                    .center { text-align: center; }
                    .line { border-bottom: 1px dashed #000; margin: 10px 0; }
                    .bold { font-weight: bold; }
                    .copy-watermark {
                        position: fixed;
                        top: 40%;
                        left: 50%;
                        transform: translate(-50%, -50%) rotate(-45deg);
                        font-size: 80px;
                        font-weight: 900;
                        color: rgba(0,0,0,0.08);
                        border: 15px solid rgba(0,0,0,0.08);
                        padding: 20px;
                        pointer-events: none;
                        z-index: 9999;
                        white-space: nowrap;
                        text-transform: uppercase;
                        letter-spacing: 10px;
                    }
                </style>
            </head>
            <body>
                ${isCopy ? '<div class="copy-watermark">COPY</div>' : ''}
                <div class="center bold" style="font-size:14px;">${store.name}</div>
                <div class="center">${store.address || ''}</div>
                <div class="center">${store.phone || ''}</div>
                <div class="line"></div>
                <div>Date: ${date} ${time}</div>
                <div>Ref: #${ref}</div>
                <div>Cust: ${order.session?.guestName || order.guestName || 'Guest'}</div>
                <div class="line"></div>
                ${roomHtml}
                ${packagesHtml}
                ${otherItemsHtml}
                ${plItemsHtml}
                <div class="line"></div>
                ${order.discount > 0 ? `<div style="display:flex; justify-content:space-between; color:#a00;"><span>Discount</span><span>-${order.discount.toLocaleString('id-ID')}</span></div>` : ''}
                <div style="display:flex; justify-content:space-between;"><span>Subtotal</span><span>${finalSubtotal.toLocaleString('id-ID')}</span></div>
                ${Math.round(finalService) > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Service</span><span>${finalService.toLocaleString('id-ID')}</span></div>` : ''}
                ${Math.round(finalTax) > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Tax</span><span>${finalTax.toLocaleString('id-ID')}</span></div>` : ''}
                ${order.qrisFee > 0 ? `<div style="display:flex; justify-content:space-between;"><span>QRIS Fee</span><span>${order.qrisFee.toLocaleString('id-ID')}</span></div>` : ''}
                <div class="line"></div>
                <div style="display:flex; justify-content:space-between; font-size:14px;" class="bold"><span>TOTAL</span><span>${order.total?.toLocaleString('id-ID') || order.finalTotal?.toLocaleString('id-ID')}</span></div>
                ${order.payments && order.payments.length > 0 ? `
                    <div style="margin-top:8px; border-top:1px dashed #ccc; padding-top:4px;">
                        ${order.payments.map((p: any) => `<div style="display:flex; justify-content:space-between; font-size:11px;"><span>${p.method}</span><span>${p.amount.toLocaleString('id-ID')}</span></div>`).join('')}
                    </div>
                ` : (order.amountTendered > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-top:8px;"><span>TUNAI</span><span>${order.amountTendered.toLocaleString('id-ID')}</span></div>
                ` : '')}
                
                ${(() => {
                    const totalPaid = order.payments?.reduce((s: number, p: any) => s + p.amount, 0) || order.amountTendered || 0;
                    const final = order.total || order.finalTotal || 0;
                    if (totalPaid > final) {
                        return `<div style="display:flex; justify-content:space-between; font-weight:bold; margin-top:4px;"><span>KEMBALIAN</span><span>${(totalPaid - final).toLocaleString('id-ID')}</span></div>`;
                    } else if (totalPaid < final) {
                        return `<div style="display:flex; justify-content:space-between; font-weight:bold; margin-top:4px; color:#a00;"><span>PIUTANG</span><span>${(final - totalPaid).toLocaleString('id-ID')}</span></div>`;
                    }
                    return `<div style="display:flex; justify-content:space-between; font-weight:bold; margin-top:4px;"><span>LUNAS</span><span></span></div>`;
                })()}
                ${isCopy ? '<div class="center" style="margin-top:20px;">-- Reprint Copy --</div>' : ''}
                <script>window.onload = function() { window.print(); }</script>
            </body>
        </html>
    `;
};

// Generate ESC/POS Commands for RawBT (Base64) - Ported from CashierClient
export const generateEscPosReceipt = (data: any, printerSettings: any = {}) => {
    if (!data) return "";

    // Destructure with defaults to avoid crash
    const {
        roomName, roomType, guestName, roomBill, items, totalDue,
        discount, qrisFee, finalTotal, paymentMethod, tax, service,
        invoiceId, isCopy, checkIn, checkOut, duration, pemanduList, plItems,
        amountTendered, change
    } = data;
    const date = new Date().toLocaleDateString('id-ID');
    const time = new Date().toLocaleTimeString('id-ID');

    // ESC/POS Commands
    const ESC = 0x1B;
    const GS = 0x1D;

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
    const sizeNormal = () => addBytes([GS, 0x21, 0x00]);
    const sizeDoubleHeight = () => addBytes([GS, 0x21, 0x01]);
    const sizeDouble = () => addBytes([GS, 0x21, 0x11]);
    const boldOn = () => addBytes([ESC, 0x45, 0x01]);
    const boldOff = () => addBytes([ESC, 0x45, 0x00]);
    const cut = () => addBytes([GS, 0x56, 0x42, 0x00]);

    // Helpers
    const currency = (val: number) => Math.round(val || 0).toLocaleString('id-ID');

    // Determine Width based on settings (default 80mm = 48 chars)
    const is58mm = printerSettings?.paper_size === '58mm';
    const WIDTH = is58mm ? 32 : 48;
    const separator = "-".repeat(WIDTH) + "\n";

    const addRow = (label: string, value: string) => {
        const spaceNeeded = WIDTH - label.length - value.length;
        const spaces = spaceNeeded > 0 ? " ".repeat(spaceNeeded) : " ";
        addText(label + spaces + value + "\n");
    };

    init();

    // Header
    alignCenter();
    boldOn(); sizeDouble();
    // Use printerSettings.store_name if available, else default to generic
    const storeName = printerSettings?.storeName || printerSettings?.store_name || "AA KARAOKE";
    addText(storeName + "\n");
    sizeNormal(); boldOff();

    if (data.isProvisional) {
        alignCenter();
        boldOn();
        addText("****************\n");
        addText(" BILL SEMENTARA \n");
        addText("****************\n");
        boldOff();
        addText("\n");
    } else if (isCopy) {
        alignCenter();
        boldOn(); sizeDouble();
        addText("****************\n");
        addText("*    C O P Y   *\n");
        addText("****************\n");
        sizeNormal(); boldOff();
        addText("\n");
    }

    const storeAddress = printerSettings?.storeAddress || printerSettings?.store_address || "Jl. Jend. Sudirman Kav. 52-53";
    addText(storeAddress + "\n");
    addText(separator);

    alignLeft();
    addText(`Date: ${date} ${time}  Inv: ${invoiceId || '-'}\n`);
    const cashierName = printerSettings.cashier_name || "Admin";
    addText(`Cashier: ${cashierName}\n`);

    boldOn();
    addText(`Room: ${roomName || '-'} (${roomType || '-'}) \n`);
    boldOff();
    addText(`Guest: ${guestName || '-'}\n`);

    alignCenter();
    addText(separator);

    // 1. ROOM CHARGE SECTION
    alignLeft();
    if (roomName) {
        boldOn(); addText("Room Charge\n"); boldOff();
        addText(` Room ${roomName} (${roomType})\n`);
        if (duration) addRow("   Duration", `${duration} Jam`);
        addRow("   Amount", currency(roomBill || 0));
    }

    // 2. PACKAGES SECTION (Multiple Support)
    const packageOrders = data.orders?.filter((o: any) => o.type?.startsWith('PACKAGE: ') && o.status !== 'CANCELLED') || [];
    packageOrders.forEach((order: any) => {
        addText(separator);
        const pkgName = order.type.replace('PACKAGE: ', '');
        boldOn();
        addRow(`Package: ${pkgName}`, currency(order.total || 0));
        boldOff();
        
        // Items within THIS specific package order
        order.items?.forEach((item: any) => {
            const itemName = item.product?.name || item.name || 'Item';
            addRow(`  ${item.qty}x ${itemName}`, "FREE");
        });
    });

    // 3. OTHER ORDERS (Exclude items already shown in packages)
    const packageOrderIds = new Set(packageOrders.map((o: any) => o.id));
    const otherOrders = data.orders?.filter((o: any) => !packageOrderIds.has(o.id) && o.status !== 'CANCELLED') || [];
    
    // Aggregate items from all other orders
    const otherItemsMap = new Map();
    otherOrders.forEach((order: any) => {
        order.items?.forEach((item: any) => {
            const key = item.productId;
            if (otherItemsMap.has(key)) {
                otherItemsMap.get(key).qty += item.qty;
            } else {
                otherItemsMap.set(key, { ...item });
            }
        });
    });

    if (otherItemsMap.size > 0) {
        addText(separator);
        alignCenter();
        addText("--- F&B / ORDERS ---\n");
        alignLeft();
        otherItemsMap.forEach((item: any) => {
            const name = item.product?.name || item.name || 'Item';
            addRow(` ${item.qty}x ${name}`, currency(item.price * item.qty));
        });
    } else if (data.items && data.items.length > 0) {
        addText(separator);
        alignCenter();
        addText("--- F&B / ORDERS ---\n");
        alignLeft();
        data.items.forEach((item: any) => {
            const name = item.product?.name || item.name || 'Item';
            addRow(` ${item.qty}x ${name}`, currency(item.price * item.qty));
        });
    }

    // 4. PEMANDU LAGU (Disguised)
    if ((plItems && plItems.length > 0) || (pemanduList && pemanduList.length > 0)) {
        addText(separator);
        alignCenter();
        boldOn(); addText("--- . . . ---\n"); boldOff();
        alignLeft();
        
        if (plItems && plItems.length > 0) {
            plItems.forEach((pl: any) => {
                addRow(` ${pl.name}`, currency(pl.total));
            });
        } else {
            pemanduList.forEach((pl: any) => {
                addText(` ${pl.className}\n`);
            });
        }
    }

    alignCenter();
    addText(separator);

    // Totals
    alignLeft();
    if (discount > 0) addRow("Discount", `-${currency(discount)}`);
    addRow("Subtotal", currency((totalDue || 0) - (tax || 0) - (service || 0)));
    if (Math.round(service) > 0) addRow("Service", currency(service));
    if (Math.round(tax) > 0) addRow("Tax", currency(tax));
    if (qrisFee > 0) addRow("QRIS Fee", currency(qrisFee));

    alignCenter();
    addText("------------------------------------------------\n");
    sizeDouble();
    addText(`TOTAL: Rp ${currency(finalTotal || totalDue)}\n`);
    sizeNormal();
    addText("------------------------------------------------\n");

    alignLeft();
    
    if (data.payments && data.payments.length > 0) {
        addText(separator);
        data.payments.forEach((p: any) => {
            addRow(`PAY: ${p.method}`, currency(p.amount));
        });
    } else {
        addText(`Payment: ${paymentMethod || '-'}\n`);
        if (amountTendered > 0) {
            addRow("TUNAI", currency(amountTendered));
        }
    }

    const totalPaid = data.payments?.reduce((s: number, p: any) => s + p.amount, 0) || amountTendered || 0;
    const finalExpected = finalTotal || totalDue || 0;
    
    if (totalPaid > finalExpected) {
        addRow("KEMBALIAN", currency(totalPaid - finalExpected));
    } else if (totalPaid < finalExpected) {
        addRow("PIUTANG", currency(finalExpected - totalPaid));
    } else {
        addRow("STATUS", "LUNAS");
    }

    // Footer
    alignCenter();
    addText("\n");
    addText("THANK YOU\n");
    addText("PLEASE COME AGAIN\n");
    if (data.cashierName || data.userName) {
        addText("\n");
        boldOn();
        sizeDoubleHeight();
        addText((data.cashierName || data.userName).toUpperCase() + "\n");
        sizeNormal();
        boldOff();
    }
    addText("\n\n\n\n");
    cut();

    // Base64
    const uint8 = new Uint8Array(buffer);
    let binary = '';
    const len = uint8.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(uint8[i]);

    return window.btoa(binary);
};

// Generate Standalone Commission Coupon for PL
export const generatePemanduCoupon = (data: any, printerSettings: any = {}) => {
    if (!data) return "";

    const {
        couponCode, pemanduAlias, categoryName, commission,
        roomName, guestName, assignedAt
    } = data;
    
    const date = new Date(assignedAt || new Date()).toLocaleDateString('id-ID');
    const time = new Date(assignedAt || new Date()).toLocaleTimeString('id-ID');

    const buffer: number[] = [];
    const addBytes = (bytes: number[]) => buffer.push(...bytes);
    const addText = (text: string) => {
        const safeText = text.replace(/[^\x00-\x7F]/g, "?");
        for (let i = 0; i < safeText.length; i++) buffer.push(safeText.charCodeAt(i));
    };

    const ESC = 0x1B;
    const GS = 0x1D;
    const init = () => addBytes([ESC, 0x40]);
    const alignLeft = () => addBytes([ESC, 0x61, 0x00]);
    const alignCenter = () => addBytes([ESC, 0x61, 0x01]);
    const sizeNormal = () => addBytes([GS, 0x21, 0x00]);
    const sizeDoubleHeight = () => addBytes([GS, 0x21, 0x01]);
    const sizeDouble = () => addBytes([GS, 0x21, 0x11]);
    const boldOn = () => addBytes([ESC, 0x45, 0x01]);
    const boldOff = () => addBytes([ESC, 0x45, 0x00]);
    const cut = () => addBytes([GS, 0x56, 0x42, 0x00]);

    const is58mm = printerSettings?.paper_size === '58mm';
    const WIDTH = is58mm ? 32 : 48;
    const separator = "=".repeat(WIDTH) + "\n";
    const line = "-".repeat(WIDTH) + "\n";

    const addRow = (label: string, value: string) => {
        const spaceNeeded = WIDTH - label.length - value.length;
        const spaces = spaceNeeded > 0 ? " ".repeat(spaceNeeded) : " ";
        addText(label + spaces + value + "\n");
    };

    init();
    alignCenter();
    addText(separator);
    boldOn(); sizeDouble();
    addText("KUPON\n");
    sizeNormal(); boldOff();
    addText(separator);
    
    alignLeft();
    addRow("Kode", couponCode || "-");
    addRow("Tanggal", `${date} ${time}`);
    addText(line);
    
    boldOn();
    addRow("Class", categoryName || "-");
    boldOff();
    
    sizeDouble();
    alignCenter();
    addText(`\nRp ${(commission || 0).toLocaleString('id-ID')}\n\n`);
    sizeNormal();
    
    alignLeft();
    addText(line);
    addRow("Room", roomName || "-");
    addRow("Guest", guestName || "-");
    addRow("Pemandu", pemanduAlias || "-");
    addText(line);
    
    if (data.userName) {
        alignCenter();
        boldOn();
        sizeDoubleHeight();
        addText(data.userName.toUpperCase() + "\n");
        sizeNormal();
        boldOff();
    }

    alignCenter();
    addText("\nTukarkan ke kasir/admin\nuntuk klaim komisi.\n");
    addText("\n\n\n\n");
    cut();

    const uint8 = new Uint8Array(buffer);
    let binary = '';
    const len = uint8.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(uint8[i]);

    return window.btoa(binary);
};
