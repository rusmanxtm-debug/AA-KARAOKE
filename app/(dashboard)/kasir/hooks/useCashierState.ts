"use client";

import { useState, useEffect } from "react";
import type {
    Room, RoomSession, Member, Promo, Floor, RoomType, MapObject,
    PemanduLagu, PemanduCategory, CurrentUser,
    PaymentMethod, ViewMode, PackageModalMode,
    AlertState, SplitPayment, PackageChoiceGroup,
} from "@/types/kasir";
import type { ReceiptData, DirectOrderSnapshot } from "@/types/receipt";

// ─── Default Values ────────────────────────────────────────────────────────────

const DEFAULT_ALERT: AlertState = {
    isOpen: false,
    type: "info",
    title: "",
    description: "",
};

const DEFAULT_SPLIT_PAYMENTS: SplitPayment[] = [
    { method: "CASH", amount: 0, reference: "" },
    { method: "TRANSFER", amount: 0, reference: "" },
];

// ─── Props ─────────────────────────────────────────────────────────────────────

export type CashierStateProps = {
    initialRooms: Room[];
    initialPricing: unknown[];
    initialFloors: Floor[];
    initialRoomTypes: RoomType[];
    initialMapObjects: MapObject[];
    initialPromos: Promo[];
    initialPemandu: PemanduLagu[];
    initialCategories: PemanduCategory[];
    initialSettings: Record<string, string>;
};

// ─── Hook ──────────────────────────────────────────────────────────────────────

export function useCashierState({
    initialRooms,
    initialPricing,
    initialFloors,
    initialRoomTypes,
    initialMapObjects,
    initialPromos,
    initialPemandu,
    initialCategories,
}: CashierStateProps) {

    // ── Server-synced data (refreshed via router.refresh + useEffect) ──────────
    const [rooms, setRooms] = useState<Room[]>(initialRooms);
    const [pricing, setPricing] = useState<unknown[]>(initialPricing);
    const [floors, setFloors] = useState<Floor[]>(initialFloors);
    const [roomTypes, setRoomTypes] = useState<RoomType[]>(initialRoomTypes);
    const [mapObjects, setMapObjects] = useState<MapObject[]>(initialMapObjects);
    const [promos, setPromos] = useState<Promo[]>(initialPromos);
    const [pemandu, setPemandu] = useState<PemanduLagu[]>(initialPemandu);
    const [categories, setCategories] = useState<PemanduCategory[]>(initialCategories);

    useEffect(() => {
        setRooms(initialRooms);
        setPricing(initialPricing);
        setFloors(initialFloors);
        setRoomTypes(initialRoomTypes);
        setMapObjects(initialMapObjects);
        setPromos(initialPromos);
        setPemandu(initialPemandu);
        setCategories(initialCategories);
    }, [initialRooms, initialPricing, initialFloors, initialRoomTypes, initialMapObjects, initialPromos, initialPemandu, initialCategories]);

    // ── View ──────────────────────────────────────────────────────────────────
    const [viewMode, setViewMode] = useState<ViewMode>("MAP");
    const [activeFloorId, setActiveFloorId] = useState<number | null>(initialFloors[0]?.id ?? null);
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialRooms[0]?.id ?? null);
    const [showMobilePanel, setShowMobilePanel] = useState(false);
    const [currentTime, setCurrentTime] = useState(() => Date.now());

    useEffect(() => {
        const interval = setInterval(() => setCurrentTime(Date.now()), 10_000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (selectedRoomId) setShowMobilePanel(true);
    }, [selectedRoomId]);

    // ── Modal open/close flags ─────────────────────────────────────────────────
    const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const [isOrderOpen, setIsOrderOpen] = useState(false);
    const [isDirectOrderOpen, setIsDirectOrderOpen] = useState(false);
    const [isExtendOpen, setIsExtendOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [isPemanduAssignOpen, setIsPemanduAssignOpen] = useState(false);
    const [isPrinterSettingsOpen, setIsPrinterSettingsOpen] = useState(false);
    const [isShiftErrorOpen, setIsShiftErrorOpen] = useState(false);
    const [isApplyPackageListOpen, setIsApplyPackageListOpen] = useState(false);
    const [isQRISModalOpen, setIsQRISModalOpen] = useState(false);
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);

    // Piutang
    const [isPiutangListOpen, setIsPiutangListOpen] = useState(false);
    const [isSettlePiutangOpen, setIsSettlePiutangOpen] = useState(false);

    // ── QRIS state ────────────────────────────────────────────────────────────
    const [qrisStatus, setQrisStatus] = useState<"PENDING" | "SUCCESS">("PENDING");
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState("");
    const [qrisOrderId, setQrisOrderId] = useState("");
    const [qrisLoading, setQrisLoading] = useState(false);
    const [isDirectOrderQris, setIsDirectOrderQris] = useState(false);

    // ── Receipt ───────────────────────────────────────────────────────────────
    const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
    const [directOrderData, setDirectOrderData] = useState<DirectOrderSnapshot | null>(null);

    // ── Package choices ───────────────────────────────────────────────────────
    const [isPackageChoiceOpen, setIsPackageChoiceOpen] = useState(false);
    const [currentPackageChoices, setCurrentPackageChoices] = useState<PackageChoiceGroup[]>([]);
    const [selectedPackageItems, setSelectedPackageItems] = useState<{ productId: number; qty: number }[]>([]);
    const [packageModalMode, setPackageModalMode] = useState<PackageModalMode>("CHECKIN");
    const [selectedApplyPackagePromoId, setSelectedApplyPackagePromoId] = useState<number | null>(null);

    // ── Piutang ───────────────────────────────────────────────────────────────
    const [piutangSessions, setPiutangSessions] = useState<RoomSession[]>([]);
    const [selectedPiutangSession, setSelectedPiutangSession] = useState<RoomSession | null>(null);
    const [settleAmount, setSettleAmount] = useState<number | "">("");

    // ── Transfer ──────────────────────────────────────────────────────────────
    const [selectedTransferRoomId, setSelectedTransferRoomId] = useState("");
    const [isTransferring, setIsTransferring] = useState(false);

    // ── Cart search/filter ─────────────────────────────────────────────────────
    const [orderSearchTerm, setOrderSearchTerm] = useState("");
    const [activeOrderCategory, setActiveOrderCategory] = useState("ALL");

    // ── Global alert ──────────────────────────────────────────────────────────
    const [alertState, setAlertState] = useState<AlertState>(DEFAULT_ALERT);

    const showAlert = (
        type: AlertState["type"],
        title: string,
        description: string
    ) => setAlertState({ isOpen: true, type, title, description });

    const closeAlert = () => setAlertState((prev) => ({ ...prev, isOpen: false }));

    return {
        // Data
        rooms, setRooms,
        pricing, setPricing,
        floors, setFloors,
        roomTypes, setRoomTypes,
        mapObjects, setMapObjects,
        promos, setPromos,
        pemandu, setPemandu,
        categories, setCategories,

        // View
        viewMode, setViewMode,
        activeFloorId, setActiveFloorId,
        selectedRoomId, setSelectedRoomId,
        showMobilePanel, setShowMobilePanel,
        currentTime,

        // Modals
        isAddRoomOpen, setIsAddRoomOpen,
        isCheckoutOpen, setIsCheckoutOpen,
        isOrderOpen, setIsOrderOpen,
        isDirectOrderOpen, setIsDirectOrderOpen,
        isExtendOpen, setIsExtendOpen,
        isReceiptOpen, setIsReceiptOpen,
        isTransferModalOpen, setIsTransferModalOpen,
        isPemanduAssignOpen, setIsPemanduAssignOpen,
        isPrinterSettingsOpen, setIsPrinterSettingsOpen,
        isShiftErrorOpen, setIsShiftErrorOpen,
        isApplyPackageListOpen, setIsApplyPackageListOpen,
        isQRISModalOpen, setIsQRISModalOpen,
        isPinModalOpen, setIsPinModalOpen,
        isPiutangListOpen, setIsPiutangListOpen,
        isSettlePiutangOpen, setIsSettlePiutangOpen,

        // QRIS
        qrisStatus, setQrisStatus,
        qrCodeDataUrl, setQrCodeDataUrl,
        qrisOrderId, setQrisOrderId,
        qrisLoading, setQrisLoading,
        isDirectOrderQris, setIsDirectOrderQris,

        // Receipt
        receiptData, setReceiptData,
        directOrderData, setDirectOrderData,

        // Package
        isPackageChoiceOpen, setIsPackageChoiceOpen,
        currentPackageChoices, setCurrentPackageChoices,
        selectedPackageItems, setSelectedPackageItems,
        packageModalMode, setPackageModalMode,
        selectedApplyPackagePromoId, setSelectedApplyPackagePromoId,

        // Piutang
        piutangSessions, setPiutangSessions,
        selectedPiutangSession, setSelectedPiutangSession,
        settleAmount, setSettleAmount,

        // Transfer
        selectedTransferRoomId, setSelectedTransferRoomId,
        isTransferring, setIsTransferring,

        // Cart
        orderSearchTerm, setOrderSearchTerm,
        activeOrderCategory, setActiveOrderCategory,

        // Alert
        alertState, setAlertState, showAlert, closeAlert,
    };
}

export type CashierState = ReturnType<typeof useCashierState>;
