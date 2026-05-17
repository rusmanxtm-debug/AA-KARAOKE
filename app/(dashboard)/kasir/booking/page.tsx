import prisma from "@/lib/prisma";
import BookingClient from "./client";
import { getBookings } from "@/app/actions/booking";

// Force dynamic rendering so we always get fresh data
export const dynamic = 'force-dynamic';

export default async function BookingPage() {
    // Fetch data in parallel
    const [bookings, rooms] = await Promise.all([
        getBookings(),
        prisma.room.findMany({
            orderBy: { id: "asc" },
            where: { status: { not: "MAINTENANCE" } } // Optional filter
        })
    ]);

    return <BookingClient
        initialBookings={JSON.parse(JSON.stringify(bookings))}
        rooms={JSON.parse(JSON.stringify(rooms))}
    />;
}
