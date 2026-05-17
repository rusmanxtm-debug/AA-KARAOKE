import { getStockMovements, getOrderBasedStockHistory } from "@/app/actions/history";
export const dynamic = "force-dynamic";
import { getInventoryItems } from "@/app/actions/inventory";
import HistoryClient from "./client";

export default async function HistoryPage() {
    const historyData = await getStockMovements();
    const orderHistory = await getOrderBasedStockHistory();
    const productsData = await getInventoryItems();

    // Serialize data
    const history = JSON.parse(JSON.stringify(historyData));
    const orderBasedHistory = JSON.parse(JSON.stringify(orderHistory));
    const products = JSON.parse(JSON.stringify(productsData));

    return (
        <HistoryClient initialHistory={history} initialOrderHistory={orderBasedHistory} products={products} />
    );
}
