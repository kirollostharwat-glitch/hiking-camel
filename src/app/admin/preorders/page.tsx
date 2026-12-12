import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { listPreOrders } from "@/lib/repo";
import { PreOrdersManager } from "@/components/admin/preorders-manager";

export const metadata: Metadata = { title: "Pre-orders" };
export const dynamic = "force-dynamic";

export default async function AdminPreOrdersPage() {
  await requirePageAdmin();
  return <PreOrdersManager initialPreOrders={await listPreOrders({})} />;
}