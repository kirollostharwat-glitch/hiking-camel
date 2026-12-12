import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import { listAllOrdersWithItems } from "@/lib/repo";
import { OrdersManager } from "@/components/admin/orders-manager";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; payment?: string }>;
}) {
  await requirePageAdmin();
  const params = await searchParams;
  const status = ORDER_STATUSES.includes(params.status as OrderStatus)
    ? (params.status as OrderStatus)
    : "all";
  const payment = PAYMENT_STATUSES.includes(params.payment as PaymentStatus)
    ? (params.payment as PaymentStatus)
    : "all";

  return (
    <OrdersManager
      initialOrders={await listAllOrdersWithItems()}
      initialStatus={status}
      initialPayment={payment}
    />
  );
}
