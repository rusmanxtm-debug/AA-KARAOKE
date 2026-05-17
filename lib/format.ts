/**
 * Format & Currency Utilities
 * Bisa dipakai di client & server (pure functions, no DB dependency)
 */

export function formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

export function formatNumber(n: number): string {
    return new Intl.NumberFormat('id-ID').format(n);
}

export function formatDate(date: Date | string, format: 'short' | 'long' | 'datetime' = 'short'): string {
    const d = new Date(date);
    const options: Intl.DateTimeFormatOptions = format === 'short'
        ? { day: '2-digit', month: '2-digit', year: 'numeric' }
        : format === 'long'
        ? { day: 'numeric', month: 'long', year: 'numeric' }
        : { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' };
    return d.toLocaleDateString('id-ID', options);
}

export function formatTime(date: Date | string): string {
    return new Date(date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}
