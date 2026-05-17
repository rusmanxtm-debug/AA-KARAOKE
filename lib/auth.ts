import { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import prisma from "@/lib/prisma"
import { compare } from "bcryptjs"

// Helper to build permissions object from a Role record
function buildPermissions(role: any) {
    if (!role) return null;
    return {
        accessAdmin:        role.accessAdmin,
        accessCashier:      role.accessCashier,
        canManageUsers:     role.canManageUsers,
        canManageRoles:     role.canManageRoles,
        canManageInventory: role.canManageInventory,
        canManageRooms:     role.canManageRooms,
        canViewReports:     role.canViewReports,
        canManageSettings:  role.canManageSettings,
    };
}

// SUPER_ADMIN fallback permissions
const SUPER_ADMIN_PERMISSIONS = {
    accessAdmin:        true,
    accessCashier:      true,
    canManageUsers:     true,
    canManageRoles:     true,
    canManageInventory: true,
    canManageRooms:     true,
    canViewReports:     true,
    canManageSettings:  true,
};

export const authOptions: NextAuthOptions = {
    // Configure cookies to support IP-based access (HTTP)
    cookies: {
        sessionToken: {
            name: `next-auth.session-token`,
            options: {
                httpOnly: true,
                sameSite: 'lax',
                path: '/',
                // Only use secure cookies if we are strictly on HTTPS
                secure: process.env.NODE_ENV === 'production' && process.env.NEXTAUTH_URL?.startsWith("https://"),
            },
        },
    },
    session: {
        strategy: "jwt",
        maxAge:    8 * 60 * 60, // 8 hours (1 full work shift)
        updateAge: 30 * 60,     // Only write updated token to cookie every 30 min
    },
    pages: {
        signIn: "/login",
    },
    providers: [
        // Username/Password Provider
        CredentialsProvider({
            id: "credentials",
            name: "Credentials",
            credentials: {
                username: { label: "Username", type: "text" },
                password: { label: "Password", type: "password" }
            },
            async authorize(credentials) {
                if (!credentials?.username || !credentials?.password) {
                    return null
                }
                const user = await prisma.user.findUnique({
                    where: { username: credentials.username },
                    include: { userRole: true }
                })
                if (!user) return null
                const isPasswordValid = await compare(credentials.password, user.password)
                if (!isPasswordValid) return null

                return {
                    id: user.id,
                    name: user.name,
                    username: user.username,
                    role: user.role,
                    permissions: user.userRole ? {
                        accessAdmin: user.userRole.accessAdmin,
                        accessCashier: user.userRole.accessCashier,
                        canManageUsers: user.userRole.canManageUsers,
                        canManageRoles: user.userRole.canManageRoles,
                        canManageInventory: user.userRole.canManageInventory,
                        canManageRooms: user.userRole.canManageRooms,
                        canViewReports: user.userRole.canViewReports,
                        canManageSettings: user.userRole.canManageSettings
                    } : null,
                    branchId: user.branchId,
                    warehouseId: user.warehouseId
                }
            }
        }),
        // PIN Provider for Station
        CredentialsProvider({
            id: "pin-login",
            name: "Station PIN",
            credentials: {
                pin: { label: "PIN", type: "text" }
            },
            async authorize(credentials) {
                if (!credentials?.pin) return null;

                const user = await prisma.user.findUnique({
                    where: { pin: credentials.pin },
                    include: { userRole: true }
                });

                if (!user) return null;

                return {
                    id: user.id,
                    name: user.name,
                    username: user.username,
                    role: user.role,
                    permissions: buildPermissions(user.userRole) ??
                        (user.role === 'SUPER_ADMIN' ? SUPER_ADMIN_PERMISSIONS : null),
                    branchId: user.branchId,
                    warehouseId: user.warehouseId
                }
            }
        })
    ],
    callbacks: {
        async jwt({ token, user, trigger }) {
            // On initial sign-in, populate token with user data from DB
            if (user) {
                token.role        = (user as any).role
                token.username    = (user as any).username
                token.sub         = user.id
                token.permissions = (user as any).permissions
                token.branchId    = (user as any).branchId
                token.warehouseId = (user as any).warehouseId
                // Store when token was last refreshed from DB
                token.lastRefreshedAt = Date.now()
            }

            // Refresh from DB when explicitly triggered (e.g. after role change)
            // or when the token is older than 30 minutes
            const REFRESH_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes
            const shouldRefresh = trigger === 'update' ||
                !token.lastRefreshedAt ||
                (Date.now() - (token.lastRefreshedAt as number) > REFRESH_INTERVAL_MS)

            if (token.sub && shouldRefresh) {
                try {
                    const freshUser = await prisma.user.findUnique({
                        where: { id: token.sub },
                        include: { userRole: true }
                    });

                    if (freshUser) {
                        token.role        = freshUser.role;
                        token.branchId    = freshUser.branchId;
                        token.warehouseId = freshUser.warehouseId;
                        token.permissions = buildPermissions(freshUser.userRole) ??
                            (freshUser.role === 'SUPER_ADMIN' ? SUPER_ADMIN_PERMISSIONS : null);
                        token.lastRefreshedAt = Date.now()
                    }
                } catch (e) {
                    console.error('[Auth] JWT DB refresh failed:', e)
                    // Do NOT throw — keep using existing token data
                }
            }

            return token
        },
        async session({ session, token }) {
            if (token) {
                (session.user as any).role = token.role;
                (session.user as any).username = token.username;
                (session.user as any).id = token.sub;
                (session.user as any).permissions = token.permissions;
                (session.user as any).branchId = token.branchId;
                (session.user as any).warehouseId = token.warehouseId;
            }
            return session
        }
    }
}
