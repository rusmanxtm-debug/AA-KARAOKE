"use client";

import React, { useEffect, useTransition, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mic2, Printer } from "lucide-react";
import AlertModal from "@/components/ui/AlertModal";

// ── Hooks ──
import { useCashierState } from "@/app/(dashboard)/kasir/hooks/useCashierState";
import { usePrinterSettings } from "@/app/(dashboard)/kasir/hooks/usePrinterSettings";
import { useCart } from "@/app/(dashboard)/kasir/hooks/useCart";
import { useSocketListener } from "@/app/(dashboard)/kasir/hooks/useSocketListener";
import { useBillCalculator } from "@/app/hooks/useBillCalculator";
import { useQrisPolling } from "@/app/(dashboard)/kasir/hooks/useQrisPolling";

// ── Components ──
import RoomGrid from "@/app/(dashboard)/kasir/components/RoomGrid";
import BillPanel from "@/app/(dashboard)/kasir/components/BillPanel";
import PrinterSettingsModal from "@/app/(dashboard)/kasir/components/PrinterSettingsModal";
// ── Modals ──
import {
    StartSessionModal,
    CheckoutModal,
    DirectOrderModal,
    ExtendModal,
    TransferModal,
    ReceiptModal,
    PiutangModal,
    OrderModal,
    PemanduAssignModal,
} from "@/app/(dashboard)/kasir/modals";

// ── Types ──
import type { CashierStateProps } from "@/app/(dashboard)/kasir/hooks/useCashierState";
import type { ReceiptData, DirectOrderSnapshot } from "@/types/receipt";

export default function CashierClient(props: CashierStateProps & {
    initialProducts: any[];
    currentUser?: any;
}) {
    const { initialProducts, currentUser } = props;
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    // ── 1. State Hooks ──
    const state = useCashierState(props);
    const cart = useCart();
    
    // Printer Settings & Dispatcher
    const { printerSettings, saveSettings, print, calculateQrisFee } = usePrinterSettings({
        initialSettings: props.initialSettings,
        onSuccess: (msg) => state.showAlert("success", "Printer Settings", msg),
        onError: (msg) => state.showAlert("error", "Print Error", msg)
    });

    // ── 2. Real-time updates ──
    useSocketListener();

    // ── 3. Initial URL Param Handlers ──
    useEffect(() => {
        let hasParamsToClean = false;
        if (searchParams.get("settings") === "true") {
            state.setIsPrinterSettingsOpen(true);
            hasParamsToClean = true;
        }
        if (searchParams.get("piutang") === "true") {
            state.setIsPiutangListOpen(true);
            hasParamsToClean = true;
        }
        const floorIdParam = searchParams.get("floorId");
        if (floorIdParam) state.setActiveFloorId(parseInt(floorIdParam));

        if (hasParamsToClean) {
            const url = new URL(window.location.href);
            url.searchParams.delete("settings");
            url.searchParams.delete("piutang");
            window.history.replaceState({}, "", url.pathname + url.search);
        }
    }, [searchParams, state]);

    // ── 4. Derived Data ──
    const activeRoom = state.rooms.find((r) => r.id === state.selectedRoomId);
    const activeSession = activeRoom?.sessions?.[0];

    const { calculateRoomBill, calculateTotals, taxRate, serviceRate } = useBillCalculator(
        props.initialSettings,
        state.pricing,
        state.roomTypes,
        state.promos
    );

    const roomBill = activeSession ? calculateRoomBill(activeRoom!, activeSession, state.currentTime) : 0;
    const totals = activeSession
        ? calculateTotals(
              roomBill,
              activeSession.orders,
              0,
              initialProducts,
              activeRoom?.type,
              activeSession.pemanduAssignments,
              new Date(activeSession.startTime).getTime(),
              state.currentTime,
              activeSession.promoName || undefined
          )
        : { roomBill: 0, orderBill: 0, plBill: 0, packagePrice: 0, subtotal: 0, tax: 0, service: 0, total: 0, discount: 0, grandTotal: 0 };

    // Checkout Discount Logic
    const checkoutMaxDiscountable = !activeSession ? 0 : (() => {
        let val = roomBill;
        activeSession.orders.forEach((o: any) => {
            o.items.forEach((item: any) => {
                const product = initialProducts.find(p => p.id === item.productId || p.id === item.product?.id);
                if (product?.isDiscountable) val += (item.price * item.qty);
            });
        });
        return val;
    })();

    // ── 5. QRIS Integration ──
    const { startPolling, stopPolling } = useQrisPolling({
        onSuccess: () => {
            state.setQrisStatus("SUCCESS");
            setTimeout(() => {
                state.setIsQRISModalOpen(false);
                if (state.isDirectOrderQris) {
                    state.setIsDirectOrderQris(false);
                } else {
                    state.setIsCheckoutOpen(false);
                }
                state.setIsReceiptOpen(true);
                router.refresh();
            }, 1500);
        },
        onFailed: (statusStr) => {
            state.setIsQRISModalOpen(false);
            if (state.isDirectOrderQris) {
                state.setIsDirectOrderQris(false);
                state.setIsDirectOrderOpen(true);
            }
            state.showAlert("error", "Payment Failed", `Status: ${statusStr}`);
        }
    });

    const handleQrisTrigger = useCallback((orderId: string, amount: number, context: any) => {
        state.setQrisOrderId(orderId);
        state.setQrisStatus("PENDING");
        state.setIsQRISModalOpen(true);
        startPolling(orderId);
    }, [state, startPolling]);

    // ── 6. Print Trigger Effect ──
    useEffect(() => {
        if (state.receiptData && state.isReceiptOpen && printerSettings.auto_print === "true") {
            const timer = setTimeout(() => {
                if (["RAWBT", "LAN", "ANDROID_NATIVE"].includes(printerSettings.printer_type || "")) {
                    if (state.receiptData) print(state.receiptData, "");
                } else {
                    const content = document.getElementById("printable-area");
                    if (content && state.receiptData) print(state.receiptData, content.innerHTML);
                }
            }, 300);
            return () => clearTimeout(timer);
        }
    }, [state.receiptData, state.isReceiptOpen, printerSettings, print]);

    return (
        <>
            <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] overflow-hidden bg-[#111116] text-white relative">
                
                {/* ── Room Grid ── */}
                <div className="flex-1 w-full overflow-hidden">
                    <RoomGrid
                        rooms={state.rooms}
                        floors={state.floors}
                        activeFloorId={state.activeFloorId}
                        setActiveFloorId={state.setActiveFloorId}
                        selectedRoomId={state.selectedRoomId}
                        setSelectedRoomId={state.setSelectedRoomId}
                        viewMode={state.viewMode}
                        setViewMode={state.setViewMode}
                        pricing={state.pricing}
                        currentTime={state.currentTime}
                        mapObjects={state.mapObjects}
                        onDirectOrder={() => state.setIsDirectOrderOpen(true)}
                    />
                </div>

                {/* ── Desktop Bill Panel ── */}
                <div className="hidden lg:block h-full">
                    <BillPanel
                        activeRoom={activeRoom}
                        activeSession={activeSession}
                        roomBill={roomBill}
                        totals={totals}
                        roomTypes={state.roomTypes}
                        taxRate={taxRate}
                        serviceRate={serviceRate}
                        onCheckIn={() => state.setIsAddRoomOpen(true)}
                        onOrder={() => state.setIsOrderOpen(true)}
                        onExtend={() => state.setIsExtendOpen(true)}
                        onTransferRoom={() => state.setIsTransferModalOpen(true)}
                        onPrintReceipt={() => state.showAlert("warning", "Provisional", "Cetak nota sementara")}
                        onCheckout={() => state.setIsCheckoutOpen(true)}
                        pricing={state.pricing}
                        currentTime={state.currentTime}
                        initialPromos={state.promos}
                        extraActions={
                            <>
                                <button onClick={() => state.setIsPemanduAssignOpen(true)} className="bg-violet-600/10 hover:bg-violet-600 text-violet-400 hover:text-white p-4 rounded-xl transition-all" title="Tambah PL"><Mic2 size={20} /></button>
                                <button onClick={() => state.setIsPrinterSettingsOpen(true)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors" title="Printer Settings"><Printer size={20} /></button>
                            </>
                        }
                    />
                </div>
            </div>

            {/* ── Global Alerts ── */}
            <AlertModal
                isOpen={state.alertState.isOpen}
                onClose={state.closeAlert}
                type={state.alertState.type}
                title={state.alertState.title}
                description={state.alertState.description}
                onConfirm={state.alertState.onConfirm}
            />

            {/* ── Printer Settings ── */}
            <PrinterSettingsModal
                isOpen={state.isPrinterSettingsOpen}
                onClose={() => state.setIsPrinterSettingsOpen(false)}
                currentSettings={printerSettings as Record<string, string>}
                onSave={saveSettings}
                onTestPrint={(settings) => {
                    const testData = { roomName: "TEST", totalDue: 12345, finalTotal: 12345, items: [], orders: [] } as any;
                    print(testData, "<h1 style='text-align:center;'>TEST PRINT</h1>");
                    state.showAlert("success", "Test Print", "Mencoba test print ke printer yang dipilih.");
                }}
            />

            {/* ── Modals ── */}
            <StartSessionModal
                isOpen={state.isAddRoomOpen}
                onClose={() => state.setIsAddRoomOpen(false)}
                activeRoom={activeRoom}
                promos={state.promos}
                roomTypes={state.roomTypes}
                products={initialProducts}
                onSuccess={(msg) => state.showAlert("success", "Check-in", msg)}
                onError={(msg) => state.showAlert("error", "Gagal Memulai Sesi", msg)}
                onShiftError={() => state.showAlert("error", "Shift Tutup", "Buka shift kasir terlebih dahulu.")}
            />

            <ExtendModal
                isOpen={state.isExtendOpen}
                onClose={() => state.setIsExtendOpen(false)}
                activeSession={activeSession}
                roomName={activeRoom?.name}
            />

            <TransferModal
                isOpen={state.isTransferModalOpen}
                onClose={() => state.setIsTransferModalOpen(false)}
                activeSession={activeSession}
                rooms={state.rooms}
                currentRoomId={state.selectedRoomId}
                onSuccess={(msg) => state.showAlert("success", "Transfer", msg)}
                onError={(msg) => state.showAlert("error", "Transfer Gagal", msg)}
            />

            <PiutangModal
                isOpen={state.isPiutangListOpen || state.isSettlePiutangOpen}
                onClose={() => { state.setIsPiutangListOpen(false); state.setIsSettlePiutangOpen(false); }}
                onSuccess={(msg) => state.showAlert("success", "Pelunasan Berhasil", msg)}
                onError={(msg) => state.showAlert("error", "Gagal", msg)}
            />

            <CheckoutModal
                isOpen={state.isCheckoutOpen}
                onClose={() => state.setIsCheckoutOpen(false)}
                activeRoom={activeRoom}
                activeSession={activeSession}
                totals={totals}
                roomBill={roomBill}
                promos={state.promos}
                calculateQrisFee={calculateQrisFee}
                checkoutMaxDiscountable={checkoutMaxDiscountable}
                currentTime={state.currentTime}
                currentUser={currentUser}
                onQrisTrigger={handleQrisTrigger}
                onReceiptReady={(data) => state.setReceiptData(data)}
                onError={(msg) => state.showAlert("error", "Gagal Checkout", msg)}
            />

            <DirectOrderModal
                isOpen={state.isDirectOrderOpen}
                onClose={() => state.setIsDirectOrderOpen(false)}
                products={initialProducts}
                promos={state.promos}
                orderItems={cart.orderItems}
                addToOrder={cart.addToOrder}
                removeFromOrder={cart.removeFromOrder}
                addPackageToOrder={cart.addPackageToOrder}
                clearCart={cart.clearCart}
                orderSearchTerm={state.orderSearchTerm}
                setOrderSearchTerm={state.setOrderSearchTerm}
                activeOrderCategory={state.activeOrderCategory}
                setActiveOrderCategory={state.setActiveOrderCategory}
                taxRate={taxRate}
                serviceRate={serviceRate}
                calculateQrisFee={calculateQrisFee}
                currentUser={currentUser}
                onSuccess={(msg) => state.showAlert("success", "Direct Order", msg)}
                onError={(msg) => state.showAlert("error", "Gagal Order", msg)}
                onQrisTrigger={(orderId, amount, directData) => {
                    state.setIsDirectOrderQris(true);
                    state.setDirectOrderData(directData);
                    handleQrisTrigger(orderId, amount, directData);
                }}
                onReceiptReady={(data) => state.setReceiptData(data)}
            />

            <OrderModal
                isOpen={state.isOrderOpen}
                onClose={() => state.setIsOrderOpen(false)}
                activeRoom={activeRoom}
                activeSession={activeSession}
                products={initialProducts}
                promos={state.promos}
                onSuccess={(msg) => state.showAlert("success", "Room Order", msg)}
                onError={(msg) => state.showAlert("error", "Gagal Order", msg)}
            />

            <PemanduAssignModal
                isOpen={state.isPemanduAssignOpen}
                onClose={() => state.setIsPemanduAssignOpen(false)}
                activeRoom={activeRoom}
                activeSession={activeSession}
                pemandu={state.pemandu}
                categories={state.categories}
                onSuccess={(msg) => state.showAlert("success", "Pemandu Lagu", msg)}
                onError={(msg) => state.showAlert("error", "Gagal PL", msg)}
            />

            <ReceiptModal
                isOpen={state.isReceiptOpen}
                onClose={() => state.setIsReceiptOpen(false)}
                receiptData={state.receiptData}
                printerSettings={printerSettings}
                onPrint={print}
            />

        </>
    );
}
