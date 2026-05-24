"use client";

import { Clock, LogIn, LogOut, DollarSign, Users, CheckCircle, AlertCircle, Plus, Minus, Printer, MessageSquare, Eye, Edit, Trash, X } from "lucide-react";
import { useState, useTransition, useMemo, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import AlertModal, { AlertType } from "@/components/ui/AlertModal";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher"; // Added
import { useLanguage } from "@/lib/i18n/LanguageContext"; // Added
import { startShift, endShift, addCashEntry, getShiftReport, resendShiftReport, deleteTransaction } from "@/app/actions/shift";
import { printToLAN } from "@/app/actions/printer";
import { useRouter } from "next/navigation";
import { generateShiftReportHtml, generateEscPosShiftReport } from './print-report-helper';
import { generateReceiptHtml, generateEscPosReceipt } from './print-receipt-helper';
import PrinterSettingsModal from "@/app/(dashboard)/kasir/components/PrinterSettingsModal";
import { updateSettings } from "@/app/actions/settings";
import DenominationCounter from "@/components/cash/DenominationCounter";

export default function ShiftClient({ activeShift, history, initialSettings, userName }: { activeShift: any, history: any[], initialSettings: Record<string, string>, userName: string }) {
    const { t } = useLanguage(); // Added hook
    const [isStartShiftOpen, setIsStartShiftOpen] = useState(false);
    const [isEndShiftOpen, setIsEndShiftOpen] = useState(false);
    const [isCashInOutOpen, setIsCashInOutOpen] = useState(false);
    const [pinModal, setPinModal] = useState({ isOpen: false, orderId: '', pin: '', reason: '' });
    const [previewModal, setPreviewModal] = useState<{ isOpen: boolean, order: any }>({ isOpen: false, order: null });
    const [isPrinterSettingsOpen, setIsPrinterSettingsOpen] = useState(false);
    const [cashAction, setCashAction] = useState<'in' | 'out'>('in');

    // Detailed Cash Out state
    const [cashAmount, setCashAmount] = useState("");
    const [cashNotes, setCashNotes] = useState("");

    // Start/End Shift state
    const [startCash, setStartCash] = useState("");
    const [endCashActual, setEndCashActual] = useState("");
    const [endNotes, setEndNotes] = useState("");
    const [showCounter, setShowCounter] = useState(false);
    const [calculatedPhysicalTotal, setCalculatedPhysicalTotal] = useState(0);

    // Global Alert State
    const [alertState, setAlertState] = useState<{
        isOpen: boolean;
        type: AlertType;
        title: string;
        description: React.ReactNode;
        onConfirm?: () => void;
    }>({
        isOpen: false,
        type: 'info',
        title: '',
        description: ''
    });

    const showAlert = (type: AlertType, title: string, description: string) => {
        setAlertState({ isOpen: true, type, title, description });
    };

    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Printer Settings State
    const [printerSettings, setPrinterSettings] = useState<Record<string, string>>({});

    // Sync Settings on Mount
    useEffect(() => {
        const saved = localStorage.getItem('printer_settings');
        const local = saved ? JSON.parse(saved) : {};
        // Server-authoritative keys must always win over stale localStorage cache
        const serverAuthKeys = ['storeName', 'storeAddress', 'storePhone', 'taxRate', 'serviceRate'];
        const serverOverrides: Record<string, string> = {};
        for (const key of serverAuthKeys) {
            if (initialSettings[key] !== undefined) {
                serverOverrides[key] = initialSettings[key];
            }
        }
        // Merge: server defaults -> local device overrides -> server authoritative overrides
        const merged = { ...initialSettings, ...local, ...serverOverrides };
        setPrinterSettings(merged);

        // If local is empty but we have server settings, sync to local
        if (!saved && Object.keys(initialSettings).length > 0) {
            localStorage.setItem('printer_settings', JSON.stringify(initialSettings));
        }
    }, [initialSettings]);

    const handleSavePrinterSettings = async (newSettings: Record<string, string>) => {
        const updated = { ...printerSettings, ...newSettings };
        setPrinterSettings(updated);
        
        // Sync to local storage for per-device persistence
        // Only persist device-specific keys, not server-authoritative ones
        const serverAuthKeys = ['storeName', 'storeAddress', 'storePhone', 'taxRate', 'serviceRate'];
        const deviceOnlySettings = Object.fromEntries(
            Object.entries(updated).filter(([key]) => !serverAuthKeys.includes(key))
        );
        localStorage.setItem('printer_settings', JSON.stringify(deviceOnlySettings));

        startTransition(async () => {
            try {
                await updateSettings(newSettings);
                showAlert('success', 'Settings Saved', 'Printer configuration updated.');
            } catch (err: any) {
                showAlert('error', 'Failed to Sync', err.message);
            }
        });
    };

    const openCashModal = (action: 'in' | 'out') => {
        setCashAction(action);
        setCashAmount("");
        setCashNotes("");
        setIsCashInOutOpen(true);
    };

    const handleStartShift = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            try {
                await startShift(userName, Number(startCash));
                setIsStartShiftOpen(false);
                router.refresh();
            } catch (err: any) {
                showAlert('error', 'Gagal Memulai Shift', err.message);
            }
        });
    };

    // Email State
    const [sendEmail, setSendEmail] = useState(true);
    const [emailRecipient, setEmailRecipient] = useState("");

    const handleEndShift = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeShift) return;
        const shiftIdToClose = activeShift.id;
        startTransition(async () => {
            try {
                // 1. End Shift in DB (Server Action will handle Email & WA)
                await endShift(shiftIdToClose, Number(endCashActual), endNotes);

                setIsEndShiftOpen(false);
                showAlert('success', 'Shift Closed', 'Shift berhasil ditutup.');

                // 2. Auto-print report AFTER shift is closed
                // Use setTimeout to break out of the React transition context,
                // preventing nested startTransition conflicts (especially for LAN print)
                setTimeout(async () => {
                    try {
                        await handlePrintReport(shiftIdToClose);
                    } catch (printErr: any) {
                        console.error('[EndShift] Print failed:', printErr);
                        showAlert('error', 'Print Gagal', 'Shift sudah ditutup, tetapi laporan gagal dicetak. Gunakan tombol Print di riwayat shift.');
                    }
                    // Refresh page after print completes
                    router.refresh();
                }, 300);

            } catch (err: any) {
                showAlert('error', 'Gagal Menutup Shift', err.message);
            }
        });
    };

    const handleCashEntry = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeShift) return;
        startTransition(async () => {
            try {
                await addCashEntry(activeShift.id, Number(cashAmount), cashAction, cashNotes);
                setIsCashInOutOpen(false);
                router.refresh();
            } catch (err: any) {
                showAlert('error', 'Gagal Input Kas', err.message);
            }
        });
    };


    const handlePrintReport = async (shiftId: string) => {
        try {
            const report = await getShiftReport(shiftId);

            // Use settings from state
            const printerType = printerSettings.printer_type || 'BROWSER';

            if (printerType === 'RAWBT') {
                // WebSocket Print for RAWBT
                const base64Data = generateEscPosShiftReport(report, printerSettings);
                let wsAddress = printerSettings.printer_address || 'ws://localhost:40213';

                if (!wsAddress.startsWith('ws://')) {
                    if (wsAddress.match(/^\d+$/)) wsAddress = `ws://localhost:${wsAddress}`;
                    else wsAddress = `ws://${wsAddress}`;
                }

                const ws = new WebSocket(wsAddress);
                ws.onopen = () => {
                    const payload = JSON.stringify({ base64: base64Data, file: "shift_report.bin" });
                    ws.send(payload);
                    setTimeout(() => ws.close(), 5000);
                };
                ws.onerror = () => alert(`Gagal koneksi RawBT WS (${wsAddress}).`);

            } else if (printerType === 'ANDROID_NATIVE') {
                const base64Data = generateEscPosShiftReport(report, printerSettings);
                const macAddress = printerSettings.printer_address;
                if (!macAddress) return alert("Printer Bluetooth Address belum diset!");

                if ((window as any).AndroidPrint) {
                    (window as any).AndroidPrint.printBase64(macAddress, base64Data);
                } else {
                    alert("Interface Android Native tidak ditemukan.");
                }

            } else if (printerType === 'LAN') {
                const base64Str = generateEscPosShiftReport(report, printerSettings);
                const printerIp = printerSettings.printer_address;
                if (!printerIp) return alert("IP Printer belum diset!");

                startTransition(async () => {
                    try {
                        const result = await printToLAN(printerIp, 9100, base64Str);
                        if (result.success) showAlert('success', 'Report Sent', 'Sent to Printer at ' + printerIp);
                        else showAlert('error', 'Report Failed', result.message);
                    } catch (e: any) {
                        showAlert('error', 'Print Error', e.message);
                    }
                });

            } else if (printerType === 'FULLY_KIOSK' && typeof window !== 'undefined' && (window as any)['fully']) {
                const htmlContent = generateShiftReportHtml(report);
                (window as any)['fully'].printHtml(htmlContent);

            } else {
                // Browser/Default Print
                const htmlContent = generateShiftReportHtml(report);
                const win = window.open('', '', 'width=400,height=600');
                if (win) {
                    win.document.write(`
                        <html>
                            <head>
                                <title>Laporan Shift</title>
                                <style>
                                    body { margin: 0; padding: 0; }
                                    @media print {
                                        @page { margin: 0; size: 80mm auto; }
                                        body { width: 80mm; }
                                    }
                                </style>
                            </head>
                            <body>
                                ${htmlContent}
                                <script>
                                    window.onload = function() { window.print(); window.close(); }
                                </script>
                            </body>
                        </html>
                    `);
                    win.document.close();
                }
            }
        } catch (e: any) {
            showAlert('error', 'Gagal Mencetak', e.message);
        }
    };

    const handleReprint = (order: any) => {
        const store = activeShift.storeProfile || { name: 'AA KARAOKE', address: '-', phone: '-' };
        const rates = activeShift.rates || { taxRate: 11, serviceRate: 5 };

        // Use settings from state
        const printerType = printerSettings.printer_type || 'BROWSER';

        // Prepare Data for ESC/POS Helper
        const TAX_RATE = (rates.taxRate ?? 11) / 100;
        const SERVICE_RATE = (rates.serviceRate ?? 5) / 100;

        let subtotal = 0;
        let service = 0;
        let tax = 0;

        if (order.items) {
            order.items.forEach((item: any) => {
                const raw = item.price * item.qty;
                let s = 0; if (item.product?.hasService) s = raw * SERVICE_RATE;
                let t = 0; if (item.product?.hasTax) t = (raw + s) * TAX_RATE;
                subtotal += raw;
                service += s;
                tax += t;
            });
        }

        const roomChargeItem = order.items?.find((i: any) => i.product?.name?.includes("Room Charge"));
        const itemsWithoutRoom = order.items?.filter((i: any) => i !== roomChargeItem) || [];

        const receiptData = {
            roomName: order.session?.room?.name,
            roomType: order.session?.room?.type,
            guestName: order.session?.guestName || order.session?.member?.name,
            roomBill: roomChargeItem ? roomChargeItem.price : 0,
            items: itemsWithoutRoom,
            totalDue: order.total,
            discount: 0,
            qrisFee: 0,
            finalTotal: order.total,
            paymentMethod: order.paymentMethod || 'CASH',
            tax: tax,
            service: service,
            invoiceId: order.sessionId ? order.sessionId.slice(-6).toUpperCase() : order.id.slice(-6).toUpperCase(),
            isCopy: true,
            checkIn: order.session?.startTime,
            checkOut: order.session?.endTime,
            duration: order.session?.startTime && order.session?.endTime ? Math.ceil((new Date(order.session.endTime).getTime() - new Date(order.session.startTime).getTime()) / (1000 * 60 * 60)) : undefined
        };

        if (!printerSettings.cashier_name) printerSettings.cashier_name = activeShift.cashierName;

        if (printerType === 'RAWBT') {
            const base64Data = generateEscPosReceipt(receiptData, printerSettings);
            let wsAddress = printerSettings.printer_address || 'ws://localhost:40213';
            if (!wsAddress.startsWith('ws://')) {
                if (wsAddress.match(/^\d+$/)) wsAddress = `ws://localhost:${wsAddress}`;
                else wsAddress = `ws://${wsAddress}`;
            }

            const ws = new WebSocket(wsAddress);
            ws.onopen = () => {
                ws.send(JSON.stringify({ base64: base64Data, file: "reprint.bin" }));
                setTimeout(() => ws.close(), 5000);
            };
            ws.onerror = () => alert(`Gagal koneksi RawBT WS (${wsAddress}). Cek konfigurasi RawBT.`);

        } else if (printerType === 'ANDROID_NATIVE') {
            const base64Data = generateEscPosReceipt(receiptData, printerSettings);
            const macAddress = printerSettings.printer_address;
            if (!macAddress) return alert("Printer Bluetooth Address belum diset! Masuk ke Settings -> Printer.");

            if ((window as any).AndroidPrint) {
                (window as any).AndroidPrint.printBase64(macAddress, base64Data);
            } else {
                alert("Interface Android Native tidak ditemukan. Gunakan aplikasi Android khusus.");
            }

        } else if (printerType === 'LAN') {
            const base64Str = generateEscPosReceipt(receiptData, printerSettings);
            const printerIp = printerSettings.printer_address;
            if (!printerIp) return alert("IP Printer belum diset!");

            startTransition(async () => {
                try {
                    const result = await printToLAN(printerIp, 9100, base64Str);
                    if (result.success) showAlert('success', 'Print Sent', 'Sent to Printer at ' + printerIp);
                    else showAlert('error', 'Print Failed', result.message);
                } catch (e: any) {
                    showAlert('error', 'Print Error', e.message);
                }
            });

        } else if (printerType === 'FULLY_KIOSK' && typeof window !== 'undefined' && (window as any)['fully']) {
            const html = generateReceiptHtml(order, store, rates, true);
            (window as any)['fully'].printHtml(html);

        } else {
            // Default Browser Print
            const html = generateReceiptHtml(order, store, rates, true);
            const win = window.open('', '', 'width=300,height=600');
            if (win) {
                win.document.write(html);
                win.document.close();
            }
        }
    };


    const handleDeleteTransaction = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            try {
                await deleteTransaction(pinModal.orderId, pinModal.pin, pinModal.reason, userName);
                setPinModal({ isOpen: false, orderId: '', pin: '', reason: '' });
                showAlert('success', 'Transaksi Dibatalkan', 'Transaksi telah dibatalkan dan informasi dikirim ke Owner.');
            } catch (err: any) {
                showAlert('error', 'Gagal', err.message);
            }
        });
    };

    const handleResendWA = async (shiftId: string) => {
        setAlertState({
            isOpen: true,
            type: 'info',
            title: 'Kirim Ulang Laporan',
            description: 'Apakah Anda yakin ingin mengirim ulang laporan shift ini ke WhatsApp & Email Admin?',
            onConfirm: () => {
                startTransition(async () => {
                    try {
                        await resendShiftReport(shiftId);
                        showAlert('success', 'Berhasil', 'Laporan berhasil dikirim ke antrian WhatsApp.');
                    } catch (error: any) {
                        showAlert('error', 'Gagal Mengirim', error.message);
                    }
                });
            }
        });
    };

    // Derived values
    const groupedOrders = useMemo(() => {
        // Initialize with default or empty objects
        const orders = activeShift?.orders || [];
        const sessions = activeShift?.sessions || [];

        const groups: { [key: string]: any } = {};

        // 1. Process Orders
        orders.forEach((order: any) => {
            const key = order.sessionId || order.id;

            if (!groups[key]) {
                groups[key] = {
                    ...order,
                    items: order.status === 'CANCELLED' ? [] : (order.items || []),
                    total: order.status === 'CANCELLED' ? 0 : order.total,
                    hasValid: order.status !== 'CANCELLED',
                    voidedItems: order.status === 'CANCELLED' ? (order.items || []) : [],
                    voidedTotal: order.status === 'CANCELLED' ? order.total : 0,
                    relatedIds: [order.id]
                };
            } else {
                groups[key].relatedIds.push(order.id);
                if (order.status !== 'CANCELLED') {
                    groups[key].hasValid = true;
                    groups[key].total += order.total;
                    groups[key].items = [...groups[key].items, ...(order.items || [])];
                    if (groups[key].status !== 'PAID') groups[key].status = 'PAID'; // If at least one is valid, mark group
                } else {
                    groups[key].voidedItems = [...groups[key].voidedItems, ...(order.items || [])];
                    groups[key].voidedTotal += order.total;
                }
            }
        });

        // 2. Process Implicit Room Charges from Sessions
        sessions.forEach((session: any) => {
            if (session.status !== 'COMPLETED') return; // Only process completed for final calc
            const key = session.id;

            const existingGroup = groups[key];
            const ordersTotal = existingGroup ? existingGroup.total : 0;

            // Gap Calculation: Session Total - Orders Total
            // If gap > 0, it's likely Room Charge + Tax/Service gap
            const gap = session.totalAmount - ordersTotal;

            if (gap > 500) { // Threshold to ignore rounding errors
                if (!existingGroup) {
                    // Create new group for Room-only session
                    groups[key] = {
                        id: session.id,
                        sessionId: session.id, // Ensure ID logic works for display
                        createdAt: session.endTime || new Date(),
                        session: session,
                        items: [{
                            product: {
                                name: `Room Charge (${session.room?.name || 'Room'})`,
                                hasTax: true,
                                hasService: true
                            },
                            price: gap,
                            qty: 1
                        }],
                        total: gap,
                        hasValid: true,
                        status: 'PAID',
                        relatedIds: [],
                        type: 'ROOM_SESSION'
                    };
                } else {
                    // Append implicit item to existing group
                    existingGroup.items.push({
                        product: {
                            name: `Room Charge (${session.room?.name || 'Room'})`,
                            hasTax: true,
                            hasService: true
                        },
                        price: gap,
                        qty: 1
                    });
                    existingGroup.total += gap;
                    // Ensure session data is attached if missing (should be there via orders rel)
                    if (!existingGroup.session) existingGroup.session = session;
                }
            }
        });

        return Object.values(groups).map((g: any) => {
            if (!g.hasValid) {
                return { ...g, total: g.voidedTotal, items: g.voidedItems, status: 'CANCELLED' };
            }
            return g;
        }).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [activeShift]);

    const currentCash = activeShift ? (activeShift.startCash + (activeShift.cashSales || 0) + activeShift.cashIn - activeShift.cashOut) : 0;

    return (
        <div className="p-8 max-w-5xl">
            <header className="mb-8 flex justify-between items-start">
                <div>
                    <h2 className="text-3xl font-bold text-white">{t('shift.management')}</h2>
                    <p className="text-gray-400">{t('shift.subtitle')}</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setIsPrinterSettingsOpen(true)}
                        className="p-3 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-colors border border-white/10"
                        title="Printer Settings"
                    >
                        <Printer size={20} />
                    </button>
                    <LanguageSwitcher />
                </div>
            </header>

            {/* Shift Status Section */}
            {!activeShift ? (
                <div className="bg-[#111116] border border-white/10 rounded-2xl p-10 text-center">
                    <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Clock size={32} className="text-gray-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2">{t('shift.no_active')}</h3>
                    <p className="text-gray-400 mb-6">Silakan buka shift baru untuk memulai transaksi.</p>
                    <button
                        onClick={() => setIsStartShiftOpen(true)}
                        className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold flex items-center gap-2 mx-auto"
                    >
                        <LogIn size={20} /> {t('shift.open_new')}
                    </button>
                </div>
            ) : (
                <>
                    {/* Active Shift Details */}
                    <div className="bg-gradient-to-r from-violet-600/20 to-fuchsia-600/20 border border-violet-500/30 rounded-2xl p-6 mb-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
                                    <CheckCircle className="text-green-400" size={24} />
                                </div>
                                <div>
                                    <div className="text-white font-bold text-lg">{t('shift.active')}</div>
                                    <div className="text-gray-400 text-sm">{activeShift.id}</div>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsEndShiftOpen(true)}
                                className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center gap-2"
                            >
                                <LogOut size={18} /> {t('shift.close_shift')}
                            </button>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-black/20 rounded-xl p-4">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.cashier')}</div>
                                <div className="text-white font-bold">{activeShift.cashierName}</div>
                            </div>
                            <div className="bg-black/20 rounded-xl p-4">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.start_time')}</div>
                                <div className="text-white font-bold font-mono" suppressHydrationWarning>
                                    {new Date(activeShift.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>
                            <div className="bg-black/20 rounded-xl p-4">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.transactions')}</div>
                                <div className="text-white font-bold">{activeShift.transactions} trx</div>
                            </div>
                            <div className="bg-black/20 rounded-xl p-4">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.total_sales')}</div>
                                <div className="text-green-400 font-bold font-mono" suppressHydrationWarning>Rp {activeShift.totalSales.toLocaleString('id-ID')}</div>
                            </div>
                        </div>
                    </div>

                    {/* Cash Drawer Section */}
                    <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 mb-6">
                        <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                            <DollarSign className="text-yellow-500" /> {t('shift.cash_drawer')}
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                            <div className="bg-[#1a1a20] rounded-xl p-4 border border-white/5">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.start_balance')}</div>
                                <div className="text-white font-bold font-mono text-xl" suppressHydrationWarning>Rp {activeShift.startCash.toLocaleString('id-ID')}</div>
                            </div>
                            <div className="bg-[#1a1a20] rounded-xl p-4 border border-white/5">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.current_cash')}</div>
                                <div className="text-green-400 font-bold font-mono text-xl" suppressHydrationWarning>Rp {currentCash.toLocaleString('id-ID')}</div>
                            </div>
                            <div className="bg-[#1a1a20] rounded-xl p-4 border border-white/5">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">{t('shift.expenses')}</div>
                                <div className="text-red-400 font-bold font-mono text-xl" suppressHydrationWarning>Rp {activeShift.cashOut.toLocaleString('id-ID')}</div>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button onClick={() => openCashModal('in')} className="flex-1 py-3 bg-green-600/20 border border-green-500/30 text-green-400 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-600/30">
                                <Plus size={18} /> {t('shift.cash_in')}
                            </button>
                            <button onClick={() => openCashModal('out')} className="flex-1 py-3 bg-red-600/20 border border-red-500/30 text-red-400 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-600/30">
                                <Minus size={18} /> {t('shift.cash_out')}
                            </button>
                        </div>
                    </div>

                    {/* Active Shift Transactions */}
                    <div className="bg-[#111116] border border-white/10 rounded-2xl overflow-hidden shadow-lg mb-6">
                        <div className="p-6 border-b border-white/10">
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <DollarSign className="text-green-400" /> {t('shift.transactions_list')}
                            </h3>
                        </div>
                        {groupedOrders && groupedOrders.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left min-w-[800px]">
                                    <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                                        <tr>
                                            <th className="px-3 py-3 whitespace-nowrap">No. Nota</th>
                                            <th className="px-3 py-3 whitespace-nowrap">{t('shift.customer')}</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-right">Subtotal</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-right">Service</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-right">Tax</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-right">Total</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-center">{t('shift.status')}</th>
                                            <th className="px-3 py-3 whitespace-nowrap text-right">{t('shift.action')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 bg-black/20">
                                        {groupedOrders.map((order: any) => {
                                            const isVoid = order.status === 'CANCELLED';
                                            const TAX_RATE = (activeShift.rates?.taxRate || 11) / 100;
                                            const SERVICE_RATE = (activeShift.rates?.serviceRate || 5) / 100;
                                            let subtotal = 0;
                                            let service = 0;
                                            let tax = 0;

                                            if (order.items) {
                                                order.items.forEach((item: any) => {
                                                    const raw = item.price * item.qty;
                                                    let s = 0;
                                                    if (item.product?.hasService) s = raw * SERVICE_RATE;
                                                    let t = 0;
                                                    if (item.product?.hasTax) t = (raw + s) * TAX_RATE;
                                                    subtotal += raw;
                                                    service += s;
                                                    tax += t;
                                                });
                                            }

                                            return (
                                                <tr key={order.id} className={`hover:bg-white/5 transition-colors ${isVoid ? 'opacity-50' : ''}`}>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-white">#{order.sessionId ? order.sessionId.slice(-6).toUpperCase() : order.id.slice(-6).toUpperCase()}</div>
                                                        <div className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="text-white">{order.session?.guestName || order.session?.member?.name || (order.type === 'DIRECT' ? 'Walk-in' : 'Guest')}</div>
                                                        <div className="text-xs text-gray-500">{order.session?.room?.name}</div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right text-gray-400">Rp {subtotal.toLocaleString('id-ID')}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right text-gray-400">Rp {service.toLocaleString('id-ID')}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right text-gray-400">Rp {tax.toLocaleString('id-ID')}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right text-green-400 font-mono font-bold">
                                                        {isVoid ? <span className="line-through text-red-500">Rp {order.total.toLocaleString('id-ID')}</span> : `Rp ${order.total.toLocaleString('id-ID')}`}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-center">
                                                        {isVoid ? <span className="text-red-500 font-bold text-xs bg-red-500/10 px-2 py-1 rounded">VOID</span> : <span className="text-green-500 font-bold text-xs bg-green-500/10 px-2 py-1 rounded">PAID</span>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button title="Preview" onClick={() => setPreviewModal({ isOpen: true, order })} className="p-2 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition-colors"><Eye size={16} /></button>
                                                            <button title="Reprint" onClick={() => handleReprint(order)} className="p-2 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition-colors"><Printer size={16} /></button>
                                                            <button title="Edit" disabled={isVoid} onClick={() => showAlert('info', 'Edit', 'Fitur Edit akan segera hadir. Gunakan Void dan input ulang untuk koreksi.')} className="p-2 hover:bg-blue-500/20 text-gray-400 hover:text-blue-500 rounded-lg transition-colors disabled:opacity-30"><Edit size={16} /></button>
                                                            <button title="Delete" disabled={isVoid} onClick={() => setPinModal({ isOpen: true, orderId: order.id, pin: '', reason: '' })} className="p-2 hover:bg-red-500/20 text-gray-400 hover:text-red-500 rounded-lg transition-colors disabled:opacity-30">
                                                                <Trash size={16} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-8 text-center text-gray-500">Belum ada transaksi di shift ini.</div>
                        )}
                    </div>
                </>
            )}

            {/* Shift History */}
            <div className="bg-[#111116] border border-white/10 rounded-2xl overflow-hidden shadow-lg">
                <div className="p-6 border-b border-white/10">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Clock className="text-blue-400" /> Riwayat Shift Terakhir
                    </h3>
                </div>
                {history.length > 0 ? (
                    <table className="w-full text-left">
                        <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-4">Waktu</th>
                                <th className="px-6 py-4">Kasir</th>
                                <th className="px-6 py-4">Sales</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 bg-black/20">
                            {history.map((s) => (
                                <tr key={s.id} className="hover:bg-white/5 transition-colors">
                                    <td className="px-6 py-4 text-gray-400">
                                        <div className="text-white font-bold" suppressHydrationWarning>{new Date(s.startTime).toLocaleDateString('id-ID')}</div>
                                        <div className="text-xs" suppressHydrationWarning>{new Date(s.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} - {s.endTime ? new Date(s.endTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '...'}</div>
                                    </td>
                                    <td className="px-6 py-4 text-white font-bold">{s.cashierName}</td>
                                    <td className="px-6 py-4 text-green-400 font-mono font-bold" suppressHydrationWarning>Rp {s.totalSales.toLocaleString('id-ID')}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-1 rounded-full text-xs font-bold bg-gray-500/20 text-gray-400">Fixed</span>
                                            {s.endCash !== s.expectedCash && (
                                                <span className="text-xs text-yellow-500" title={`Diff: ${s.endCash - s.expectedCash}`}>⚠ Diff</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button
                                            onClick={() => handleResendWA(s.id)}
                                            disabled={isPending}
                                            className="p-2 mr-2 bg-white/5 hover:bg-green-500/20 text-green-400 rounded-lg transition-colors"
                                            title="Kirim ke WA"
                                        >
                                            <MessageSquare size={16} />
                                        </button>
                                        <button
                                            onClick={() => handlePrintReport(s.id)}
                                            className="p-2 bg-white/5 hover:bg-white/10 text-violet-400 rounded-lg transition-colors"
                                            title="Print Report"
                                        >
                                            <Printer size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="p-8 text-center text-gray-500">Belum ada riwayat shift.</div>
                )}
            </div>

            {/* Start Shift Modal */}
            <Modal isOpen={isStartShiftOpen} onClose={() => setIsStartShiftOpen(false)} title="Buka Shift Baru">
                <form onSubmit={handleStartShift} className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Modal Awal (Kas)</label>
                        <input
                            type="number"
                            required
                            value={startCash}
                            onChange={e => setStartCash(e.target.value)}
                            placeholder="Rp 0"
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white text-xl font-mono focus:outline-none focus:border-violet-500"
                            autoFocus
                        />
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsStartShiftOpen(false)} className="flex-1 py-3 bg-white/5 text-white rounded-xl font-bold">Batal</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700">
                            {isPending ? "Starting..." : "Mulai Shift"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* End Shift Modal */}
            <Modal isOpen={isEndShiftOpen} onClose={() => setIsEndShiftOpen(false)} title="Tutup Shift">
                <form onSubmit={handleEndShift} className="space-y-4">
                    <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 text-yellow-500 text-sm">
                        <AlertCircle className="inline mr-2" size={16} />
                        Pastikan semua transaksi sudah selesai sebelum menutup shift.
                    </div>

                    <div className="bg-white/5 rounded-xl p-4 space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={sendEmail}
                                onChange={e => setSendEmail(e.target.checked)}
                                className="w-5 h-5 rounded bg-black/40 border-white/20 text-violet-600 focus:ring-violet-500"
                            />
                            <span className="text-sm font-bold text-white">Kirim Laporan via Email</span>
                        </label>

                        {sendEmail && (
                            <div className="space-y-1 pl-8">
                                <label className="text-xs font-bold text-gray-400">Email Penerima (Optional)</label>
                                <input
                                    type="email"
                                    value={emailRecipient}
                                    onChange={e => setEmailRecipient(e.target.value)}
                                    placeholder="Default: Admin Email"
                                    className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:outline-none focus:border-violet-500"
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-4">
                        <button
                            type="button"
                            onClick={() => setShowCounter(!showCounter)}
                            className={`w-full py-2 px-4 rounded-xl border transition-all flex items-center justify-center gap-2 font-bold text-sm ${showCounter ? 'bg-violet-600/20 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'}`}
                        >
                            <DollarSign size={16} />
                            {showCounter ? 'Sembunyikan Penghitung Pecahan' : 'Buka Penghitung Pecahan (Fisik)'}
                        </button>

                        {showCounter && (
                            <div className="animate-in fade-in slide-in-from-top-4 duration-300">
                                <DenominationCounter 
                                    onTotalChange={(total) => setCalculatedPhysicalTotal(total)} 
                                />
                                <button
                                    type="button"
                                    onClick={() => setEndCashActual(calculatedPhysicalTotal.toString())}
                                    className="w-full mt-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs uppercase tracking-widest transition-all shadow-lg shadow-green-600/20"
                                >
                                    Gunakan Total Terhitung (Rp {calculatedPhysicalTotal.toLocaleString('id-ID')})
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white/5 rounded-xl p-4">
                            <div className="text-gray-400 text-xs mb-1">Kas Sistem (Expected)</div>
                            <div className="text-white font-bold font-mono">Rp {currentCash.toLocaleString('id-ID')}</div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Kas Fisik (Aktual)</label>
                            <input
                                type="number"
                                required
                                value={endCashActual}
                                onChange={e => setEndCashActual(e.target.value)}
                                placeholder="0"
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white font-mono focus:outline-none focus:border-violet-500"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Catatan Handover</label>
                        <textarea
                            value={endNotes}
                            onChange={e => setEndNotes(e.target.value)}
                            placeholder="Catatan untuk shift berikutnya..."
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white h-20 resize-none focus:outline-none focus:border-violet-500"
                        />
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsEndShiftOpen(false)} className="flex-1 py-3 bg-white/5 text-white rounded-xl font-bold">Batal</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700">
                            {isPending ? "Closing..." : "Tutup Shift"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Cash In/Out Modal */}
            <Modal isOpen={isCashInOutOpen} onClose={() => setIsCashInOutOpen(false)} title={cashAction === 'in' ? 'Cash In' : 'Cash Out'}>
                <form className="space-y-4" onSubmit={handleCashEntry}>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Jumlah (Rp)</label>
                        <input
                            type="number"
                            required
                            value={cashAmount}
                            onChange={e => setCashAmount(e.target.value)}
                            placeholder="0"
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white text-xl font-mono focus:outline-none focus:border-violet-500"
                            autoFocus
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Keterangan</label>
                        <input
                            type="text"
                            required
                            value={cashNotes}
                            onChange={e => setCashNotes(e.target.value)}
                            placeholder={cashAction === 'in' ? "e.g. Tambah modal" : "e.g. Bayar supplier"}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsCashInOutOpen(false)} className="flex-1 py-3 bg-white/5 text-white rounded-xl font-bold">Batal</button>
                        <button type="submit" disabled={isPending} className={`flex-1 py-3 ${cashAction === 'in' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'} text-white rounded-xl font-bold`}>
                            Konfirmasi
                        </button>
                    </div>
                </form>
            </Modal>

            {/* PIN Verification Modal */}
            <Modal isOpen={pinModal.isOpen} onClose={() => setPinModal({ ...pinModal, isOpen: false })} title="Admin Authorization">
                <form onSubmit={handleDeleteTransaction} className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-500 flex items-center gap-2">
                        <AlertCircle size={16} />
                        You are about to VOID this transaction.
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Enter Admin PIN</label>
                        <input
                            type="password"
                            required
                            value={pinModal.pin}
                            onChange={(e) => setPinModal({ ...pinModal, pin: e.target.value })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-red-500 tracking-widest text-center text-xl"
                            placeholder="••••••"
                            autoFocus
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Reason for Void</label>
                        <textarea
                            required
                            value={pinModal.reason}
                            onChange={(e) => setPinModal({ ...pinModal, reason: e.target.value })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-red-500 h-24 resize-none"
                            placeholder="e.g. Salah input, Customer cancel"
                        />
                    </div>
                    <div className="flex gap-3 pt-4">
                        <button type="button" onClick={() => setPinModal({ ...pinModal, isOpen: false })} className="flex-1 py-3 bg-white/5 text-gray-400 rounded-xl font-bold">Cancel</button>
                        <button type="submit" className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold">Void Transaction</button>
                    </div>
                </form>
            </Modal>

            {/* Preview Receipt Modal */}
            <Modal isOpen={previewModal.isOpen} onClose={() => setPreviewModal({ isOpen: false, order: null })} title="Preview Nota">
                {previewModal.order && (
                    <div className="bg-white text-black p-6 font-mono text-sm shadow-lg rounded-sm max-w-sm mx-auto border border-gray-200">
                        <div className="text-center font-bold mb-1 text-lg">{activeShift.storeProfile?.name || "AA KARAOKE"}</div>
                        <div className="text-center text-xs mb-1">{activeShift.storeProfile?.address}</div>
                        <div className="text-center text-xs mb-4">{activeShift.storeProfile?.phone}</div>

                        <div className="border-b border-dashed border-black/30 pb-2 mb-2">
                            <div className="flex justify-between">
                                <span>Date:</span>
                                <span>{new Date(previewModal.order.createdAt).toLocaleDateString('id-ID')}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Ref:</span>
                                <span className="font-bold">#{previewModal.order.sessionId ? previewModal.order.sessionId.slice(-6).toUpperCase() : previewModal.order.id.slice(-6).toUpperCase()}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Cust:</span>
                                <span>{previewModal.order.session?.guestName || previewModal.order.session?.member?.name || 'Guest'}</span>
                            </div>
                        </div>

                        <div className="space-y-1 mb-4 border-b border-dashed border-black/30 pb-2">
                            {previewModal.order.items.map((item: any, idx: number) => {
                                const raw = item.price * item.qty;
                                return (
                                    <div key={idx} className="flex justify-between">
                                        <span>{item.product?.name} x{item.qty}</span>
                                        <span>{raw.toLocaleString('id-ID')}</span>
                                    </div>
                                );
                            })}
                        </div>

                        {(() => {
                            const TAX_RATE = (activeShift.rates?.taxRate ?? 11) / 100;
                            const SERVICE_RATE = (activeShift.rates?.serviceRate ?? 5) / 100;
                            let subtotal = 0;
                            let service = 0;
                            let tax = 0;
                            previewModal.order.items.forEach((item: any) => {
                                const raw = item.price * item.qty;
                                let s = 0;
                                if (item.product?.hasService) s = raw * SERVICE_RATE;
                                let t = 0;
                                if (item.product?.hasTax) t = (raw + s) * TAX_RATE;
                                subtotal += raw;
                                service += s;
                                tax += t;
                            });

                            const calculatedTotal = subtotal + service + tax;
                            const gap = previewModal.order.total - calculatedTotal;

                            return (
                                <div className="space-y-1 relative">
                                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-7xl font-black text-gray-500 -rotate-45 pointer-events-none border-[12px] border-gray-500/20 p-4 opacity-10 tracking-widest uppercase">
                                        COPY
                                    </div>
                                    <div className="flex justify-between"><span>Subtotal</span><span>{subtotal.toLocaleString('id-ID')}</span></div>
                                    {Math.round(service) > 0 && <div className="flex justify-between"><span>Service</span><span>{service.toLocaleString('id-ID')}</span></div>}
                                    {Math.round(tax) > 0 && <div className="flex justify-between"><span>Tax</span><span>{tax.toLocaleString('id-ID')}</span></div>}
                                    {Math.round(gap) > 100 && <div className="flex justify-between"><span>Room/Other</span><span>{gap.toLocaleString('id-ID')}</span></div>}
                                    <div className="flex justify-between font-bold border-t border-dashed border-black/30 pt-1 mt-1 text-base relative z-10">
                                        <span>TOTAL</span>
                                        <span>{previewModal.order.total.toLocaleString('id-ID')}</span>
                                    </div>
                                </div>
                            );
                        })()}

                        <div className="mt-6 text-center text-xs">Thank you for visiting!</div>

                        <div className="mt-6 pt-4 border-t border-gray-200 flex gap-2 print:hidden">
                            <button onClick={() => handleReprint(previewModal.order)} className="flex-1 py-2 bg-black text-white rounded flex items-center justify-center gap-2 hover:bg-gray-800 transition-colors">
                                <Printer size={14} /> Print
                            </button>
                            <button onClick={() => setPreviewModal({ isOpen: false, order: null })} className="flex-1 py-2 bg-gray-100 text-black rounded hover:bg-gray-200 transition-colors">Close</button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Printer Settings Modal */}
            <PrinterSettingsModal
                isOpen={isPrinterSettingsOpen}
                onClose={() => setIsPrinterSettingsOpen(false)}
                currentSettings={printerSettings}
                onSave={handleSavePrinterSettings}
                onTestPrint={(settings) => {
                    showAlert('info', 'Test Print', 'Fitur test print akan menggunakan setingan: ' + settings.printer_type);
                }}
            />

            {/* Global Alert Modal */}
            <AlertModal
                isOpen={alertState.isOpen}
                onClose={() => setAlertState(prev => ({ ...prev, isOpen: false }))}
                type={alertState.type}
                title={alertState.title}
                description={alertState.description}
                onConfirm={alertState.onConfirm}
                confirmText={alertState.onConfirm ? "OK" : "Close"}
            />

        </div >
    );
}
