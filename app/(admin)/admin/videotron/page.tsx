import { getVideotronAdminData } from "@/app/actions/videotron";
import VideotronSettingsClient from "./client";

export const dynamic = "force-dynamic";

export default async function VideotronAdminPage() {
    const data = await getVideotronAdminData();

    return (
        <div className="max-w-4xl mx-auto">
            <header className="mb-8">
                <h2 className="text-3xl font-bold text-white uppercase tracking-wide">Pengaturan Videotron</h2>
                <p className="text-gray-400 mt-1">Konfigurasi batas harga minimal dan pemetaan produk penampung saweran</p>
            </header>

            <VideotronSettingsClient initialData={data} />
        </div>
    );
}
