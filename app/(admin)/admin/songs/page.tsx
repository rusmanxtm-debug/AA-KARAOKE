
import prisma from "@/lib/prisma";
import SongsClient from "./client";
import { getSettings } from "@/app/actions/settings";
import { getSongsPaginated } from "@/app/actions/songs";

export const dynamic = "force-dynamic";

interface SongsPageProps {
    searchParams: {
        q?: string;
        lang?: string;
        status?: string;
        page?: string;
    };
}

export default async function SongsPage({ searchParams }: SongsPageProps) {
    const page = parseInt(searchParams.page || "1", 10);
    const pageSize = 50;

    const [paginatedResult, locations, categories, settings] = await Promise.all([
        getSongsPaginated({
            query: searchParams.q || "",
            language: searchParams.lang || "ALL",
            status: searchParams.status || "ALL",
            page,
            pageSize
        }),
        prisma.storageLocation.findMany({ orderBy: { name: 'asc' } }),
        prisma.songCategory.findMany({ orderBy: { name: 'asc' } }),
        getSettings()
    ]);

    return (
        <SongsClient
            initialSongs={JSON.parse(JSON.stringify(paginatedResult.songs))}
            pagination={{
                total: paginatedResult.total,
                page: paginatedResult.page,
                pageSize: paginatedResult.pageSize,
                totalPages: paginatedResult.totalPages,
            }}
            locations={JSON.parse(JSON.stringify(locations))}
            categories={JSON.parse(JSON.stringify(categories))}
            settings={settings}
        />
    );
}
