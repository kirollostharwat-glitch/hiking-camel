import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { getSettings, getUserById, listProducts, listShippingZones, getAllStoreControls } from "@/lib/repo";
import { CheckoutForm } from "@/components/store/checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const session = await requirePageUser("/checkout");
  const user = await getUserById(session.id);
  const settings = await getSettings();
  const products = await listProducts({ activeOnly: true });
  const zones = await listShippingZones({ activeOnly: true });
  const controls = await getAllStoreControls();

  return (
    <CheckoutForm
      products={products}
      settings={settings}
      zones={zones}
      controls={controls}
      defaults={{
        name: user?.name ?? session.name,
        email: user?.email ?? session.email,
        phone: user?.phone ?? "",
      }}
    />
  );
}
