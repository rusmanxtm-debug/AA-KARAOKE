import KitchenClient from "./client";
import { getKitchenOrders } from "@/app/actions/kitchen";

export const dynamic = 'force-dynamic';

export default async function KitchenPage() {
    const ordersData = await getKitchenOrders();

    // Serialize to plain objects to handle Date objects
    const orders = JSON.parse(JSON.stringify(ordersData));

    return <KitchenClient initialOrders={orders || []} />;
}
