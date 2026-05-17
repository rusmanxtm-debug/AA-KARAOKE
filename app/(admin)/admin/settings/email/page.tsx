
import { getSettings } from "@/app/actions/settings";
import EmailSettingsClient from "./client";

export default async function EmailSettingsPage() {
    const settings = await getSettings();

    return <EmailSettingsClient
        initialSettings={settings}
    />;
}
