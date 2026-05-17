import { redirect } from "next/navigation";

export default async function MobilePage({ params, searchParams }: { params: { id: string }, searchParams: { token?: string } }) {
    const roomId = decodeURIComponent(params.id);
    const token = searchParams.token || "";
    redirect(`/tv/controller.html?room=${roomId}${token ? '&token=' + token : ''}`);
}


