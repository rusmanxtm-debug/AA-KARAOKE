export const calculateDirectOrderTotals = (
    orderItems: any[], 
    products: any[], 
    taxRate: number, 
    serviceRate: number, 
    manualDiscount: number
) => {
    let estTax = 0;
    let estService = 0;
    let rawTotal = 0;
    let maxDiscountable = 0;

    orderItems.forEach((item: any) => {
        if (item.isPackage) {
            const itemRawTotal = item.price * item.qty;
            rawTotal += itemRawTotal;
            // Packages are usually tax/service inclusive and non-discountable manually
        } else {
            const product = products.find((p: any) => p.id === item.productId);
            if (product) {
                const itemRawTotal = item.price * item.qty;
                rawTotal += itemRawTotal;
                let s = 0;
                if (product.hasService) s = itemRawTotal * serviceRate;
                if (product.hasTax) estTax += (itemRawTotal + s) * taxRate;
                estService += s;

                if (product.isDiscountable) {
                    maxDiscountable += itemRawTotal;
                }
            }
        }
    });

    const effectiveDiscount = Math.min(manualDiscount, maxDiscountable);
    const subtotal = rawTotal;
    const grandTotal = subtotal + estTax + estService - effectiveDiscount;

    return { rawTotal, subtotal, tax: estTax, service: estService, discount: effectiveDiscount, grandTotal, maxDiscountable };
};
