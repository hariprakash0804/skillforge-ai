/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@skillforge/shared-types'],
  async rewrites() {
    // Optional server-side same-site API proxy (e.g., set API_PROXY_TARGET to the Render API
    // origin on Vercel and NEXT_PUBLIC_API_URL=/api/v1 so refresh cookies stay first-party).
    const proxyTarget = process.env.API_PROXY_TARGET?.trim().replace(/\/+$/, '');
    if (!proxyTarget) {
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${proxyTarget}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
