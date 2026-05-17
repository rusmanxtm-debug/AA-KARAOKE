import prisma from "@/lib/prisma";
import BranchConfigClient from "./client";
import { getBranchSettings, getBranchProductPrices } from "@/app/actions/organization";
import { notFound } from "next/navigation";

export default async function BranchConfigPage({ params }: { params: { id: string } }) {
    const branchId = parseInt(params.id);
    if (isNaN(branchId)) return notFound();

    // 1. Check if branch exists
    const branch = await prisma.branch.findUnique({
        where: { id: branchId }
    });
    
    if (!branch) return notFound();

    // 2. Fetch specific configurations
    const initialSettings = await getBranchSettings(branchId);
    const branchPrices = await getBranchProductPrices(branchId);
    
    // 3. Fetch all base products
    const products = await prisma.product.findMany({
        where: { deletedAt: null },
        orderBy: [{ category: "asc" }, { name: "asc" }]
    });

    return (
        <main className="p-8">
            <BranchConfigClient 
                branch={branch}
                initialSettings={initialSettings}
                branchPrices={branchPrices}
                products={products}
            />
        </main>
    );
}
