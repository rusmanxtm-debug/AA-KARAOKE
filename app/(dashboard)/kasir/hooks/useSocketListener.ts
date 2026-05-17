import { useEffect } from "react";
import { useRouter } from "next/navigation";
// We don't import socket.io-client statically to avoid build issues if it's not used everywhere, but here it's fine.
// The original code used dynamic import. We will stick to dynamic import for safety.

export function useSocketListener() {
    const router = useRouter();

    const playSound = (src: string, type: 'call' | 'order') => {
        // Fallback URLs if src is not reachable or not provided
        const fallbacks = {
            call: "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3", // Bell
            order: "https://assets.mixkit.co/active_storage/sfx/571/571-preview.mp3" // Digital Beep
        };
        
        const audioUrl = src.startsWith('http') || src.startsWith('/') ? src : fallbacks[type];
        const audio = new Audio(audioUrl);
        
        audio.play().catch(e => {
            console.warn(`[Socket] Audio play failed for ${type}. Trying fallback...`, e);
            if (audioUrl !== fallbacks[type]) {
                new Audio(fallbacks[type]).play().catch(err => console.error("[Socket] Fallback audio also failed:", err));
            }
        });
    };

    useEffect(() => {
        let socket: any;
        let isMounted = true;

        const initSocket = async () => {
            try {
                const { io } = await import("socket.io-client");
                const currentPort = window.location.port;
                const socketPort = currentPort === '3000' ? '3001' : currentPort;
                const socketUrl = socketPort ? `http://${window.location.hostname}:${socketPort}` : `http://${window.location.hostname}`;
                console.log("[Cashier] Connecting to socket at:", socketUrl);
                socket = io(socketUrl, {
                    reconnectionAttempts: 10,
                    reconnectionDelay: 1000,
                });

                if (!isMounted) return;

                socket.on("connect", () => {
                    console.log("[Cashier] Connected to socket server successfully");
                });

                socket.on("connect_error", (err: any) => {
                    console.error("[Cashier] Socket connection error:", err);
                });

                socket.on("new-order", (data: any) => {
                    console.log("[Cashier] NEW ORDER RECEIVED", data);
                    router.refresh();
                    playSound('https://assets.mixkit.co/active_storage/sfx/571/571-preview.mp3', 'order');
                });

                socket.on("call-staff", (data: any) => {
                    console.log("[Cashier] STAFF CALL RECEIVED", data);
                    router.refresh();
                    if (data.calling) {
                        playSound('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3', 'call');
                    }
                });

                socket.on("order-update", () => {
                    console.log("[Cashier] Order update received");
                    router.refresh();
                });

                socket.on("room-update", () => {
                    console.log("[Cashier] Room updated");
                    router.refresh();
                });

                // Support legacy events
                socket.on("room_updated", () => {
                    console.log("[Cashier] Room updated (legacy event)");
                    router.refresh();
                });
            } catch (e) {
                console.error("Socket Init Error:", e);
            }
        };

        if (typeof window !== 'undefined') {
            initSocket();
        }

        return () => {
            isMounted = false;
            if (socket) socket.disconnect();
        }
    }, [router]);
}
