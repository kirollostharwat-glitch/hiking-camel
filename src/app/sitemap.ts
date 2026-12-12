import type { MetadataRoute } from "next";
import { listProducts } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = new URL(process.env.APP_URL || "http://localhost:3000");
  const products = await listProducts({ activeOnly: true });

  return [
    {
      url: new URL("/shop", base).toString(),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...products.map((product) => ({
      url: new URL(`/shop/${encodeURIComponent(product.id)}`, base).toString(),
      lastModified: new Date(product.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
