import WaitlistClient from "./client";
import { getWaitlist } from "@/app/actions/waitlist";

// Force dynamic rendering
export const dynamic = 'force-dynamic';

import prisma from "@/lib/prisma";

export default async function WaitlistPage() {
    const waitlist = await getWaitlist();
    const rooms = await prisma.room.findMany({
        where: { status: "AVAILABLE" },
        orderBy: { id: "asc" }
    });

    return <WaitlistClient
        initialWaitlist={JSON.parse(JSON.stringify(waitlist))}
        rooms={JSON.parse(JSON.stringify(rooms))}
    />;
}
