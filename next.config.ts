import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const isCloudflare = process.env.CLOUDFLARE_DEPLOY === "true";
const hasGA = !!process.env.NEXT_PUBLIC_GA_ID;
const hasMetaPixel = !!process.env.NEXT_PUBLIC_META_PIXEL_ID;

/**
 * A pragmatic, deployment-safe CSP. Next.js injects a small amount of inline
 * bootstrap script, so script-src needs 'unsafe-inline' unless a nonce pipeline
 * is added. All other directives are locked down.
 */
const buildCSP = () => {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'", // Next.js inline bootstrap
    hasGA ? "https://www.googletagmanager.com" : "",
    hasMetaPixel ? "https://connect.facebook.net" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const connectSrc = [
    "'self'",
    hasGA ? "https://www.google-analytics.com https://region1.google-analytics.com" : "",
    hasMetaPixel ? "https://www.facebook.com https://connect.facebook.net" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    hasGA ? "https://www.google-analytics.com https://region1.google-analytics.com" : "",
    hasMetaPixel ? "https://www.facebook.com" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const frameSrc = hasMetaPixel ? "https://www.facebook.com" : "'none'";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src ${imgSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
};

const csp = buildCSP();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // Cloudflare Pages doesn't need standalone output
  // output: isCloudflare ? undefined : "standalone",

  // External packages for Node.js runtime (local dev only)
  serverExternalPackages: isCloudflare ? [] : ["node:sqlite", "exceljs", "nodemailer"],

  // Image optimization for Cloudflare R2
  images: {
    unoptimized: true, // We handle optimization via Cloudflare Images/R2 Worker
    loader: isCloudflare ? "custom" : "default",
    loaderFile: isCloudflare ? "./image-loader.ts" : undefined,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.r2.cloudflarestorage.com",
      },
      {
        protocol: "https",
        hostname: "**.cloudflareimages.com",
      },
    ],
  },

  allowedDevOrigins: ["192.168.1.16"],

  async headers() {
    const hsts = isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
          ...hsts,
        ],
      },
      {
        source: "/api/receipts/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },

  // Experimental features for Cloudflare
  experimental: {
    // Enable server actions
    serverActions: {
      bodySizeLimit: "2mb",
    },
    // Optimize for edge runtime
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;