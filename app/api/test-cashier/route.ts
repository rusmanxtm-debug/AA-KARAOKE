import { NextResponse } from 'next/server';
export const dynamic = "force-dynamic";
import { getCashierData } from '@/app/actions/cashier';

export async function GET() {
    try {
        console.log("TEST API ROUTE CALLING getCashierData...");
        const data = await getCashierData();
        return NextResponse.json({ success: true, roomsCount: data.rooms.length });
    } catch (e: any) {
        console.error("TEST API ROUTE ERROR:", e);
        return NextResponse.json({ success: false, error: e.message, stack: e.stack });
    }
}
