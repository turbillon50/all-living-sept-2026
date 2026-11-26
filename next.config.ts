import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: false,
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [390, 430, 640, 768, 1024, 1280, 1440, 1920],
    // Avatares de Clerk (perfil, proveedor). Todo lo demás es local en /public.
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "images.clerk.dev" },
      { protocol: "https", hostname: "s1.ticketm.net" },
      { protocol: "https", hostname: "s1.ticketmaster.com" },
      // Fotos de hoteles que entrega Duffel Stays (Booking y Agoda) y logos de Reloadly.
      { protocol: "https", hostname: "*.bstatic.com" },
      { protocol: "https", hostname: "*.agoda.net" },
      { protocol: "https", hostname: "cdn.reloadly.com" },
      { protocol: "https", hostname: "*.amazonaws.com" },
      // Fotos de experiencias de Viator.
      { protocol: "https", hostname: "media-cdn.tripadvisor.com" },
    ],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
      ],
    },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;
