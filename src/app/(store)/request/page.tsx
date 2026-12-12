import type { Metadata } from "next";
import { listProducts, getSettings } from "@/lib/repo";
import { PreOrderRequestPage } from "@/components/store/preorder-request";

export const metadata: Metadata = { title: "Pre-order & Custom Gear Request" };

export default async function RequestPage() {
  const products = await listProducts({ activeOnly: true });
  const settings = await getSettings();

  return (
    <main className="min-h-screen bg-cream pt-16 pb-12">
      <div className="mx-auto max-w-3xl px-4">
        <PreOrderRequestPage products={products} />
      </div>
    </main>
  );
}