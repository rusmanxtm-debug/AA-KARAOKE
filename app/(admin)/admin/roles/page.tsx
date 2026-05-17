import { getRoles } from "@/app/actions/roles";
import RolesManagementClient from "./client";

export default async function RolesManagementPage() {
    const roles = await getRoles();
    return <RolesManagementClient initialRoles={JSON.parse(JSON.stringify(roles))} />;
}
