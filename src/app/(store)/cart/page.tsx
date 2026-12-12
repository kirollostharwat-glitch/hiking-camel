import type { Metadata } from "next";
import { listProducts, getSettings, listShippingZones } from "@/lib/repo";
import { CartView } from "@/components/store/cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  const products = await listProducts({ activeOnly: true });
  const settings = await getSettings();
  const zones = await listShippingZones({ activeOnly: true });
  return (
    <CartView
      products={products}
      shippingFeeCents={settings.shippingFeeCents}
      zones={zones}
      pickupEnabled={settings.pickupEnabled}
    />
  );
}
