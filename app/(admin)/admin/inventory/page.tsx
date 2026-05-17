import { getInventoryItems, getProductCategories } from "@/app/actions/inventory";
import { getBranches } from "@/app/actions/organization";
import InventoryClient from "./client";

export default async function InventoryPage() {
    const inventoryData = await getInventoryItems();
    const categoriesData = await getProductCategories();
    const branches = await getBranches();

    // Serialize to plain objects to handle Date objects correctly for Client Components
    const inventory = JSON.parse(JSON.stringify(inventoryData));
    const categories = JSON.parse(JSON.stringify(categoriesData));

    return <InventoryClient initialInventory={inventory || []} branches={branches} initialCategories={categories || []} />;
}
