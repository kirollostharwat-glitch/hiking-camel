import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { listProducts } from "@/lib/repo";
import { ProductsManager } from "@/components/admin/products-manager";

export const metadata: Metadata = { title: "Products" };
export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  await requirePageAdmin();
  return <ProductsManager initialProducts={await listProducts()} />;
}
