import Link from "next/link";
import { QrCode, ArrowLeft } from "lucide-react";

export default function MobileLanding() {
    return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
            <div className="w-24 h-24 bg-pink-500/10 rounded-full flex items-center justify-center mb-6 animate-pulse">
                <QrCode size={48} className="text-pink-500" />
            </div>

            <h1 className="text-3xl font-bold mb-4">Connect to Room</h1>
            <p className="text-gray-400 max-w-sm mb-8">
                Please scan the QR Code displayed on the TV screen in your karaoke room to connect.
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
