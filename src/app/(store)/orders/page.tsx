import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { listOrdersByUser } from "@/lib/repo";
import { OrdersList } from "@/components/store/orders-list";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Forders");
  const orders = listOrdersByUser(user.id);
  return <OrdersList orders={orders} />;
}
