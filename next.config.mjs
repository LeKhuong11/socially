import createNextIntlPlugin from 'next-intl/plugin';
 
const withNextIntl = createNextIntlPlugin();
 
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  async rewrites() {
    const realtimeOrigin = process.env.REALTIME_INTERNAL_ORIGIN ?? "http://127.0.0.1:4000";

    return [{
      source: "/api/realtime/:path*",
      destination: `${realtimeOrigin}/api/realtime/:path*`,
    }];
  },
};
 
export default withNextIntl(nextConfig);
