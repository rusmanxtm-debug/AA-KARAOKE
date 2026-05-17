import { useState, useCallback } from "react";

export interface CartItem {
    productId?: number;
    promoId?: number;
    isPackage?: boolean;
    qty: number;
    name: string;
    price: number;
    imageUrl?: string;
    selections?: { productId: number; qty: number }[];
}

export function useCart() {
    const [orderItems, setOrderItems] = useState<CartItem[]>([]);

    const addToOrder = useCallback((product: any) => {
        setOrderItems(prev => {
            const existing = prev.find(i => i.productId === product.id && !i.isPackage);
            if (existing) {
                return prev.map(i => (i.productId === product.id && !i.isPackage) ? { ...i, qty: i.qty + 1 } : i);
            }
            return [...prev, { productId: product.id, qty: 1, name: product.name, price: product.price, imageUrl: product.imageUrl, isPackage: false }];
        });
    }, []);

    const addPackageToOrder = useCallback((promo: any, selections?: { productId: number; qty: number }[]) => {
        setOrderItems(prev => {
            // Packages are usually unique or added as separate entries if selections differ, 
            // but for simplicity, let's treat identical packages as stackable if no selections, 
            // OR just add as a new entry if it has selections.
            if (selections && selections.length > 0) {
                return [...prev, { promoId: promo.id, qty: 1, name: promo.name, price: promo.value || 0, imageUrl: promo.imageUrl, isPackage: true, selections }];
            }
            
            const existing = prev.find(i => i.promoId === promo.id && i.isPackage);
            if (existing) {
                return prev.map(i => (i.promoId === promo.id && i.isPackage) ? { ...i, qty: i.qty + 1 } : i);
            }
            return [...prev, { promoId: promo.id, qty: 1, name: promo.name, price: promo.value || 0, imageUrl: promo.imageUrl, isPackage: true, selections: [] }];
        });
    }, []);

    const removeFromOrder = useCallback((id: number, isPackage: boolean = false) => {
        setOrderItems(prev => prev.filter(i => isPackage ? i.promoId !== id : i.productId !== id));
    }, []);

    const clearCart = useCallback(() => {
        setOrderItems([]);
    }, []);

    return {
        orderItems,
        addToOrder,
        addPackageToOrder,
        removeFromOrder,
        clearCart
    };
}
