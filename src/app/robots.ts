import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = new URL(process.env.APP_URL || "http://localhost:3000");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/orders", "/checkout", "/cart", "/api/"],
      },
    ],
    sitemap: new URL("/sitemap.xml", base).toString(),
    host: base.origin,
  };
}
