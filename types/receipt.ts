/**
 * Centralized TypeScript types for receipt and billing data.
 * Replaces `receiptData: any` and `directOrderData: any` usage.
 */

import type { PaymentMethod, SplitPayment } from "./kasir";

// ─── Receipt Data ─────────────────────────────────────────────────────────────

export type ReceiptLineItem = {
    name: string;
    qty: number;
    price: number;
    total: number;
};

export type PemanduReceiptEntry = {
    alias: string;
    className: string;
};

/** Full receipt snapshot passed to the print helper and ReceiptModal */
export type ReceiptData = {
    invoiceId: string;
    roomName: string;
    roomType: string;
    guestName: string | null;
    cashierName: string;

    // Timing
    checkIn: string;        // ISO string
    checkOut: string;       // ISO string
    duration: number;       // hours

    // Billing
    roomBill: number;
    orderBill?: number;
    plBill?: number;
    packagePrice: number;
    subtotal?: number;
    tax: number;
    service: number;
    discount: number;
    totalDue: number;
    qrisFee: number;
    finalTotal: number;

    // Payment
    paymentMethod: PaymentMethod | "SPLIT" | "PIUTANG";
    amountTendered: number;
    change: number;
    payments?: SplitPayment[];
    paymentRef?: string;

    // Promo / Package
    promoName?: string | null;

    // Items
    items: ReceiptLineItem[];
    orders: OrderRef[];
    plItems: ReceiptLineItem[];
    pemanduList: PemanduReceiptEntry[];

    // Flags
    isProvisional?: boolean;
};

/** Minimal order reference (avoid re-fetching) */
export type OrderRef = {
    id: string;
    type: string;
    status: string;
    total: number;
    items: ReceiptLineItem[];
};

// ─── Direct Order Snapshot ─────────────────────────────────────────────────────

export type DirectOrderSnapshot = {
    items: ReceiptLineItem[];
    subtotal: number;
    tax: number;
    service: number;
    discount: number;
    grandTotal: number;
    qrisFee: number;
    finalTotal: number;
    paymentMethod: PaymentMethod;
    storeName?: string;
    storeAddress?: string;
    storePhone?: string;
    cashierName?: string;
};

// ─── Bill Totals ──────────────────────────────────────────────────────────────

export type BillTotals = {
    roomBill: number;
    orderBill: number;
    plBill: number;
    packagePrice: number;
    subtotal: number;
    tax: number;
    service: number;
    discount: number;
    total: number;
    grandTotal: number;
};
