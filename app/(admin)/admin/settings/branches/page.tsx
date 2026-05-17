
import { getBranches } from "@/app/actions/organization";
import BranchesClient from "./client";

export default async function BranchesManagementPage() {
    const branches = await getBranches();

    return <BranchesClient
        initialBranches={branches}
    />;
}
