import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
    function middleware(req) {
        const token = req.nextauth.token
        const path = req.nextUrl.pathname

        // Helper to check role
        const role = token?.role;
        const perms = token?.permissions as any;

        // console.log(`[Middleware] Path: ${path}, Role: '${role}', Perms: ${JSON.stringify(perms)}`);

        // Admin routes protection
        if (path.startsWith("/admin")) {
            // Check granular permission first, fall back to legacy role string
            const roleStr = typeof role === 'string' ? role.toUpperCase() : '';
            const hasAccess = perms?.accessAdmin ||
                roleStr === "SUPER_ADMIN" ||
                roleStr === "ADMIN";

            if (!hasAccess) {
                return NextResponse.redirect(new URL("/unauthorized", req.url))
            }
        }

        // Cashier routes protection
        if (path.startsWith("/kasir")) {
            if (!token) {
                return NextResponse.redirect(new URL("/login", req.url))
            }

            // Check granular permission first, fall back to legacy role string
            const roleStr = typeof role === 'string' ? role.toUpperCase() : '';
            const hasAccess = perms?.accessCashier ||
                roleStr === "SUPER_ADMIN" ||
                roleStr === "KASIR" ||
                roleStr === "CASHIER";

            if (!hasAccess) {
                // If Admin tries to access cashier, redirect to admin dashboard
                if (perms?.accessAdmin || role === "ADMIN") {
                    return NextResponse.redirect(new URL("/admin", req.url));
                }
                return NextResponse.redirect(new URL(`/unauthorized?role=${role}`, req.url));
            }
        }
        // Station Protection
        if (path.startsWith("/station")) {
            if (path === "/station/login") return NextResponse.next();

            if (!token) {
                return NextResponse.redirect(new URL("/station/login", req.url))
            }
            // Optional: Check if user has permission to use station? 
            // For now, any logged in user (with PIN) can use it.
        }
    },
    {
        callbacks: {
            authorized: ({ token, req }) => {
                // Allow unauthenticated access to station login page to prevent redirect loops
                if (req.nextUrl.pathname.startsWith("/station/login")) return true;

                // For other station routes, we let the middleware function handle the specific check
                // but we must return true here to bypass the generic "signIn" redirect
                if (req.nextUrl.pathname.startsWith("/station")) return true;

                // For all other protected routes, require token
                return !!token;
            }
        },
        pages: {
            signIn: "/login",
        }
    }
)

export const config = { matcher: ["/admin/:path*", "/kasir/:path*", "/settings/:path*", "/station/:path*"] }
