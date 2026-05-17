export const getSmartCashSuggestions = (total: number) => {
    if (total === 0) return [0];
    const suggestions = new Set([total]);
    const denominations = [2000, 5000, 10000, 20000, 50000, 100000];
    denominations.forEach(den => {
        if (den >= total) suggestions.add(den);
        else {
            const nextMultiple = Math.ceil(total / den) * den;
            if (nextMultiple > total && nextMultiple - total <= den) suggestions.add(nextMultiple);
        }
    });
    return Array.from(suggestions).sort((a, b) => a - b).slice(0, 4);
};

export const calculateDenominations = (amount: number) => {
    let remaining = amount;
    const result = [];
    const notes = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
    for (const note of notes) {
        if (remaining >= note) {
            const count = Math.floor(remaining / note);
            result.push({ label: `Rp ${(note / 1000).toLocaleString('id-ID')}k`, count });
            remaining -= count * note;
        }
    }
    return result;
};
