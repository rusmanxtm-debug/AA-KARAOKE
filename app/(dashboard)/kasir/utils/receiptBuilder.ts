import type { ReceiptData, DirectOrderSnapshot } from "@/types/receipt";
import type { PaymentMethod, SplitPayment, Room, RoomSession } from "@/types/kasir";

export const buildCheckoutReceipt = (
    activeRoom: Room,
    activeSession: RoomSession,
    totals: any,
    roomBill: number,
    promoName: string | null,
    qrisFee: number,
    totalWithQrisFee: number,
    totalTenderedAmount: number,
    paymentMethod: PaymentMethod | "PIUTANG" | "SPLIT",
    splitPayments: SplitPayment[],
    isSplitPayment: boolean,
    paymentRef: string,
    currentTime: number,
    currentUser: any,
    invoiceId: string = "---"
): ReceiptData => {
    // Calculate PL Items for receipt
    const plItems = activeSession.pemanduAssignments?.map((a: any) => {
        const product = a.pemandu?.category?.relatedProduct;
        if (!product || a.isFree) return null;

        const startT = activeSession.startTime ? new Date(activeSession.startTime).getTime() : currentTime;
        const billedHours = Math.ceil(Math.max(1, (currentTime - startT) / (1000 * 60 * 60)));
        const price = product.price || 0;
        const billingType = a.pemandu?.category?.billingType || 'PER_HOUR';
        const billedQty = billingType === 'PER_SESSION' ? 1 : billedHours;

        return {
            name: `${a.pemandu?.category?.name || 'PL'}${a.pemandu?.namaAlias ? ` - ${a.pemandu.namaAlias}` : ''}`,
            qty: billedQty,
            price: price,
            total: billedQty * price
        };
    }).filter(Boolean) || [];

    const finalPayments = isSplitPayment
        ? splitPayments.filter(p => p.amount > 0)
        : [{ method: paymentMethod as string, amount: totalTenderedAmount, reference: paymentRef }];

    return {
        roomName: activeRoom.name,
        roomType: activeRoom.type,
        promoName: promoName || null,
        packagePrice: totals.packagePrice,
        guestName: activeSession.guestName || null,
        roomBill: roomBill,
        checkIn: activeSession.startTime,
        checkOut: new Date().toISOString(),
        duration: Math.ceil(Math.max(activeSession.duration || 1, (new Date().getTime() - new Date(activeSession.startTime).getTime()) / (1000 * 60 * 60))),
        items: activeSession.orders.filter((o: any) => o.status !== 'CANCELLED').flatMap((o: any) => o.items) as any,
        orders: activeSession.orders as any,
        totalDue: totals.grandTotal,
        discount: totals.discount,
        qrisFee: qrisFee,
        finalTotal: totalWithQrisFee,
        paymentMethod: isSplitPayment ? 'SPLIT' : (paymentMethod as any),
        payments: finalPayments,
        tax: totals.tax,
        service: totals.service,
        plItems: plItems as any,
        pemanduList: activeSession.pemanduAssignments?.map((a: any) => ({
            alias: a.pemandu.namaAlias,
            className: a.pemandu.category?.name || '-'
        })) || [],
        cashierName: currentUser?.name || 'Admin',
        amountTendered: totalTenderedAmount,
        change: Math.max(0, totalTenderedAmount - totalWithQrisFee),
        invoiceId,
    };
};

export const buildDirectOrderReceipt = (
    orderItems: any[],
    products: any[],
    totals: any,
    qrisFee: number,
    finalTotal: number,
    paymentMethod: PaymentMethod | "PIUTANG",
    amountTenderedStr: string,
    currentUser: any,
    invoiceId: string = "---"
): { receiptData: ReceiptData, directData: DirectOrderSnapshot } => {
    // Create enriched receipt items
    const enrichedReceiptItems = orderItems.map((i) => {
        const p = products.find((pItem: any) => pItem.id === i.productId);
        return {
            name: i.name,
            qty: i.qty,
            price: i.price,
            total: i.price * i.qty,
            isPackage: i.isPackage,
            product: p
        };
    });

    const isPiutang = paymentMethod === "PIUTANG";
    const amountTenderedNum = isPiutang ? 0 : (parseFloat(amountTenderedStr) || finalTotal);

    const directData: DirectOrderSnapshot = {
        items: orderItems.map(i => {
            return { name: i.name || "", qty: i.qty, price: i.price || 0, total: (i.price || 0) * i.qty };
        }),
        subtotal: totals.subtotal,
        tax: totals.tax,
        service: totals.service,
        discount: totals.discount,
        grandTotal: totals.grandTotal,
        qrisFee,
        finalTotal,
        paymentMethod: paymentMethod as PaymentMethod,
        cashierName: currentUser?.name || "Admin"
    };

    const receiptData: ReceiptData = {
        roomName: "DIRECT ORDER",
        roomType: "NON-ROOM",
        guestName: "Walk-in Guest",
        items: enrichedReceiptItems,
        orders: [], // Not associated with a standard room session order
        totalDue: totals.grandTotal,
        subtotal: totals.subtotal,
        tax: totals.tax,
        service: totals.service,
        discount: totals.discount,
        qrisFee: qrisFee,
        finalTotal: finalTotal,
        paymentMethod: paymentMethod as PaymentMethod,
        cashierName: currentUser?.name || "Admin",
        invoiceId,
        amountTendered: amountTenderedNum,
        change: isPiutang ? 0 : Math.max(0, amountTenderedNum - finalTotal),
        checkIn: new Date().toISOString(),
        checkOut: new Date().toISOString(),
        duration: 0,
        roomBill: 0,
        packagePrice: 0,
        plItems: [],
        pemanduList: []
    };

    return { receiptData, directData };
};
