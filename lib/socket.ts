export async function broadcast(event: string, data: any) {
    try {
        await fetch('http://127.0.0.1:3001/trigger', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event, data })
        });
    } catch (e) {
        // Silently fail if socket server is down, so main app doesn't crash
        console.warn(`[Socket] Failed to broadcast event ${event}: Is socket-server running?`);
    }
}
