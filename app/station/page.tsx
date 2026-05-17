import { Suspense } from "react";
import { getCashierData } from "@/app/actions/cashier";
import StationClient from "./client";

export const dynamic = "force-dynamic";

export default async function StationPage() {
    const data = await getCashierData();

    // Serialize
    const rooms = JSON.parse(JSON.stringify(data.rooms));
    const products = JSON.parse(JSON.stringify(data.products));
    // We might not need promos/pricing if focus is just ordering, but good to have
    const floors = JSON.parse(JSON.stringify(data.floors));
    const pemandu = JSON.parse(JSON.stringify(data.pemandu || []));
    const categories = JSON.parse(JSON.stringify(data.pemanduCategories || []));

    const promos = JSON.parse(JSON.stringify(data.promos || []));

    return (
        <Suspense fallback={<div className="min-h-screen bg-[#050508] flex items-center justify-center text-white">Loading Station...</div>}>
            <StationClient
                rooms={rooms || []}
                products={products || []}
                floors={floors || []}
                initialPemandu={pemandu}
                initialCategories={categories}
                promos={promos}
            />
        </Suspense>
    );
}
