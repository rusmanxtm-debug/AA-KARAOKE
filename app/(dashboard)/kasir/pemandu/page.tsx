import PemanduListClient from "./client";
import { getPemanduList, getPemanduCategories } from "@/app/actions/pemandu";

export const dynamic = "force-dynamic";

export default async function KasirPemanduPage() {
    const [pemanduList, categories] = await Promise.all([
        getPemanduList(),
        getPemanduCategories(),
    ]);

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-white mb-2">List Pemandu Lagu</h1>
                <p className="text-gray-400">Lihat status dan ketersediaan PL saat ini.</p>
            </div>
            
            <PemanduListClient
                initialPemandu={JSON.parse(JSON.stringify(pemanduList))}
                initialCategories={JSON.parse(JSON.stringify(categories))}
            />
        </div>
    );
}
