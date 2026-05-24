"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import VideoPlayer from "./VideoPlayer";

// ═══════════════════════════════════════════════════════════════════════════
// RoomClient — Professional Edition (Xiaomi TV Box)
// Designed for reliable Android TV Boxes with 2GB+ RAM.
//
// Features:
//   ✓ PromoVideo Background
//   ✓ Glassmorphism (backdrop-blur)
//   ✓ Beautiful Animations
//   ✓ Full-fledged Karaoke UI
// ═══════════════════════════════════════════════════════════════════════════

export default function RoomClient({
    roomId,
    initialRoom,
    initialSession,
    settings,
    detectedIp,
}: {
    roomId: string;
    initialRoom: any;
    initialSession: any;
    settings?: any;
    detectedIp?: string;
}) {
    const isActive = !!initialSession;
    const [timeLeftMinutes, setTimeLeftMinutes] = useState<number | null>(null);

    const router = useRouter();

    // ── Real-Time Sync socket connection for the entire Room Page ───────────
    useEffect(() => {
        const socketUrl = `http://${window.location.hostname}`;
        const socket = io(socketUrl, {
            transports: ['websocket', 'polling'],
            reconnectionAttempts: Infinity,
            reconnectionDelay: 3000,
        });

        socket.on('connect', () => {
            console.log("[RoomClient] Socket Connected");
            socket.emit('join-room', roomId);
        });

        const handleSessionEvent = (data: any) => {
            console.log("[RoomClient] Session/Room event received:", data);
            const incomingRoomId = typeof data === 'string' ? data : (data?.roomId || data?.id);
            if (!incomingRoomId || incomingRoomId === roomId) {
                console.log("[RoomClient] Sync event targets this room, refreshing Next.js routes!");
                router.refresh();
            }
        };

        socket.on('session-start', handleSessionEvent);
        socket.on('session-end', handleSessionEvent);
        socket.on('session-updated', handleSessionEvent);
        socket.on('room-update', handleSessionEvent);
        socket.on('room_updated', handleSessionEvent);

        return () => {
            socket.disconnect();
        };
    }, [roomId, router]);

    // ── Time remaining (only when session is active) ─────────────────────
    useEffect(() => {
        if (!initialSession) return;
        const calc = () => {
            const start = new Date(initialSession.startTime).getTime();
            const end = start + initialSession.duration * 60 * 60 * 1000;
            const left = Math.max(0, Math.floor((end - Date.now()) / 60000));
            setTimeLeftMinutes(left);
        };
        calc();
        const id = setInterval(calc, 30000); // Every 30s is enough
        return () => clearInterval(id);
    }, [initialSession]);

    // ── IDLE: No session ─────────────────────────────────────────────────
    if (!isActive) {
        const qrData = `http://${typeof window !== 'undefined' ? window.location.hostname : (detectedIp || '192.168.1.99')}/mobile/${roomId}?token=${initialRoom?.token || ''}`;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrData)}`;

        return (
            <div style={{
                width: '100vw', height: '100vh',
                backgroundColor: '#000',
                position: 'relative',
                overflow: 'hidden',
                color: '#fff', fontFamily: 'sans-serif',
            }}>
                <video src="/promo.mp4" autoPlay loop muted playsInline style={{
                    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5
                }} onError={(e) => (e.target as HTMLVideoElement).style.display = 'none'} />
                
                <div style={{
                    position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                    background: 'rgba(20, 20, 20, 0.75)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                    padding: '60px', borderRadius: '32px', border: '1px solid rgba(255,255,255,0.1)',
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                }}>
                    <div style={{ fontSize: 72, fontWeight: 900, background: 'linear-gradient(to right, #a855f7, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 16 }}>
                        {initialRoom.name}
                    </div>
                    <div style={{ fontSize: 24, color: '#ddd', marginBottom: 40, fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase' }}>
                        Available for Booking
                    </div>
                    <div style={{
                        backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 20
                    }}>
                        <img src={qrUrl} alt="QR" width={200} height={200} onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                        }} />
                    </div>
                    <div style={{ fontSize: 18, color: '#aaa', fontWeight: 600 }}>
                        Scan QR Code to Connect
                    </div>
                    <div style={{ fontSize: 13, color: '#666', marginTop: 12 }}>
                        {qrData.split('//')[1]?.split('?')[0] || ''}
                    </div>
                </div>
            </div>
        );
    }

    // ── EXPIRED: Time ran out ────────────────────────────────────────────
    if (timeLeftMinutes !== null && timeLeftMinutes <= 0) {
        return (
            <div style={{
                width: '100vw', height: '100vh',
                backgroundColor: '#1a0000',
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                color: '#fff', fontFamily: 'sans-serif',
            }}>
                <div style={{ fontSize: 72, marginBottom: 16 }}>⛔</div>
                <div style={{ fontSize: 42, fontWeight: 900, marginBottom: 12 }}>SESSION EXPIRED</div>
                <div style={{ fontSize: 18, color: '#999' }}>Please contact staff to extend your session.</div>
            </div>
        );
    }

    // ── ACTIVE: Playing ──────────────────────────────────────────────────
    return (
        <div style={{
            width: '100vw', height: '100vh',
            backgroundColor: '#000',
            position: 'relative',
            overflow: 'hidden',
        }}>
            {/* The Player — takes full screen */}
            <VideoPlayer 
                roomId={roomId} 
                onSessionUpdated={() => {
                    router.refresh();
                }} 
            />

            {/* Time Warning Banner (only last 15 minutes) */}
            {timeLeftMinutes !== null && timeLeftMinutes <= 15 && (
                <div style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0,
                    zIndex: 100,
                    backgroundColor: '#dc2626',
                    color: '#fff',
                    textAlign: 'center',
                    padding: '8px 0',
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: 2,
                    fontFamily: 'monospace',
                }}>
                    ⚠ SESSION ENDING: {timeLeftMinutes} MIN LEFT
                </div>
            )}

            {/* Room badge (top-right, tiny, solid bg) */}
            <div style={{
                position: 'absolute',
                top: 16, right: 16,
                zIndex: 50,
                backgroundColor: 'rgba(0,0,0,0.6)',
                padding: '8px 14px',
                borderRadius: 12,
                textAlign: 'right',
                pointerEvents: 'none',
            }}>
                <div style={{ fontSize: 10, color: '#666', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2 }}>
                    Room
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, color: '#fff' }}>
                    {initialRoom.name}
                </div>
                {timeLeftMinutes !== null && timeLeftMinutes > 15 && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#22c55e', fontFamily: 'monospace', marginTop: 2 }}>
                        {timeLeftMinutes > 60 ? `${Math.floor(timeLeftMinutes / 60)}h ${timeLeftMinutes % 60}m` : `${timeLeftMinutes}m`}
                    </div>
                )}
            </div>
        </div>
    );
}
