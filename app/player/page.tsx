import { getSettings } from "@/app/actions/settings";
import prisma from "@/lib/prisma";
import PlayerApp from "./PlayerApp";

export const dynamic = "force-dynamic";

export default async function PlayerPage() {
    // Basic settings
    const settings = await getSettings();
    const detectedIp = await import("@/app/actions/settings").then(mod => mod.getServerLocalIp());
    
    // Fetch all active rooms to show in selector
    const rooms = await prisma.room.findMany({
        where: { type: { not: 'TABLE' } },
        orderBy: { id: "asc" }
    });

    return (
        <PlayerApp 
            rooms={JSON.parse(JSON.stringify(rooms))}
            settings={settings}
            detectedIp={detectedIp}
        />
    );
}
