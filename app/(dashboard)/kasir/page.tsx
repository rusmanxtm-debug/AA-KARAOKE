import { Suspense } from "react";
import { getCashierData } from "@/app/actions/cashier";
import CashierClient from "./client";

export const dynamic = "force-dynamic";

export default async function CashierPage() {
    const data = await getCashierData();

    // Serialize to plain objects to handle Date and Decimal types correctly
    const rooms = JSON.parse(JSON.stringify(data.rooms));
    const products = JSON.parse(JSON.stringify(data.products));
    const promos = JSON.parse(JSON.stringify(data.promos));
    const pricing = JSON.parse(JSON.stringify(data.pricing));
    const floors = JSON.parse(JSON.stringify(data.floors));
    const roomTypes = JSON.parse(JSON.stringify(data.roomTypes));
    const settings = JSON.parse(JSON.stringify(data.settings));
    const mapObjects = JSON.parse(JSON.stringify(data.mapObjects));
    const pemandu = JSON.parse(JSON.stringify(data.pemandu || []));
    const pemanduCategories = JSON.parse(JSON.stringify(data.pemanduCategories || []));
    const currentUser = data.currentUser ? JSON.parse(JSON.stringify(data.currentUser)) : null;

    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#050508] flex items-center justify-center text-white">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-violet-600 border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-bold tracking-widest text-sm opacity-50">MEMUAT SISTEM KASIR...</p>
                </div>
            </div>
        }>
            <CashierClient
                initialRooms={rooms || []}
                initialProducts={products || []}
                initialPromos={promos || []}
                initialPricing={pricing || []}
                initialFloors={floors || []}
                initialRoomTypes={roomTypes || []}
                initialSettings={settings || {}}
                initialMapObjects={mapObjects || []}
                initialPemandu={pemandu}
                initialCategories={pemanduCategories}
                currentUser={currentUser}
            />
        </Suspense>
    );
}
