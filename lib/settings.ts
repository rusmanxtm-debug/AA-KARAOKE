import prisma from "@/lib/prisma";

/**
 * Global & Branch-Aware Settings Helper
 * 
 * Strategy: BranchSetting > SystemSetting (fallback)
 * If branchId is provided, look up BranchSetting first.
 * If not found, fall back to global SystemSetting.
 */

// --- Core Fetchers ---

/**
 * Get global settings by keys from SystemSetting table
 */
export async function getSettings(...keys: string[]): Promise<Record<string, string>> {
    const settings = await prisma.systemSetting.findMany({
        where: keys.length ? { key: { in: keys } } : undefined
    });
    return settings.reduce((acc, curr) => {
        acc[curr.key] = curr.value;
        return acc;
    }, {} as Record<string, string>);
}

/**
 * Get branch-specific settings, with global fallback
 * Priority: BranchSetting[branchId] > SystemSetting (global)
 */
export async function getBranchSettings(branchId: number | undefined, ...keys: string[]): Promise<Record<string, string>> {
    // Always fetch global settings as fallback
    const globalSettings = await getSettings(...keys);

    if (!branchId) return globalSettings;

    // Fetch branch-specific overrides
    const branchSettings = await prisma.branchSetting.findMany({
        where: {
            branchId,
            ...(keys.length ? { key: { in: keys } } : {})
        }
    });

    // Merge: branch overrides global
    const branchMap = branchSettings.reduce((acc: Record<string, string>, curr: { key: string; value: string }) => {
        acc[curr.key] = curr.value;
        return acc;
    }, {} as Record<string, string>);

    return { ...globalSettings, ...branchMap };
}

// --- Convenience Helpers ---

/**
 * Get tax & service rates (branch-aware)
 * Falls back to global SystemSetting if no branch-specific rate exists
 */
export async function getRates(branchId?: number) {
    const s = await getBranchSettings(branchId, 'taxRate', 'serviceRate');
    return {
        taxRate: parseFloat(s.taxRate || "11") / 100,
        serviceRate: parseFloat(s.serviceRate || "5") / 100
    };
}

/**
 * Get store profile (branch-aware)
 * Each branch can have its own name/address/phone for receipts
 */
export async function getStoreProfile(branchId?: number) {
    const s = await getBranchSettings(branchId, 'storeName', 'storeAddress', 'storePhone');
    return {
        name: s.storeName || "AA KARAOKE",
        address: s.storeAddress || "-",
        phone: s.storePhone || "-"
    };
}

export async function getAdminNumbers() {
    const s = await getSettings('admin_phone_1', 'admin_phone_2', 'admin_phone_3');
    return [s.admin_phone_1, s.admin_phone_2, s.admin_phone_3].filter(Boolean);
}

export async function getMidtransConfig() {
    const s = await getSettings('midtrans_merchant_id', 'midtrans_server_key', 'midtrans_env', 'storeName');
    return {
        serverKey: s.midtrans_server_key,
        merchantId: s.midtrans_merchant_id,
        isProduction: s.midtrans_env === 'production',
        storeName: s.storeName || 'AA Karaoke'
    };
}

export async function getSmtpConfig() {
    const s = await getSettings('SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM', 'EMAIL_RECIPIENT');
    return {
        host: s.SMTP_HOST,
        port: s.SMTP_PORT,
        secure: s.SMTP_SECURE,
        user: s.SMTP_USER,
        pass: s.SMTP_PASS,
        from: s.SMTP_FROM,
        recipient: s.EMAIL_RECIPIENT
    };
}

// --- Branch Product Price Helper ---

/**
 * Get effective price for a product at a specific branch
 * Priority: BranchProductPrice[branchId] > Product.price (default)
 */
export async function getEffectiveProductPrice(productId: number, defaultPrice: number, branchId?: number): Promise<number> {
    if (!branchId) return defaultPrice;

    const branchPrice = await prisma.branchProductPrice.findUnique({
        where: {
            branchId_productId: {
                branchId,
                productId
            }
        }
    });

    return branchPrice?.price ?? defaultPrice;
}

/**
 * Batch fetch effective prices for multiple products at a branch
 * More efficient than calling getEffectiveProductPrice in a loop
 */
export async function getEffectiveProductPrices(productIds: number[], branchId?: number): Promise<Record<number, number | null>> {
    if (!branchId) return {};

    const branchPrices = await prisma.branchProductPrice.findMany({
        where: {
            branchId,
            productId: { in: productIds }
        }
    });

    return branchPrices.reduce((acc: Record<number, number | null>, bp: { productId: number; price: number }) => {
        acc[bp.productId] = bp.price;
        return acc;
    }, {} as Record<number, number | null>);
}
