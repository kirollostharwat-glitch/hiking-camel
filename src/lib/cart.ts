import { localizedTitle } from "./format";
import type { CartSnapshotItem, Language, Product } from "./types";

export type ResolvedCartItem = {
  productId: string;
  titleEn: string;
  titleAr: string;
  imageUrl: string;
  priceCents: number;
  stock: number;
  quantity: number;
  available: boolean;
};

export function resolveCartItems(
  items: CartSnapshotItem[],
  products: Product[],
  language: Language,
): ResolvedCartItem[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  return items.map((item) => {
    const product = byId.get(item.productId);
    if (!product || !product.active) {
      return {
        ...item,
        available: false,
        stock: 0,
      };
    }
    return {
      productId: item.productId,
      titleEn: product.titleEn,
      titleAr: product.titleAr,
      imageUrl: product.imageUrl,
      priceCents: product.priceCents,
      stock: product.stock,
      quantity: item.quantity,
      available: product.stock > 0,
    };
  });
}

export function cartSubtotal(items: ResolvedCartItem[]): number {
  return items.reduce(
    (sum, item) => (item.available ? sum + item.priceCents * item.quantity : sum),
    0,
  );
}

export function resolvedTitle(item: ResolvedCartItem, language: Language): string {
  return localizedTitle(item, language);
}
