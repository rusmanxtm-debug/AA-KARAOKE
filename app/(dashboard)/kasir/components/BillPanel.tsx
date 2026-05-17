import { User, Coffee, Clock, Printer, Monitor, X, AlertTriangle, ArrowRightLeft, Star, Package } from "lucide-react";
import { useTransition } from "react";
import { updateRoomStatus } from "@/app/actions/cashier";

interface BillPanelProps {
    activeRoom: any | null;
    activeSession: any | null;
    roomBill: number;
    totals: {
        roomBill: number;
        orderBill: number;
        plBill: number;
        packagePrice: number;
        subtotal: number;
        tax: number;
        service: number;
        total: number;
        discount: number;
        grandTotal: number;
    };
    roomTypes: any[];
    taxRate: number;
    serviceRate: number;
    onCheckIn: () => void;
    onOrder: () => void;
    onApplyPackage?: () => void;
    onExtend: () => void;
    onTransferRoom?: () => void;
    onPrintReceipt: () => void;
    onCheckout: () => void;
    pricing: any[];
    onClose?: () => void; // Added for mobile
    extraActions?: React.ReactNode;
    currentTime: number;
    initialPromos: any[];
}

export default function BillPanel({
    activeRoom,
    activeSession,
    roomBill,
    totals,
    roomTypes,
    taxRate,
    serviceRate,
    onCheckIn,
    onOrder,
    onApplyPackage,
    onExtend,
    onTransferRoom,
    onPrintReceipt,
    onCheckout,
    pricing,
    onClose,
    extraActions,
    currentTime,
    initialPromos
}: BillPanelProps) {
    const [isPending, startTransition] = useTransition();

    // Helper: Get Current Hourly Rate (Duplicated logic for standalone component, or passed as prop)
    const getCurrentHourlyRate = (roomType: string, defaultPrice: number) => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeString = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;

        // Find applicable pricing
        const applicablePricing = pricing.find((p: any) => {
            if (p.roomType !== roomType) return false;
            if (p.startTime === p.endTime) return true;
            if (p.startTime < p.endTime) {
                return currentTimeString >= p.startTime && currentTimeString <= p.endTime;
            } else {
                return currentTimeString >= p.startTime || currentTimeString <= p.endTime;
            }
        });

        return applicablePricing ? applicablePricing.price : defaultPrice;
    };

    return (
        <div className="w-full lg:w-96 bg-[#111116] border-l border-white/10 p-6 flex flex-col h-full shadow-2xl z-10 relative">
            {/* Mobile Close Button */}
            {onClose && (
                <button
                    onClick={onClose}
                    className="lg:hidden absolute top-4 right-4 p-2 bg-white/10 rounded-full text-white hover:bg-white/20 z-50"
                >
                    <User size={20} className="rotate-45" /> {/* Using generic icon as X proxy if needed, or better import X */}
                </button>
            )}

            {activeRoom ? (
                <>
                    <div className="mb-6 flex justify-between items-start">
                        <div>
                            <h3 className="text-xl font-bold text-white mb-1">{activeRoom.name}</h3>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${activeRoom.status === 'OCCUPIED' ? 'bg-red-500/10 text-red-500' : 'bg-green-500/10 text-green-500'}`}>
                                {activeRoom.status}
                            </span>
                        </div>
                        {activeRoom.status === 'AVAILABLE' && (
                            <button onClick={onCheckIn} className="px-4 py-2 bg-white text-black rounded-lg font-bold text-sm hover:bg-gray-200">
                                Check In
                            </button>
                        )}
                        {activeRoom.status === 'CLEANING' && (
                            <button onClick={() => startTransition(() => updateRoomStatus(activeRoom.id, "AVAILABLE"))} className="px-4 py-2 bg-green-600 text-white rounded-lg font-bold text-sm hover:bg-green-700">
                                Mark Ready
                            </button>
                        )}
                    </div>

                    {activeSession ? (
                        <>
                            <div className="bg-[#1a1a20] rounded-xl p-6 mb-6 text-center border border-white/5">
                                <div className="flex items-center justify-center gap-2 text-gray-400 text-sm mb-2">
                                    <User size={14} /> {activeSession.guestName}
                                </div>
                                <div className="text-4xl font-mono font-bold text-white mb-4">
                                    {new Date(activeSession.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                                <p className="text-xs text-gray-500">Started at</p>
                                {activeSession.promoName && (
                                    <div className="mt-2 text-xs text-violet-400 font-bold border border-violet-500/30 bg-violet-500/10 rounded px-2 py-1 inline-block">
                                        Promo: {activeSession.promoName}
                                    </div>
                                )}
                            </div>

                            {/* Countdown / Overtime Info */}
                            {activeSession.startTime && (() => {
                                const startMs = new Date(activeSession.startTime).getTime();
                                const durationMs = (activeSession.duration || 1) * 60 * 60 * 1000;
                                const endMs = startMs + durationMs;
                                const timeLeftMs = endMs - currentTime;
                                const absMs = Math.abs(timeLeftMs);
                                const totalMin = Math.floor(absMs / (1000 * 60));
                                const h = Math.floor(totalMin / 60);
                                const m = totalMin % 60;
                                const timeStr = h > 0 ? `${h}j ${m}m` : `${m}m`;
                                const isOvertime = timeLeftMs <= 0;
                                const isWarning = !isOvertime && timeLeftMs <= 10 * 60 * 1000;

                                return (
                                    <div className={`mt-3 px-3 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 ${
                                        isOvertime
                                            ? 'bg-red-500/15 text-red-400 border border-red-500/30 animate-pulse'
                                            : isWarning
                                                ? 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 animate-pulse'
                                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    }`}>
                                        {isOvertime ? (
                                            <><AlertTriangle size={14} /> OVERTIME +{timeStr}</>
                                        ) : isWarning ? (
                                            <><Clock size={14} /> Sisa {timeStr} — Segera Checkout!</>
                                        ) : (
                                            <><Clock size={14} /> Sisa waktu: {timeStr}</>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* PL info box removed as per user request */}

                            <div className="flex-1 overflow-auto pr-2">
                                <h4 className="font-bold text-gray-400 mb-4 text-sm uppercase tracking-wider sticky top-0 bg-[#111116] py-2">Current Bill</h4>
                                <div className="space-y-4">
                                    {/* 1. ROOM CHARGE ITEM */}
                                    <div className="flex items-center gap-3 text-sm p-3 bg-white/5 rounded-lg border-l-2 border-violet-500">
                                        <div className="w-10 h-10 rounded-lg bg-violet-500/20 border border-violet-500/20 flex items-center justify-center text-violet-400">
                                            <Clock size={18} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-white font-bold truncate uppercase text-xs">
                                                {activeSession.promoName ? "Room Charge + Overtime" : "Room Charge"}
                                            </div>
                                            <div className="text-[10px] text-gray-500 font-bold uppercase">
                                                {activeRoom.type} • {activeSession.duration} Jam Total
                                            </div>
                                        </div>
                                        <div className="text-white font-mono font-bold">
                                            Rp {roomBill.toLocaleString('id-ID')}
                                        </div>
                                    </div>

                                    {/* 2. PACKAGES & THEIR ITEMS */}
                                    {activeSession.orders
                                        .filter((o: any) => o.status !== 'CANCELLED' && o.type?.startsWith('PACKAGE: '))
                                        .map((order: any, pkgIdx: number) => {
                                            const pkgName = order.type.replace('PACKAGE: ', '');
                                            return (
                                                <div key={`pkg-${pkgIdx}`} className="space-y-1">
                                                    <div className="flex items-center gap-3 text-sm p-3 bg-violet-600/10 rounded-lg border-l-2 border-amber-500">
                                                        <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/20 flex items-center justify-center text-amber-500">
                                                            <Package size={18} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-amber-400 font-bold truncate uppercase text-xs">{pkgName}</div>
                                                            <div className="text-[10px] text-gray-500 font-bold uppercase">PROMO / PAKET</div>
                                                        </div>
                                                        <div className="text-white font-mono text-xs font-bold">
                                                            {order.total > 0 ? `Rp ${order.total.toLocaleString('id-ID')}` : <span className="text-green-400 font-bold">BONUS</span>}
                                                        </div>
                                                    </div>
                                                    {/* Sub-items of this package rendered like regular products */}
                                                    {order.items?.map((item: any, itemIdx: number) => (
                                                        <div key={`pkg-item-${pkgIdx}-${itemIdx}`} className="flex items-center gap-3 text-sm p-3 bg-white/5 rounded-lg border-l-2 border-amber-500/50 ml-6">
                                                            <div className="w-8 h-8 rounded-lg bg-black/20 border border-white/5 overflow-hidden flex-shrink-0">
                                                                {item.product?.imageUrl ? (
                                                                    <img src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-cover opacity-80" />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-gray-700 bg-white/5">
                                                                        <Coffee size={14} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="text-gray-300 font-medium text-xs truncate">{item.product?.name || item.name}</div>
                                                                <div className="text-[9px] text-amber-500/60 font-bold uppercase tracking-tighter">Package Item</div>
                                                            </div>
                                                            <div className="text-gray-500 font-mono text-[10px] flex items-center gap-2">
                                                                <span className="bg-white/5 px-1.5 py-0.5 rounded">x{item.qty}</span>
                                                                <span className="text-green-500/50 font-bold">FREE</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })
                                    }

                                    {/* 3. OTHER ORDERS (Exclude items already shown in packages) */}
                                    {activeSession.orders
                                        .filter((o: any) => o.status !== 'CANCELLED' && !o.type?.startsWith('PACKAGE: '))
                                        .flatMap((o: any) => o.items)
                                        .map((item: any, idx: number) => (
                                            <div key={`item-${idx}`} className="flex items-center gap-3 text-sm p-3 bg-white/5 rounded-lg border-l-2 border-violet-500">
                                                <div className="w-10 h-10 rounded-lg bg-black/20 border border-white/5 overflow-hidden flex-shrink-0">
                                                    {item.product?.imageUrl ? (
                                                        <img src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-gray-700 bg-white/5">
                                                            <Coffee size={16} />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-white font-medium truncate">{item.product?.name}</div>
                                                    <div className="text-[10px] text-gray-500 font-mono">x{item.qty} @ {(item.price || 0).toLocaleString('id-ID')}</div>
                                                </div>
                                                <div className="text-white font-mono text-xs">Rp {((item.qty || 0) * (item.price || 0)).toLocaleString('id-ID')}</div>
                                            </div>
                                        ))
                                    }

                                    {/* PL Preview Charges with Dynamic Multi-Package Quota */}
                                    {(() => {
                                        // Calculate Total Free PL Quota from all packages
                                        let totalFreePLQuota = 0;
                                        activeSession.orders?.forEach((o: any) => {
                                            if (o.status === 'CANCELLED') return;
                                            if (o.type?.startsWith('PACKAGE: ')) {
                                                const pkgName = o.type.replace('PACKAGE: ', '');
                                                const promo = initialPromos.find(p => p.name === pkgName);
                                                if (promo && promo.numPLIncluded) {
                                                    totalFreePLQuota += promo.numPLIncluded;
                                                }
                                            }
                                        });

                                        return activeSession.pemanduAssignments?.map((a: any, idx: number) => {
                                            const product = a.pemandu.category?.relatedProduct;
                                            if (!product) return null;
                                            
                                            // Dynamic Quota check
                                            const isActuallyFree = (idx < totalFreePLQuota) || a.isFree;

                                            // Use current billed hours (calculated same as room bill)
                                            const startTime = new Date(activeSession.startTime).getTime();
                                            const billedHours = Math.ceil((currentTime - startTime) / (1000 * 60 * 60));
                                            const price = product.price || 0;
                                            
                                            const category = a.pemandu?.category;
                                            const billingType = category?.billingType || 'PER_HOUR';
                                            const billedQty = billingType === 'PER_SESSION' ? 1 : billedHours;
                                            const displayPrice = isActuallyFree ? 0 : price;
                                            
                                            return (
                                                <div key={`pl-${idx}`} className={`flex items-center gap-3 text-sm p-3 rounded-lg border-l-2 ${isActuallyFree ? 'bg-green-600/10 border-green-500' : 'bg-violet-600/10 border-violet-500'}`}>
                                                    <div className="w-10 h-10 rounded-lg bg-black/20 border border-white/5 overflow-hidden flex-shrink-0">
                                                        {a.pemandu?.photo ? (
                                                            <img src={a.pemandu.photo} alt={a.pemandu.namaAlias} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-gray-700 bg-white/5">
                                                                <User size={16} />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-white font-bold flex items-center gap-2 truncate">
                                                            ... : {a.pemandu?.category?.name || 'PL'}
                                                            {isActuallyFree && <span className="text-[9px] bg-green-500/20 text-green-400 px-1 py-0.5 rounded font-black uppercase">Free</span>}
                                                        </div>
                                                        <div className="text-[10px] text-gray-500 font-mono">
                                                            x{billedQty}{billingType === 'PER_SESSION' ? 's' : 'j'} @ {displayPrice.toLocaleString('id-ID')}
                                                        </div>
                                                    </div>
                                                    <div className="text-white font-mono text-xs">Rp {(billedQty * displayPrice).toLocaleString('id-ID')}</div>
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>

                            <div className="mt-6 pt-6 border-t border-white/10 bg-[#111116]">
                                {/* Tax & Service Breakdown */}
                                {(Math.round(totals.tax) > 0 || Math.round(totals.service) > 0) && (
                                    <div className="mb-2 space-y-1 text-xs text-gray-500 text-right">
                                        {Math.round(totals.service) > 0 && <div>Service Charge ({Math.round(serviceRate * 100)}%): Rp {totals.service.toLocaleString('id-ID')}</div>}
                                        {Math.round(totals.tax) > 0 && <div>PB1 / Tax ({Math.round(taxRate * 100)}%): Rp {totals.tax.toLocaleString('id-ID')}</div>}
                                    </div>
                                )}

                                <div className="flex justify-between items-end mb-4">
                                    <span className="text-gray-400">Total Due</span>
                                    <span className="text-3xl font-bold text-white">Rp {totals.grandTotal.toLocaleString('id-ID')}</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mb-4">
                                    <button onClick={onOrder} className="py-3 bg-white/5 rounded-xl text-white hover:bg-white/10 flex items-center justify-center gap-2">
                                        <Coffee size={18} /> Order
                                    </button>
                                    {onApplyPackage && (
                                        <button onClick={onApplyPackage} className="py-3 bg-orange-600/10 border border-orange-500/20 rounded-xl text-orange-400 hover:bg-orange-600/20 flex items-center justify-center gap-2">
                                            <Star size={18} /> Paket
                                        </button>
                                    )}
                                    {(!activeRoom || (roomTypes.find((rt: any) => rt.name === activeRoom.type)?.isTimeBased)) && (
                                        <button onClick={onExtend} className="py-3 bg-white/5 rounded-xl text-white hover:bg-white/10 flex items-center justify-center gap-2">
                                            <Clock size={18} /> Extend
                                        </button>
                                    )}
                                </div>

                                <div className="flex gap-2">
                                    <button onClick={onPrintReceipt} className="bg-white/10 hover:bg-white/20 text-white p-4 rounded-xl transition-colors" title="Print Receipt">
                                        <Printer size={20} />
                                    </button>
                                    {onTransferRoom && (
                                        <button onClick={onTransferRoom} className="bg-white/10 hover:bg-white/20 text-white p-4 rounded-xl transition-colors text-violet-400 group" title="Pindah Room">
                                            <ArrowRightLeft size={20} className="group-hover:scale-110 transition-transform" />
                                        </button>
                                    )}
                                    {extraActions}
                                    <button onClick={onCheckout} className="flex-1 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-xl text-white font-bold shadow-lg shadow-violet-600/25 hover:opacity-90 transition-opacity">
                                        CHECKOUT
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
                            <Monitor size={48} className="mb-4 opacity-20" />
                            <p>Room is {activeRoom.status}</p>
                            {activeRoom.status === 'AVAILABLE' && <p className="text-sm">Ready for Check-in</p>}
                        </div>
                    )}
                </>
            ) : (
                <div className="h-full flex items-center justify-center text-gray-500">Select a room</div>
            )}
        </div>
    );
}
