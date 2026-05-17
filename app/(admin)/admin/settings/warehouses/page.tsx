
import { getWarehouses, getBranches } from "@/app/actions/organization";
import WarehousesClient from "./client";

export default async function WarehousesManagementPage() {
    const warehouses = await getWarehouses();
    const branches = await getBranches();

    return <WarehousesClient
        initialWarehouses={warehouses}
        branches={branches}
    />;
}
