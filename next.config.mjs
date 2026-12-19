const nextConfig = {
  ...(process.env.VERCEL ? {} : { output: 'export' }),
  env: { NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ||
    (process.env.VERCEL && process.env.MONGODB_URI ? '/api' : '') },
  trailingSlash: !process.env.VERCEL,
  images: { unoptimized: true },
  devIndicators: false,
};
export default nextConfig;
