import { getCashierData } from "@/app/actions/cashier";
import LiveViewClient from "@/app/live-view/LiveViewClient";

export const dynamic = "force-dynamic";

export default async function LiveViewPage() {
    const data = await getCashierData();

    // Serialize to plain objects
    const rooms = JSON.parse(JSON.stringify(data.rooms));
    const pricing = JSON.parse(JSON.stringify(data.pricing));
    const floors = JSON.parse(JSON.stringify(data.floors));
    const mapObjects = JSON.parse(JSON.stringify(data.mapObjects));

    return (
        <LiveViewClient 
            initialRooms={rooms || []}
            initialPricing={pricing || []}
            initialFloors={floors || []}
            initialMapObjects={mapObjects || []}
        />
    );
}
