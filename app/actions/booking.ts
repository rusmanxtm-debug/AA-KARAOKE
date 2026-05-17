"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getBookings() {
    return await prisma.booking.findMany({
        orderBy: {
            date: "asc"
        },
        include: {
            room: true
        }
    });
}

export async function createBooking(data: {
    customerName: string;
    phone: string;
    bookingDate: Date;
    time: string;
    duration: number;
    roomId?: string;
}) {
    await prisma.booking.create({
        data: {
            customer: data.customerName,
            phone: data.phone,
            date: data.bookingDate,
            time: data.time,
            duration: data.duration,
            roomId: data.roomId || undefined,
            status: "UPCOMING",
            deposit: "Pending"
        }
    });

    revalidatePath("/kasir/booking");
}

export async function cancelBooking(id: number) {
    await prisma.booking.update({
        where: { id },
        data: { status: "CANCELLED" }
    });
    revalidatePath("/kasir/booking");
}

export async function checkInBooking(id: number) {
    await prisma.booking.update({
        where: { id },
        data: { status: "CHECKED_IN" }
    });
    // In a full implementation, we might also create a RoomSession here automatically.
    // For now, we update status and let the user manually start the session in Kasir.
    revalidatePath("/kasir/booking");
}
