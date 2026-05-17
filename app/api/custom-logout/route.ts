import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
    // Delete the session token cookie
    // Note: Cookie name might vary if secure. 'next-auth.session-token' is standard for HTTP/Lax.
    // For HTTPS it might be '__Secure-next-auth.session-token'.
    // We try deleting both to be safe.

    cookies().delete({
        name: "next-auth.session-token",
        path: "/",
    });
    cookies().delete({
        name: "__Secure-next-auth.session-token",
        path: "/",
        secure: true,
    });

    // Also delete CSRF token just in case
    cookies().delete({
        name: "next-auth.csrf-token",
        path: "/",
    });
    cookies().delete({
        name: "__Host-next-auth.csrf-token",
        path: "/",
        secure: true,
    });

    return NextResponse.json({ success: true });
}
