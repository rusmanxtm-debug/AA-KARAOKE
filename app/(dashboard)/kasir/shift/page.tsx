import { getActiveShift, getShiftHistory } from "@/app/actions/shift";
import { getSettings } from "@/app/actions/settings";
import ShiftClient from "./client";
import { getCurrentUser } from "@/lib/session-helper";

export default async function ShiftPage() {
    const activeShift = await getActiveShift();
    const history = await getShiftHistory();
    const settings = await getSettings();
    const user = await getCurrentUser();

    return (
        <ShiftClient
            activeShift={JSON.parse(JSON.stringify(activeShift))}
            history={JSON.parse(JSON.stringify(history))}
            initialSettings={settings}
            userName={user.name || "Unknown Staff"}
        />
    );
}
