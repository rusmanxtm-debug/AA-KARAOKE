import { getMembers } from "@/app/actions/members";
import MembersClient from "./client";

export const dynamic = 'force-dynamic';

export default async function MembersPage() {
    const members = await getMembers();
    return <MembersClient initialMembers={JSON.parse(JSON.stringify(members))} />;
}
