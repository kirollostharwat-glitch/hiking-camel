import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { listOrders } from "@/lib/repo";
import { OrdersList } from "@/components/store/orders-list";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Forders");
  const orders = await listOrders({ userId: user.id });
  return <OrdersList orders={orders} />;
}
