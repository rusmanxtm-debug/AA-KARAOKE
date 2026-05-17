import { getSettings } from "@/app/actions/settings";
import SettingsClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
    const settings = await getSettings();

    return (
        <div className="max-w-4xl mx-auto">
            <header className="mb-10">
                <h2 className="text-3xl font-bold text-white">Admin Settings</h2>
                <p className="text-gray-400">Global system configuration</p>
            </header>

            <SettingsClient initialSettings={settings} />
        </div>
    );
}
