import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, getSettings, listProducts } from "@/lib/repo";
import { localizedTitle } from "@/lib/format";
import { ProductDetail } from "@/components/store/product-detail";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(decodeURIComponent(slug));
  if (!product) return { title: "Gear not found" };
  const description =
    product.descriptionEn.slice(0, 155) || "Trail-tested hiking gear from Hiking Camel.";
  return {
    title: product.titleEn,
    description,
    openGraph: {
      title: `${product.titleEn} · Hiking Camel`,
      description,
      images: [{ url: product.imageUrl, alt: product.titleEn }],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const id = decodeURIComponent(slug);
  const product = await getProduct(id);
  if (!product || !product.active) notFound();

  const settings = await getSettings();
  const related = (await listProducts({ activeOnly: true }))
    .filter((item) => item.id !== product.id && item.stock > 0)
    .sort((a, b) => {
      const aMatch = a.category === product.category ? 0 : 1;
      const bMatch = b.category === product.category ? 0 : 1;
      return aMatch - bMatch;
    })
    .slice(0, 4);

  return (
    <>
      <ProductDetail product={product} related={related} settings={settings} />
      <span className="sr-only">{localizedTitle(product, "en")}</span>
    </>
  );
}
