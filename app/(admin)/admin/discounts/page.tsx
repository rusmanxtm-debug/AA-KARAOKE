import { getPromos } from "@/app/actions/discounts";
import { getBranches } from "@/app/actions/organization";
import prisma from "@/lib/prisma";
import Client from "./client";

export default async function DiscountsPage() {
    // Server Component: Fetch Data
    const [promos, products, roomTypes, branches] = await Promise.all([
        getPromos(),
        prisma.product.findMany({
            where: { deletedAt: null },
            orderBy: { name: 'asc' }
        }),
        prisma.roomType.findMany({
            orderBy: { id: 'asc' }
        }),
        getBranches()
    ]);

    return (
        <Client
            initialPromos={promos}
            products={products}
            roomTypes={roomTypes}
            branches={branches}
        />
    );
}
