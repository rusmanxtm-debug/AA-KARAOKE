import { getRooms, getRoomTypePricing, getRoomTypes, getProducts } from "@/app/actions/rooms";
import { getSettings } from "@/app/actions/settings";
import { getFloors } from "@/app/actions/floors";
import { getBranches } from "@/app/actions/organization";
import RoomsManagementClient from "./client";

export default async function RoomsManagementPage() {
    const [roomsData, pricingData, roomTypesData, settingsData, floorsData, serviceProductsData, branchesData] = await Promise.all([
        getRooms(),
        getRoomTypePricing(),
        getRoomTypes(),
        getSettings(),
        getFloors(),
        getProducts(), // We fetch all products and filter in client or query specific category
        getBranches()
    ]);

    // Serialize to plain objects
    const rooms = JSON.parse(JSON.stringify(roomsData));
    const pricing = JSON.parse(JSON.stringify(pricingData));
    const roomTypes = JSON.parse(JSON.stringify(roomTypesData));
    const settings = settingsData;
    const floors = JSON.parse(JSON.stringify(floorsData));
    const serviceProducts = JSON.parse(JSON.stringify(serviceProductsData)).filter((p: any) => p.isService);

    return <RoomsManagementClient
        initialRooms={rooms || []}
        initialPricing={pricing || []}
        initialRoomTypes={roomTypes || []}
        settings={settings}
        initialFloors={floors || []}
        initialServiceProducts={serviceProducts || []}
        branches={branchesData || []}
    />;
}
