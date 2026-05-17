"use client";

import React from "react";
import { Printer } from "lucide-react";
import { Modal } from "@/app/(dashboard)/kasir/components/Modal";
import type { ReceiptData } from "@/types/receipt";
import type { PrintSettings } from "@/app/(dashboard)/kasir/utils/printHandler";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    receiptData: ReceiptData | null;
    printerSettings: PrintSettings;
    onPrint: (receipt: ReceiptData, htmlContent: string) => Promise<{ success: boolean; message?: string }>;
};

export function ReceiptModal({ isOpen, onClose, receiptData, printerSettings, onPrint }: Props) {
    if (!receiptData) return null;

    const handlePrintClick = () => {
        const content = document.getElementById("printable-area");
        if (content) {
            onPrint(receiptData, content.innerHTML);
        }
    };

    const estTax = receiptData.tax ?? 0;
    const estService = receiptData.service ?? 0;
    const TAX_RATE = printerSettings.taxRate !== undefined && printerSettings.taxRate !== "" ? parseFloat(printerSettings.taxRate) / 100 : 0.11;
    const SERVICE_RATE = printerSettings.serviceRate !== undefined && printerSettings.serviceRate !== "" ? parseFloat(printerSettings.serviceRate) / 100 : 0.05;
    const subTotal = (receiptData.totalDue || 0) - estTax - estService;

    // Separate package orders from other orders
    const pkgOrders = (receiptData.orders || []).filter((o) => o.type?.startsWith("PACKAGE: ") && o.status !== "CANCELLED");
    const pkgOrderIds = new Set(pkgOrders.map((o) => o.id));
    const otherOrders = (receiptData.orders || []).filter((o) => !pkgOrderIds.has(o.id) && o.status !== "CANCELLED");

    // Aggregate F&B items
    const itemsMap = new Map();
    otherOrders.forEach((o) => {
        o.items?.forEach((i: any) => {
            const key = i.productId;
            if (itemsMap.has(key)) {
                itemsMap.get(key).qty += i.qty;
            } else {
                itemsMap.set(key, { ...i });
            }
        });
    });
    // Direct items (for Direct Order flow)
    if (receiptData.roomType === "NON-ROOM" && receiptData.items) {
        receiptData.items.forEach((i: any) => {
             const key = i.product?.id || i.productId || i.name;
             if (itemsMap.has(key)) {
                 itemsMap.get(key).qty += i.qty;
             } else {
                 itemsMap.set(key, { ...i });
             }
        });
    }

    const aggregatedItems = Array.from(itemsMap.values());

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Print Receipt">
            <div className="bg-white text-black p-8 rounded-xl font-mono text-sm max-w-md mx-auto" id="printable-area">
                <div className="text-center mb-6">
                    <h2 className="text-2xl font-bold mb-2">{printerSettings.storeName || "AA KARAOKE"}</h2>
                    {printerSettings.storeAddress && <p>{printerSettings.storeAddress}</p>}
                    {printerSettings.storePhone && <p>Tel: {printerSettings.storePhone}</p>}
                </div>

                {receiptData.isProvisional && (
                    <div className="text-center border-y border-black/20 py-1 my-2 font-bold text-xs tracking-widest print:bg-transparent">
                        *** TAGIHAN SEMENTARA ***
                    </div>
                )}

                <div className="border-b border-black/20 pb-4 mb-4">
                    <div className="flex justify-between font-bold mb-2">
                        <span>No. Nota:</span>
                        <span>#{receiptData.invoiceId || "---"}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Date:</span>
                        <span>{new Date().toLocaleDateString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Time:</span>
                        <span>{new Date().toLocaleTimeString("id-ID")}</span>
                    </div>
                    {receiptData.roomType !== "NON-ROOM" && (
                        <>
                            <div className="flex justify-between font-bold mt-2">
                                <span>Room:</span>
                                <span>{receiptData.roomName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Guest:</span>
                                <span>{receiptData.guestName}</span>
                            </div>
                        </>
                    )}
                </div>

                <div className="space-y-3 mb-6 border-b border-black/20 pb-4">
                    {/* ROOM CHARGE */}
                    {receiptData.roomType !== "NON-ROOM" && (
                        <>
                            <div className="flex justify-between font-bold">
                                <span>Room Charge</span>
                                <span>{receiptData.roomBill?.toLocaleString("id-ID")}</span>
                            </div>
                            <div className="text-[10px] text-gray-500 mb-2">
                                Room {receiptData.roomName} • {receiptData.roomType} • {receiptData.duration} Jam
                            </div>
                        </>
                    )}

                    {/* PACKAGES */}
                    {pkgOrders.map((order, pkgIdx) => {
                        const pkgName = order.type.replace("PACKAGE: ", "");
                        return (
                            <div key={`pkg-${pkgIdx}`} className="border-t border-dashed border-black/20 pt-2">
                                <div className="flex justify-between font-bold">
                                    <span>Package: {pkgName}</span>
                                    <span>{(order.total || 0).toLocaleString("id-ID")}</span>
                                </div>
                                {order.items?.map((item: any, itemIdx: number) => (
                                    <div key={`pkg-item-${itemIdx}`} className="text-[10px] pl-2 text-gray-600">
                                        - {item.product?.name || item.name} (x{item.qty})
                                    </div>
                                ))}
                            </div>
                        );
                    })}

                    {/* F&B ORDERS */}
                    {aggregatedItems.length > 0 && (
                        <div className="border-t border-dashed border-black/20 pt-2">
                            <div className="text-[10px] font-bold text-center mb-2">--- F&B / ORDERS ---</div>
                            {aggregatedItems.map((item, idx) => (
                                <div key={`order-${idx}`} className="flex justify-between text-xs">
                                    <span>{item.qty}x {item.product?.name || item.name}</span>
                                    <span>{(item.qty * (item.price || 0)).toLocaleString("id-ID")}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* PEMANDU LAGU */}
                    {receiptData.plItems && receiptData.plItems.length > 0 && (
                        <div className="border-t border-dashed border-black/20 pt-2">
                            <div className="text-[10px] font-bold text-center mb-2">--- Pemandu Lagu ---</div>
                            {receiptData.plItems.map((item, idx) => (
                                <div key={`pl-${idx}`} className="flex justify-between text-xs">
                                    <span>{item.name}</span>
                                    <span>{item.total.toLocaleString("id-ID")}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* TAX & SERVICE */}
                <div className="flex justify-between border-b border-dashed border-black/30 pb-2 mb-2">
                    <span>Subtotal</span>
                    <span>Rp {subTotal.toLocaleString("id-ID")}</span>
                </div>
                {Math.round(estService) > 0 && (
                    <div className="flex justify-between text-sm mb-1 text-gray-600">
                        <span>Service Charge ({(SERVICE_RATE * 100).toLocaleString("id-ID")}%)</span>
                        <span>Rp {estService.toLocaleString("id-ID")}</span>
                    </div>
                )}
                {Math.round(estTax) > 0 && (
                    <div className="flex justify-between text-sm mb-2 text-gray-600 border-b border-black/20 pb-2">
                        <span>PB1 / Tax ({(TAX_RATE * 100).toLocaleString("id-ID")}%)</span>
                        <span>Rp {estTax.toLocaleString("id-ID")}</span>
                    </div>
                )}

                {/* DISCOUNTS & QRIS FEE */}
                {(receiptData.discount || 0) > 0 && (
                    <div className="flex justify-between text-sm mb-2 text-red-600 font-bold">
                        <span>Discount</span>
                        <span>- Rp {receiptData.discount?.toLocaleString("id-ID")}</span>
                    </div>
                )}
                {(receiptData.qrisFee || 0) > 0 && (
                    <div className="flex justify-between text-sm mb-2 font-bold border-b border-black/20 pb-2">
                        <span>QRIS Processing Fee</span>
                        <span>Rp {receiptData.qrisFee?.toLocaleString("id-ID")}</span>
                    </div>
                )}

                {/* TOTAL */}
                <div className="flex justify-between font-bold text-lg mb-4">
                    <span>TOTAL</span>
                    <span>Rp {receiptData.finalTotal?.toLocaleString("id-ID")}</span>
                </div>

                {/* PAYMENTS */}
                {receiptData.payments && receiptData.payments.length > 0 ? (
                    <div className="space-y-1 mb-4 border-t border-black/20 pt-2 text-sm">
                        {receiptData.payments.map((p, idx) => (
                            <div key={`pay-${idx}`} className="flex justify-between">
                                <span>{p.method} {p.reference ? `(${p.reference})` : ""}</span>
                                <span>Rp {p.amount.toLocaleString("id-ID")}</span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex justify-between text-sm mb-1">
                        <span>{receiptData.paymentMethod}</span>
                        <span>Rp {receiptData.amountTendered?.toLocaleString("id-ID")}</span>
                    </div>
                )}

                {(receiptData.change || 0) > 0 && (
                    <div className="flex justify-between text-sm mb-4">
                        <span>Change</span>
                        <span>Rp {receiptData.change?.toLocaleString("id-ID")}</span>
                    </div>
                )}

                <div className="text-center text-xs text-gray-500 mt-8">
                    <p>Served by: {receiptData.cashierName}</p>
                    <p className="mt-2 font-bold uppercase">{printerSettings.storeName || "AA KARAOKE"}</p>
                    <p>Terima Kasih Atas Kunjungan Anda</p>
                </div>
            </div>

            <div className="mt-6 flex justify-end">
                <button
                    onClick={handlePrintClick}
                    className="flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all"
                >
                    <Printer size={18} />
                    Cetak Ulang
                </button>
            </div>
        </Modal>
    );
}
