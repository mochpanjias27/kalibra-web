/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config, { isServer }) => {
    // javascript-lp-solver memuat modul Node opsional (lpsolve eksternal) yang tidak dipakai di peramban
    if (!isServer) {
      config.resolve.fallback = { ...(config.resolve.fallback || {}), fs: false, child_process: false, path: false };
    }
    return config;
  },
};
export default nextConfig;
