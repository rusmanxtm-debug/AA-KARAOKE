/**
 * Helper to calculate currency denominations for a given amount (IDR)
 */
export function calculateDenominations(amount: number) {
    if (amount <= 0) return [];

    const denominations = [
        { label: '100.000', value: 100000 },
        { label: '50.000', value: 50000 },
        { label: '20.000', value: 20000 },
        { label: '10.000', value: 10000 },
        { label: '5.000', value: 5000 },
        { label: '2.000', value: 2000 },
        { label: '1.000', value: 1000 },
        { label: '500', value: 500 },
        { label: '200', value: 200 },
        { label: '100', value: 100 },
    ];

    let remaining = amount;
    const result: { label: string, count: number }[] = [];

    for (const den of denominations) {
        if (remaining >= den.value) {
            const count = Math.floor(remaining / den.value);
            result.push({ label: den.label, count });
            remaining %= den.value;
        }
    }

    return result;
}

/**
 * Provides smart cash suggestions based on the total amount
 */
export function getSmartCashSuggestions(total: number) {
    if (total <= 0) return [];
    
    const suggestions = new Set<number>();
    suggestions.add(total); // Uang Pas
    
    const commonBills = [10000, 20000, 50000, 100000];
    
    commonBills.forEach(bill => {
        if (bill > total) {
            suggestions.add(bill);
        }
        // Round up to next bill
        const nextMultiple = Math.ceil(total / bill) * bill;
        if (nextMultiple > total && nextMultiple <= total + 100000) {
            suggestions.add(nextMultiple);
        }
    });

    // Special case for 50k and 100k multiples if total is large
    if (total > 100000) {
        const next50k = Math.ceil(total / 50000) * 50000;
        const next100k = Math.ceil(total / 100000) * 100000;
        suggestions.add(next50k);
        suggestions.add(next100k);
    }

    return Array.from(suggestions)
        .sort((a, b) => a - b)
        .filter(s => s >= total)
        .slice(0, 5); // Limit to 5 suggestions
}
