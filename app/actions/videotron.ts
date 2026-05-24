"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { updateSettings, getSettings, getServerLocalIp } from "./settings";
import { logActivity } from "./audit";

export async function getVideotronAdminData() {
    const settings = await getSettings();
    const localIp = await getServerLocalIp();
    
    // Pilihan koneksi penyiaran output
    const connectionType = settings.videotron_connection_type || "WEBPAGE";
    const oscHost = settings.videotron_osc_host || "127.0.0.1";
    const oscPort = parseInt(settings.videotron_osc_port || "7000", 10);
    const publicUrl = settings.videotron_public_url || "";

    // Variasi batas minimal per tipe media
    const minTipRunning = parseInt(settings.videotron_min_tip_running || "50000", 10);
    const minTipText = parseInt(settings.videotron_min_tip_text || "100000", 10);
    const minTipImage = parseInt(settings.videotron_min_tip_image || "150000", 10);
    const minTipVideo = parseInt(settings.videotron_min_tip_video || "300000", 10);
    
    const productId = settings.videotron_product_id ? parseInt(settings.videotron_product_id, 10) : null;

    // Daftar template ucapan tamu
    let templates: string[] = [
        "Selamat Ulang Tahun, makin sukses, sehat, dan berkah selalu! 🎉",
        "Selamat menikmati kehangatan dan keseruan malam akhir pekan bersama kami! 🥂",
        "Happy Anniversary! Semoga langgeng, romantis, dan bahagia terus! ❤️"
    ];

    if (settings.videotron_msg_templates) {
        try {
            templates = JSON.parse(settings.videotron_msg_templates);
        } catch (e) {}
    }

    // Daftar template pengumuman internal operator
    let operatorTemplates: string[] = [
        "🚗 Parkir Mobil: Panggilan kepada pemilik kendaraan untuk merapat ke area parkir.",
        "✨ Sambutan Malam: Selamat menikmati hidangan dan hiburan malam eksklusif bersama kami.",
        "🎶 Live Performance: Sesi Live DJ / Special Performance akan segera dimulai sesaat lagi!",
        "🚫 Aturan Makanan: PERHATIAN Dilarang keras membawa makanan atau minuman dari luar area.",
        "🎂 Ulang Tahun VIP: Selamat Ulang Tahun kepada tamu VIP yang merayakan malam ini. Sukses selalu!"
    ];

    if (settings.videotron_operator_templates) {
        try {
            operatorTemplates = JSON.parse(settings.videotron_operator_templates);
        } catch (e) {}
    }

    const products = await prisma.product.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, price: true, category: true, isService: true },
        orderBy: { name: "asc" }
    });

    const activeRooms = await prisma.room.findMany({
        select: { id: true, name: true, type: true, token: true },
        orderBy: { id: "asc" }
    });

    return {
        localIp,
        publicUrl,
        connectionType,
        oscHost,
        oscPort,
        minTipRunning,
        minTipText,
        minTipImage,
        minTipVideo,
        productId,
        templates,
        operatorTemplates,
        products,
        activeRooms
    };
}

export async function saveVideotronAdminData(
    payload: {
        connectionType: string;
        oscHost: string;
        oscPort: number;
        minTipRunning: number;
        minTipText: number;
        minTipImage: number;
        minTipVideo: number;
        productId: number | null;
        templates: string[];
        operatorTemplates: string[];
        publicUrl?: string;
    }
) {
    const updatePayload: Record<string, string> = {
        videotron_connection_type: payload.connectionType,
        videotron_osc_host: payload.oscHost,
        videotron_osc_port: String(payload.oscPort),
        videotron_min_tip_running: String(payload.minTipRunning),
        videotron_min_tip_text: String(payload.minTipText),
        videotron_min_tip_image: String(payload.minTipImage),
        videotron_min_tip_video: String(payload.minTipVideo),
        videotron_msg_templates: JSON.stringify(payload.templates),
        videotron_operator_templates: JSON.stringify(payload.operatorTemplates),
        videotron_public_url: payload.publicUrl || ""
    };

    if (payload.productId) {
        updatePayload.videotron_product_id = String(payload.productId);
    } else {
        updatePayload.videotron_product_id = "";
    }

    await updateSettings(updatePayload);
    await logActivity("UPDATE_VIDEOTRON_CONFIG", "Memperbarui konfigurasi metode koneksi, tarif media, dan templat pesan", updatePayload);
    
    revalidatePath("/admin/videotron");
    revalidatePath("/admin/settings");
    return { success: true };
}
