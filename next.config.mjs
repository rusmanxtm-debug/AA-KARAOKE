/** @type {import('next').NextConfig} */
const nextConfig = {
    // TypeScript is checked — errors will block builds
    // ESLint is disabled during build: eslint-config-next@16 requires ESLint 9,
    // but the project uses ESLint 8. Run `npx eslint .` separately after upgrading.
    eslint: { ignoreDuringBuilds: true },
    // typescript: { ignoreBuildErrors: true },

    poweredByHeader: false, // Hide "X-Powered-By: Next.js" header for security
    compress: true,         // Enable gzip/brotli compression

    experimental: {
        serverActions: {
            allowedOrigins: [
                "192.168.1.99:3000",
                "192.168.1.99",
                "localhost:3000",
                "localhost",
            ]
        }
    },

    // Security headers for all responses
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    { key: 'X-Content-Type-Options',  value: 'nosniff' },
                    { key: 'X-Frame-Options',          value: 'SAMEORIGIN' },
                    { key: 'X-XSS-Protection',         value: '1; mode=block' },
                    { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
                ],
            },
        ]
    },

    async redirects() {
        return [
            {
                source: '/tv',
                destination: '/tv/index.html',
                permanent: true,
            },
        ]
    },
    async rewrites() {
        return [
            {
                source: '/tv/:roomCode',
                destination: '/tv/index.html',
            },
        ]
    }
};

export default nextConfig;
