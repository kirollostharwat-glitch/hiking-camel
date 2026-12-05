import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getOrderById, getSettings, listProducts } from "@/lib/repo";
import { OrderDetail } from "@/components/store/order-detail";

export const metadata: Metadata = { title: "Order details" };

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Forders");
  const { id } = await params;
  const order = getOrderById(id);
  if (!order) notFound();
  if (order.userId !== user.id && user.role !== "admin") notFound();
  const { placed } = await searchParams;

  return (
    <OrderDetail
      order={order}
      products={listProducts({ activeOnly: true })}
      settings={getSettings()}
      placed={placed === "1"}
    />
  );
}
