import OrderMonitorClient from "./client";
import { getKitchenOrders } from "@/app/actions/kitchen";

export const dynamic = 'force-dynamic';

export default async function CashierOrdersPage() {
    const ordersData = await getKitchenOrders();

    // Serialize to plain objects
    const orders = JSON.parse(JSON.stringify(ordersData));

    return <OrderMonitorClient initialOrders={orders || []} />;
}
