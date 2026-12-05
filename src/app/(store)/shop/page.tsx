import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { listProducts } from "@/lib/repo";
import { ShopHero } from "@/components/store/shop-hero";
import { ShopPromises, ShopView } from "@/components/store/shop-view";

export const metadata: Metadata = {
  title: "Gear for Every Adventure",
  description:
    "Shop trail-tested backpacks, tents, footwear and camp gear at Hiking Camel. Delivered across Egypt with cash on delivery or InstaPay.",
};

export default async function ShopPage() {
  const [user, products] = await Promise.all([getSessionUser(), Promise.resolve(listProducts({ activeOnly: true }))]);
  const featured =
    products.find((product) => product.stock > 0 && product.imageUrl.startsWith("/products/")) ??
    products[0] ??
    null;

  return (
    <>
      <ShopHero featured={featured} userName={user?.name ?? ""} />
      <ShopView products={products} />
      <ShopPromises />
    </>
  );
}
