import PemanduLaguClient from "./client";
import { getPemanduList, getPemanduCategories, getUnredeemedCoupons, getCouponStats, getOccupiedRooms } from "@/app/actions/pemandu";
import { getBranches } from "@/app/actions/organization";
import { getSettings } from "@/lib/settings";
import { getInventoryItems } from "@/app/actions/inventory";
import { getCurrentUser } from "@/lib/session-helper";

export const dynamic = "force-dynamic";

export default async function PemanduLaguPage() {
    const [pemanduList, categories, branches, coupons, stats, occupiedRooms, settings, products, user] = await Promise.all([
        getPemanduList(),
        getPemanduCategories(),
        getBranches(),
        getUnredeemedCoupons(),
        getCouponStats(),
        getOccupiedRooms(),
        getSettings(),
        getInventoryItems(),
        getCurrentUser()
    ]);

    const initialSettings = settings;

    return (
        <PemanduLaguClient
            initialPemandu={JSON.parse(JSON.stringify(pemanduList))}
            initialCategories={JSON.parse(JSON.stringify(categories))}
            initialBranches={JSON.parse(JSON.stringify(branches))}
            initialCoupons={JSON.parse(JSON.stringify(coupons))}
            initialStats={stats}
            initialOccupiedRooms={JSON.parse(JSON.stringify(occupiedRooms))}
            initialSettings={initialSettings}
            initialProducts={JSON.parse(JSON.stringify(products))}
            currentUser={user ? JSON.parse(JSON.stringify(user)) : null}
        />
    );
}
