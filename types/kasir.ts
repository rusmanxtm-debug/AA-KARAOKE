/**
 * Shared TypeScript type definitions for the Kasir (Cashier) module.
 * Replaces widespread use of `any` in CashierClient and related components.
 */

// ─── Primitive Unions ─────────────────────────────────────────────────────────

export type PaymentMethod = 'CASH' | 'QRIS' | 'EDC' | 'TRANSFER';
export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'PIUTANG';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type OrderStatus = 'PENDING' | 'PENDING_KITCHEN' | 'PREPARING' | 'READY_TO_SERVE' | 'COMPLETED' | 'CANCELLED';
export type ViewMode = 'GRID' | 'MAP';
export type PackageModalMode = 'CHECKIN' | 'APPLY_PACKAGE';

// ─── UI State ─────────────────────────────────────────────────────────────────

export type AlertState = {
    isOpen: boolean;
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    description: React.ReactNode;
    onConfirm?: () => void;
};

export type SplitPayment = {
    method: string;
    amount: number;
    reference: string;
};

// ─── Package Choice Types ─────────────────────────────────────────────────────

export type PackageChoiceProduct = {
    id: number;
    name: string;
};

export type PackageChoiceGroup = {
    category: string;
    qty: number;
    productIds: number[];
};

// ─── Core Entities ───────────────────────────────────────────────────────────

export type Room = {
    id: string;
    name: string;
    type: string;
    capacity: number;
    status: string;          // "AVAILABLE" | "OCCUPIED" | "MAINTENANCE"
    callingStaff: boolean;
    token: string;
    pricePerHour: number;
    floorId?: number | null;
    x: number;
    y: number;
    width: number;
    height: number;
    shape: string;
    rotation: number;
    sessions: RoomSession[];
    relayChannel?: number | null;
    relayAddress?: string | null;
};

export type RoomSession = {
    id: string;
    roomId: string;
    guestName?: string | null;
    startTime: string;          // ISO string (serialized from server)
    duration: number;
    endTime?: string | null;
    businessDate?: string | null;
    totalAmount: number;
    status: string;             // "ACTIVE" | "COMPLETED" | "PIUTANG"
    paymentStatus: string;      // "UNPAID" | "PARTIAL" | "PAID"
    totalPaid: number;
    paymentMethod?: string | null;
    discount: number;
    promoId?: number | null;
    promoName?: string | null;
    memberId?: string | null;
    member?: Member | null;
    orders: Order[];
    pemanduAssignments: SessionPemandu[];
};

export type Order = {
    id: string;
    sessionId?: string | null;
    type: string;               // "ROOM" | "DIRECT" | "PACKAGE: ..."
    status: string;             // "PENDING" | "COMPLETED" | "CANCELLED"
    total: number;
    discount: number;
    paymentMethod?: string | null;
    createdAt: string;
    items: OrderItem[];
};

export type OrderItem = {
    id: string;
    orderId: string;
    productId: number;
    qty: number;
    price: number;
    product: Product;
};

export type Product = {
    id: number;
    name: string;
    category: string;
    price: number;
    cost: number;
    stock: number;
    unit: string;
    isService: boolean;
    showInCashier: boolean;
    hasTax: boolean;
    hasService: boolean;
    isDiscountable: boolean;
    imageUrl?: string | null;
};

export type Promo = {
    id: number;
    name: string;
    type: string;               // "DISCOUNT" | "PACKAGE" | "FREEBIE"
    value: number;
    description?: string | null;
    active: boolean;
    days: string;
    startTime?: string | null;
    endTime?: string | null;
    packageRoomType?: string | null;
    packageDuration?: number | null;
    packageItems?: string | null;    // JSON string: PackageItem[]
    packageChoices?: string | null;  // JSON string: PackageChoice[]
    numPLIncluded?: number | null;
    category?: string | null;
    imageUrl?: string | null;
    branchId?: number | null;
};

export type RoomTypePricing = {
    id: number;
    roomType: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    price: number;
    branchId?: number | null;
};

export type RoomType = {
    id: number;
    name: string;
    color: string;
    isTimeBased: boolean;
    relatedProductId?: number | null;
    relatedProduct?: Product | null;
    useRelay?: boolean;
    relayType?: string | null;
};

export type Floor = {
    id: number;
    name: string;
    level: number;
    branchId?: number | null;
};

export type MapObject = {
    id: string;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    label?: string | null;
    floorId: number;
};

export type Member = {
    id: string;
    name: string;
    phone: string;
    email?: string | null;
    tier: string;
    points: number;
};

// ─── Pemandu (PL) ────────────────────────────────────────────────────────────

export type PemanduCategory = {
    id: number;
    name: string;
    color: string;
    commission: number;
    sortOrder: number;
    billingType: string;        // "PER_HOUR" | "FIXED"
    relatedProductId?: number | null;
    relatedProduct?: Product | null;
};

export type PemanduLagu = {
    id: number;
    namaAsli: string;
    namaAlias: string;
    phone?: string | null;
    photo?: string | null;
    status: string;
    categoryId?: number | null;
    branchId?: number | null;
    category?: PemanduCategory | null;
    sessionAssignments: SessionPemandu[];
};

export type SessionPemandu = {
    id: string;
    sessionId: string;
    pemanduId: number;
    assignedAt: string;
    couponCode: string;
    commission: number;
    couponPrinted: boolean;
    couponRedeemed: boolean;
    isFree: boolean;
    redeemedAt?: string | null;
    finishedAt?: string | null;
    pemandu?: PemanduLagu;
    session?: RoomSession;
};

// ─── User & Settings ─────────────────────────────────────────────────────────

export type CurrentUser = {
    id: string;
    name: string;
    username: string;
    role: string;
    branchId?: number | null;
    warehouseId?: number | null;
};

// ─── Printer ─────────────────────────────────────────────────────────────────

export type PrintMode = "browser" | "rawbt" | "lan" | "android-native" | "none";

export type PrinterSettings = {
    printMode: PrintMode;
    lanPrinterIp: string;
    androidPrinterMac: string;
    rawbtUrl: string;
    autoPrintOnCheckout: boolean;
    autoPrintOnOrder: boolean;
};

// ─── Bill Calculation ─────────────────────────────────────────────────────────

export type BillLineItem = {
    name: string;
    qty: number;
    unitPrice: number;
    dpp: number;
    service: number;
    tax: number;
    total: number;
};

export type BillSummary = {
    subtotal: number;
    serviceCharge: number;
    taxAmount: number;
    discount: number;
    grandTotal: number;
    lineItems: BillLineItem[];
};
