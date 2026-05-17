
import prisma from "@/lib/prisma";
import FloorsClient from "./client";
import { getBranches } from "@/app/actions/organization";

export default async function FloorsPage() {
    const [floors, branches] = await Promise.all([
        prisma.floor.findMany({
            orderBy: { level: 'asc' },
            include: { rooms: true, branch: { select: { id: true, name: true } } }
        }),
        getBranches()
    ]);

    return <FloorsClient initialFloors={JSON.parse(JSON.stringify(floors))} branches={branches} />;
}
