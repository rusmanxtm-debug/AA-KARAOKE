import Link from "next/link";
import { Monitor, ArrowLeft } from "lucide-react";

export default function RoomLanding() {
    return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
            <div className="w-24 h-24 bg-cyan-500/10 rounded-full flex items-center justify-center mb-6">
                <Monitor size={48} className="text-cyan-500" />
            </div>

            <h1 className="text-3xl font-bold mb-4">Room Display</h1>
            <p className="text-gray-400 max-w-sm mb-8">
                This interface is for the TV Display. <br />
                Please launch this from the <strong>Cashier Dashboard</strong> or append the Room ID to the URL (e.g. /room/101).
            </p>

            <Link
                href="/"
                className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
            >
                <ArrowLeft size={20} />
                Back to Home
            </Link>
        </div>
    );
}
