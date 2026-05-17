/**
 * Tax & Service Calculator
 * Sentralisasi rumus perhitungan PB1 (pajak) dan service charge
 * Bisa dipakai di server (actions) dan client (hooks)
 */

export interface TaxResult {
    dpp: number;       // Dasar Pengenaan Pajak (base price)
    service: number;   // Service charge
    tax: number;       // PB1 / PPN
    total: number;     // Grand total (dpp + service + tax)
}

export function calculateItemTax(
    price: number,
    qty: number,
    hasService: boolean,
    hasTax: boolean,
    serviceRate: number,
    taxRate: number
): TaxResult {
    const dpp = price * qty;
    const service = hasService ? dpp * serviceRate : 0;
    const tax = hasTax ? (dpp + service) * taxRate : 0;
    return { dpp, service, tax, total: dpp + service + tax };
}

export function calculateOrderTax(
    items: Array<{ price: number; qty: number; hasService: boolean; hasTax: boolean }>,
    serviceRate: number,
    taxRate: number
): TaxResult {
    let totalDpp = 0, totalService = 0, totalTax = 0;
    for (const item of items) {
        const r = calculateItemTax(item.price, item.qty, item.hasService, item.hasTax, serviceRate, taxRate);
        totalDpp += r.dpp;
        totalService += r.service;
        totalTax += r.tax;
    }
    return {
        dpp: totalDpp,
        service: totalService,
        tax: totalTax,
        total: totalDpp + totalService + totalTax
    };
}
