import { useCallback } from "react";
import { calculateItemTax } from "@/lib/tax-calculator";

export interface BillTotals {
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
}

export function useBillCalculator(
    settings: Record<string, string>,
    pricing: any[],
    roomTypes: any[],
    activePromos: any[]
) {
    // 1. Get Dynamic Rates from Settings (DB) with robust parsing
    const getRate = (key: string, defaultValue: number) => {
        const val = settings[key];
        // If explicitly set to "0", use 0. If empty or missing, use default.
        if (val === undefined || val === null || val === "") return defaultValue;
        return parseFloat(val) / 100;
    };

    const taxRate = getRate('taxRate', 0.11);
    const serviceRate = getRate('serviceRate', 0.05);

    // Max Overtime Cap (0 = unlimited)
    const maxOvertimeHours = (settings['maxOvertimeHours'] !== undefined && settings['maxOvertimeHours'] !== "")
        ? parseFloat(settings['maxOvertimeHours']) : 0;

    // 2. Room Bill Calculation
    const calculateRoomBill = useCallback((room: any, session: any, currentTime: number) => {
        if (!room || !session) return 0;

        // Check if room type is Time-Based
        const rType = roomTypes.find((rt: any) => rt.name === room.type);
        const isTimeBased = rType ? rType.isTimeBased : true;
        if (!isTimeBased) return 0;

        if (!session.startTime) return 0;
        const start = new Date(session.startTime).getTime();
        const now = currentTime;
        const totalDurationHours = (now - start) / (1000 * 60 * 60);

        // Find applicable hourly rate from pricing table
        const sessionStartDate = new Date(session.startTime);
        const startHour = sessionStartDate.getHours();
        const startMinute = sessionStartDate.getMinutes();
        const startTimeStr = `${startHour.toString().padStart(2, '0')}:${startMinute.toString().padStart(2, '0')}`;

        const applicableRate = pricing.find(p => {
            if (p.roomType !== room.type) return false;
            if (p.startTime === p.endTime) return true;
            if (p.startTime < p.endTime) return startTimeStr >= p.startTime && startTimeStr <= p.endTime;
            return startTimeStr >= p.startTime || startTimeStr <= p.endTime;
        });

        const hourlyRate = applicableRate ? applicableRate.price : room.pricePerHour;

        // MULTI-PACKAGE LOGIC:
        // Find all packages in the session history
        const packageOrders = session.orders?.filter((o: any) => o.status !== 'CANCELLED' && o.type?.startsWith('PACKAGE: ')) || [];
        
        if (packageOrders.length === 0) {
            // Standard behavior: charge full time (minimum is session.duration)
            const billedHours = Math.ceil(Math.max(session.duration || 1, totalDurationHours));
            return billedHours * hourlyRate;
        }

        // 1. Calculate Total Package Duration
        let totalPackageDuration = 0;
        let firstPackageTime = now;

        packageOrders.forEach((o: any) => {
            const pkgName = o.type.replace('PACKAGE: ', '');
            const promo = activePromos.find(p => p.name === pkgName);
            if (promo && promo.type === 'PACKAGE' && promo.packageDuration) {
                totalPackageDuration += promo.packageDuration;
            }
            const oTime = new Date(o.createdAt).getTime();
            if (oTime < firstPackageTime) firstPackageTime = oTime;
        });

        // 2. Calculate time before first package (must be paid)
        // Add 1 minute tolerance to avoid charging for the gap during check-in
        const TOLERANCE_MS = 60000; // 1 minute
        const timeBeforeMs = Math.max(0, firstPackageTime - start);
        const hoursBefore = timeBeforeMs > TOLERANCE_MS ? Math.ceil(timeBeforeMs / (1000 * 60 * 60)) : 0;

        // 3. Calculate time after first package (offset by package duration)
        const timeAfterMs = Math.max(0, now - firstPackageTime);
        const hoursAfter = timeAfterMs / (1000 * 60 * 60);
        
        // Final billable hours = HoursBefore + Max(0, HoursAfter - PackageDuration)
        const billableOvertime = Math.ceil(Math.max(0, hoursAfter - totalPackageDuration));
        
        // Total charge
        const totalCharge = (hoursBefore + billableOvertime) * hourlyRate;

        return totalCharge;
    }, [pricing, roomTypes, activePromos, maxOvertimeHours]);

    // 3. Discount Calculation
    const calculateDiscount = useCallback((selectedPromoId: string | number, subtotal: number = 0) => {
        if (!selectedPromoId || !activePromos) return 0;
        const promoId = typeof selectedPromoId === 'string' ? parseInt(selectedPromoId) : selectedPromoId;
        if (isNaN(promoId)) return 0;
        const promo = activePromos.find(p => p.id === promoId);
        if (!promo) return 0;

        if (promo.type === 'DISCOUNT') {
            // Check if it's percentage or flat
            // Note: Currently schema doesn't have isPercent, so we assume > 100 is flat, <= 100 is percent?
            // Actually, let's check if there's a description hint or just treat as percentage if it makes sense.
            // USER specified "Discount (%)" in Admin UI, so we treat it as percentage.
            if (promo.value <= 100) {
                return (subtotal * promo.value) / 100;
            }
            return promo.value; // Flat amount
        }
        return 0;
    }, [activePromos]);

    // 4. Calculate Full Totals (Tax/Service) — using global calculator
    const calculateTotals = useCallback((
        roomBill: number, 
        orders: any[], 
        promoIdOrDiscount: string | number, 
        products: any[], 
        roomTypeName?: string, 
        pemanduAssignments?: any[], 
        sessionStartTime?: number, 
        currentTime?: number,
        activePromoName?: string
    ): BillTotals => {
        let estTax = 0;
        let estService = 0;
        let orderBill = 0;
        let plBill = 0;
        let packagePrice = 0;

        // Calculate Package Price from Orders (Support Multiple Packages)
        orders.forEach(order => {
            if (order.status === 'CANCELLED') return;
            if (order.type?.startsWith('PACKAGE: ')) {
                packagePrice += (order.total || 0);
            }
        });

        // Calculate Order Totals + Tax/Service per item using global calculator
        orders.forEach(order => {
            if (order.status === 'CANCELLED') return;
            if (!order.items) return;

            order.items.forEach((item: any) => {
                const product = products.find(p => p.id === item.productId);
                if (product) {
                    const priceToUse = (item.price !== undefined && item.price !== null) ? item.price : product.price;
                    
                    // Use global tax calculator
                    const r = calculateItemTax(priceToUse, item.qty, product.hasService, product.hasTax, serviceRate, taxRate);
                    orderBill += r.dpp;
                    estService += r.service;
                    estTax += r.tax;
                }
            });
        });

        // Calculate Total Free PL Quota from all packages
        let totalFreePLQuota = 0;
        orders.forEach(order => {
            if (order.status === 'CANCELLED') return;
            if (order.type?.startsWith('PACKAGE: ')) {
                const pkgName = order.type.replace('PACKAGE: ', '');
                const promo = activePromos.find(p => p.name === pkgName);
                if (promo && promo.numPLIncluded) {
                    totalFreePLQuota += promo.numPLIncluded;
                }
            }
        });

        // Calculate PL Totals dynamically applying the quota
        if (pemanduAssignments && pemanduAssignments.length > 0) {
            // Sort or just take them in order? Usually first-come first-served for free quota
            pemanduAssignments.forEach((a: any, index: number) => {
                const product = a.pemandu?.category?.relatedProduct;
                if (!product) return;

                // Is this assignment covered by the global quota?
                const isActuallyFree = (index < totalFreePLQuota) || a.isFree;
                
                if (!isActuallyFree) {
                    const price = product.price || 0;
                    const billingType = a.pemandu?.category?.billingType || 'PER_HOUR';

                    // Duration for this specific assignment
                    const finishT = a.finishedAt ? new Date(a.finishedAt).getTime() : (currentTime || new Date().getTime());
                    const startT = sessionStartTime || (currentTime || new Date().getTime());
                    const assignmentHours = Math.ceil(Math.max(1, (finishT - startT) / (1000 * 60 * 60)));

                    const billedQty = billingType === 'PER_SESSION' ? 1 : assignmentHours;
                    
                    const plItemTotal = price * billedQty;
                    plBill += plItemTotal;

                    // PL tax/service based on related product
                    const r = calculateItemTax(plItemTotal, 1, product.hasService, product.hasTax, serviceRate, taxRate);
                    estService += r.service;
                    estTax += r.tax;
                }
            });
        }

        // Add Tax & Service for Room Bill - based on related product flags
        if (roomBill > 0) {
            const roomType = roomTypes.find((rt: any) => rt.name === roomTypeName);
            const relatedProduct = roomType?.relatedProduct || null;

            const roomHasService = relatedProduct ? relatedProduct.hasService : true;
            const roomHasTax = relatedProduct ? relatedProduct.hasTax : true;

            // Use global tax calculator for room bill
            const roomTax = calculateItemTax(roomBill, 1, roomHasService, roomHasTax, serviceRate, taxRate);
            estService += roomTax.service;
            estTax += roomTax.tax;
        }

        // Add Tax & Service for Package Price
        if (packagePrice > 0) {
            // Packages are treated as items with Tax & Service enabled
            const pkgTax = calculateItemTax(packagePrice, 1, true, true, serviceRate, taxRate);
            estService += pkgTax.service;
            estTax += pkgTax.tax;
        }

        // Subtotal includes everything (Room Overtime + Orders + PL + Package Base Price)
        const subtotal = roomBill + orderBill + plBill + packagePrice;

        // Calculate Discount
        let finalDiscount = 0;
        if (typeof promoIdOrDiscount === 'number') {
            // Treated as manual flat amount
            finalDiscount = promoIdOrDiscount;
        } else if (promoIdOrDiscount) {
            // Treated as Promo ID
            finalDiscount = calculateDiscount(promoIdOrDiscount, subtotal);
        }

        return {
            roomBill,
            orderBill,
            plBill,
            packagePrice,
            subtotal,
            tax: estTax,
            service: estService,
            total: subtotal,
            discount: finalDiscount,
            grandTotal: subtotal + estTax + estService - finalDiscount
        };

    }, [taxRate, serviceRate, roomTypes, calculateDiscount, activePromos]);

    return {
        calculateRoomBill,
        calculateDiscount,
        calculateTotals,
        taxRate,
        serviceRate
    };
}
