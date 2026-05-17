import { getUsers } from "@/app/actions/users";
import { getRoles } from "@/app/actions/roles";
import { getBranches, getWarehouses } from "@/app/actions/organization";
import UsersManagementClient from "./client";

export default async function UsersManagementPage() {
    const users = await getUsers();
    const roles = await getRoles();
    const branches = await getBranches();
    const warehouses = await getWarehouses();

    return <UsersManagementClient
        initialUsers={JSON.parse(JSON.stringify(users))}
        availableRoles={JSON.parse(JSON.stringify(roles))}
        branches={branches}
        warehouses={warehouses}
    />;
}
