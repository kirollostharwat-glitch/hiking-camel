/**
 * Custom image loader for Cloudflare R2 storage.
 * Used by Next.js Image component when using custom loader.
 */

export default function cloudflareImageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  // If src is already a full URL, return as-is
  if (src.startsWith("http://") || src.startsWith("https://")) {
    return src;
  }

  // For local development
  if (process.env.NODE_ENV === "development") {
    return src;
  }

  // In production, images are served via Cloudflare R2 through a Worker route
  // The Worker handles resizing via Cloudflare Images or serves directly
  const params = new URLSearchParams();
  if (width) params.set("w", String(width));
  if (quality) params.set("q", String(quality));

  // Images are served from /api/product-images/:filename
  // The Worker will handle the request and serve from R2
  return `${src}?${params.toString()}`;
}