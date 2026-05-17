/**
 * parsePackageChoices
 * Safely parses promo.packageChoices JSON string.
 * Used in kasir client to avoid duplicating try/catch parsing logic.
 *
 * @returns Array of { productId, qty, groupIndex? } objects, or empty array on failure
 */
export type PackageChoice = {
    id: number;
    productId?: number;
    qty?: number;
    groupIndex?: number;
    name?: string;
};

export function parsePackageChoices(raw: string | null | undefined): PackageChoice[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed;
    } catch (e) {
        console.error("[parsePackageChoices] Failed to parse packageChoices JSON:", e);
        return [];
    }
}

/**
 * parsePackageItems
 * Safely parses promo.packageItems JSON string (fixed items in a package).
 * Supports both number[] format and {id, qty}[] format.
 */
export type PackageItem = { id: number; qty: number };

export function parsePackageItems(raw: string | null | undefined): PackageItem[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.map((item: any) => {
            if (typeof item === "number") return { id: item, qty: 1 };
            return { id: item.id ?? item.productId, qty: item.qty ?? 1 };
        }).filter((item: PackageItem) => item.id != null);
    } catch (e) {
        console.error("[parsePackageItems] Failed to parse packageItems JSON:", e);
        return [];
    }
}
