import type { Metadata } from "next";
import { listProducts, getSettings, listShippingZones } from "@/lib/repo";
import { CartView } from "@/components/store/cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  const products = listProducts({ activeOnly: true });
  const settings = getSettings();
  return (
    <CartView
      products={products}
      shippingFeeCents={settings.shippingFeeCents}
      zones={listShippingZones({ activeOnly: true })}
      pickupEnabled={settings.pickupEnabled}
    />
  );
}
