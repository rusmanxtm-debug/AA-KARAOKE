import { getPurchaseOrders, getSuppliers } from "@/app/actions/purchasing";
import { getInventoryItems } from "@/app/actions/inventory";
import PurchasingClient from "./client";

export default async function PurchasingPage() {
    const ordersData = await getPurchaseOrders();
    const suppliersData = await getSuppliers();
    const productsData = await getInventoryItems();

    // Serialize to plain objects to avoid "Date object" warnings/errors in Next.js
    const orders = JSON.parse(JSON.stringify(ordersData));
    const suppliers = JSON.parse(JSON.stringify(suppliersData));
    const products = JSON.parse(JSON.stringify(productsData));

    return (
        <PurchasingClient initialOrders={orders || []} suppliers={suppliers || []} products={products || []} />
    );
}
