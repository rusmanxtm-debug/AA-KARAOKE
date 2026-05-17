import { NextResponse } from "next/server";
import { getInventoryItems } from "@/app/actions/inventory";

export async function GET() {
    try {
        const items = await getInventoryItems();
        return NextResponse.json(items);
    } catch (error) {
        return NextResponse.json({ error: "Failed to fetch inventory" }, { status: 500 });
    }
}
