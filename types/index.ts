/**
 * Centralized TypeScript type definitions for AA Karaoke System.
 * Replaces scattered `any` types with proper interfaces.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────

export type RoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'PIUTANG' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type PaymentMethod = 'CASH' | 'QRIS' | 'TRANSFER' | 'EDC' | 'PIUTANG';
export type OrderStatus = 'PENDING' | 'PENDING_KITCHEN' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'PIUTANG';
export type ShiftStatus = 'OPEN' | 'CLOSED';
export type WAStatus = 'DISCONNECTED' | 'INITIALIZING' | 'SCAN_QR' | 'AUTHENTICATED' | 'CONNECTED' | 'AUTH_FAILURE' | string;

// ─── Core Domain Models ───────────────────────────────────────────────────────

export interface Branch {
    id:        number;
    name:      string;
    location?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface Room {
    id:           string;
    name:         string;
    type:         string;
    capacity:     number;
    status:       RoomStatus;
    callingStaff: boolean;
    token:        string;
    pricePerHour: number;
    floorId?:     number;
    x:            number;
    y:            number;
    width:        number;
    height:       number;
    shape:        string;
    rotation:     number;
    sessions?:    RoomSession[];
    floor?:       Floor;
    relayChannel?: number;
    relayAddress?: string;
}

export interface Floor {
    id:       number;
    name:     string;
    level:    number;
    branchId?: number;
    rooms?:   Room[];
}

export interface RoomSession {
    id:            string;
    roomId:        string;
    guestName?:    string;
    startTime:     Date;
    duration:      number;
    endTime?:      Date;
    businessDate?: Date;
    totalAmount:   number;
    status:        SessionStatus;
    paymentStatus: PaymentStatus;
    totalPaid:     number;
    paymentMethod?: string;
    paymentRef?:   string;
    discount:      number;
    promoId?:      number;
    promoName?:    string;
    memberId?:     string;
    room?:         Room;
    orders?:       Order[];
    payments?:     PaymentTransaction[];
    member?:       Member;
    pemanduAssignments?: SessionPemandu[];
}

export interface Order {
    id:            string;
    sessionId?:    string;
    userId?:       string;
    type:          string;
    status:        OrderStatus;
    paymentStatus: PaymentStatus;
    totalPaid:     number;
    total:         number;
    discount:      number;
    paymentMethod?: string;
    paymentRef?:   string;
    createdAt:     Date;
    shiftId?:      string;
    businessDate?: Date;
    items?:        OrderItem[];
    payments?:     PaymentTransaction[];
}

export interface OrderItem {
    id:        string;
    orderId:   string;
    productId: number;
    qty:       number;
    price:     number;
    product?:  Product;
}

export interface Product {
    id:             number;
    name:           string;
    category:       string;
    price:          number;
    cost:           number;
    stock:          number;
    minStock:       number;
    unit:           string;
    isService:      boolean;
    showInCashier:  boolean;
    showInCustomer: boolean;
    hasTax:         boolean;
    hasService:     boolean;
    isDiscountable: boolean;
    imageUrl?:      string;
    deletedAt?:     Date;
}

export interface Promo {
    id:              number;
    name:            string;
    type:            string; // 'DISCOUNT' | 'PACKAGE' | 'FREEBIE' | 'PERCENT'
    value:           number;
    description?:    string;
    active:          boolean;
    days:            string;
    startTime?:      string;
    endTime?:        string;
    packageRoomType?: string;
    packageDuration?: number;
    packageItems?:   string; // JSON string
    packageChoices?: string; // JSON string
    numPLIncluded?:  number;
    category?:       string;
    imageUrl?:       string;
    branchId?:       number;
}

export interface PaymentTransaction {
    id:           string;
    orderId?:     string;
    sessionId?:   string;
    shiftId?:     string;
    amount:       number;
    method:       PaymentMethod;
    reference?:   string;
    createdAt:    Date;
    businessDate?: Date;
}

export interface Shift {
    id:           string;
    cashierName:  string;
    startTime:    Date;
    endTime?:     Date;
    businessDate?: Date;
    startCash:    number;
    endCash?:     number;
    expectedCash?: number;
    status:       ShiftStatus;
    notes?:       string;
    transactions: number;
    totalSales:   number;
    cashIn:       number;
    cashOut:      number;
    branchId?:    number;
}

export interface Member {
    id:        string;
    name:      string;
    phone:     string;
    email?:    string;
    tier:      string;
    points:    number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Song {
    id:         number;
    title:      string;
    artist:     string;
    genre?:     string;
    language:   string;
    fileUrl:    string;
    filePath?:  string;
    locationId?: number;
    active:     boolean;
    createdAt:  Date;
    updatedAt:  Date;
    playCount:  number;
}

export interface PemanduLagu {
    id:         number;
    namaAsli:   string;
    namaAlias:  string;
    phone?:     string;
    photo?:     string;
    status:     string;
    notes?:     string;
    categoryId?: number;
    branchId?:  number;
    category?:  PemanduCategory;
}

export interface PemanduCategory {
    id:               number;
    name:             string;
    color:            string;
    commission:       number;
    sortOrder:        number;
    relatedProductId?: number;
    billingType:      string; // 'PER_HOUR' | 'PER_SESSION'
    relatedProduct?:  Product;
}

export interface SessionPemandu {
    id:             string;
    sessionId:      string;
    pemanduId:      number;
    assignedAt:     Date;
    couponCode:     string;
    commission:     number;
    couponPrinted:  boolean;
    couponRedeemed: boolean;
    isFree:         boolean;
    redeemedAt?:    Date;
    finishedAt?:    Date;
    pemandu?:       PemanduLagu;
}

// ─── UI / Component Types ────────────────────────────────────────────────────

export interface CartItem {
    productId:   number;
    name:        string;
    price:       number;
    qty:         number;
    isPackage?:  boolean;
}

export interface BillTotals {
    roomBill:     number;
    orderBill:    number;
    plBill:       number;
    packagePrice: number;
    subtotal:     number;
    tax:          number;
    service:      number;
    discount:     number;
    grandTotal:   number;
}

export interface ReceiptData {
    roomName:      string;
    roomType:      string;
    promoName?:    string;
    packagePrice:  number;
    guestName?:    string;
    roomBill:      number;
    checkIn:       string;
    checkOut:      string;
    duration:      number;
    items:         OrderItem[];
    orders:        Order[];
    totalDue:      number;
    discount:      number;
    qrisFee:       number;
    finalTotal:    number;
    paymentMethod: string;
    tax:           number;
    service:       number;
    plItems:       { name: string; qty: number; price: number; total: number }[];
    pemanduList:   { alias: string; className: string }[];
    cashierName:   string;
    amountTendered: number;
    change:        number;
    invoiceId:     string;
    isProvisional?: boolean;
}

// ─── Socket Events ───────────────────────────────────────────────────────────

export interface QueueSong {
    id?:       number;
    title:     string;
    artist:    string;
    src:       string;
    fileUrl?:  string;
    thumbnail?: string;
}

export interface QueueUpdatePayload {
    roomId:      string;
    queue:       QueueSong[];
    currentSong: QueueSong | null;
}

// ─── API Response Types ──────────────────────────────────────────────────────

export interface ApiSuccess<T = void> {
    success: true;
    data?:   T;
    message?: string;
}

export interface ApiError {
    success: false;
    error:   string;
    code:    string;
}

export type ApiResponse<T = void> = ApiSuccess<T> | ApiError;

// ─── User / Auth Types ───────────────────────────────────────────────────────

export interface UserPermissions {
    accessAdmin:        boolean;
    accessCashier:      boolean;
    canManageUsers:     boolean;
    canManageRoles:     boolean;
    canManageInventory: boolean;
    canManageRooms:     boolean;
    canViewReports:     boolean;
    canManageSettings:  boolean;
}

export interface CurrentUser {
    id:           string;
    name:         string;
    username:     string;
    role:         string;
    permissions?: UserPermissions;
    branchId?:    number;
    warehouseId?: number;
}
