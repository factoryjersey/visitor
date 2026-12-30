import type { NextConfig } from 'next';

const config: NextConfig = {
  // Postgres is only ever reached from the server.
  serverExternalPackages: ['postgres'],
  // A listing's picture comes through a server action; the browser scales it first, but leave room.
  experimental: { serverActions: { bodySizeLimit: '9mb' } },
  // One address, guide.je. server.mjs sends the old visitor.je and the www. spellings there.
  async redirects() {
    return [
      // Railway's own address, from old links and Supabase's Site URL: on to guide.je, query and all.
      { source: '/:path*', has: [{ type: 'host', value: 'visitor-production-bdb2.up.railway.app' }], destination: 'https://guide.je/:path*', permanent: false },
      // The logo's old file names, which other sites and search engines may hold.
      { source: '/visitor-logo.svg', destination: '/guide-logo.svg', permanent: true },
      { source: '/visitor-logo-grey.svg', destination: '/guide-logo-grey.svg', permanent: true },
    ];
  },
};

export default config;
