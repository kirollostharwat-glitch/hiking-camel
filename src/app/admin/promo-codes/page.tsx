import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { listPromoCodes } from "@/lib/repo";
import { PromoCodesManager } from "@/components/admin/promo-codes-manager";

export const metadata: Metadata = { title: "Promo Codes" };
export const dynamic = "force-dynamic";

export default async function AdminPromoCodesPage() {
  const user = await requirePageAdmin();
  const promoCodes = listPromoCodes({ activeOnly: false });

  return <PromoCodesManager initialPromoCodes={promoCodes} user={user} />;
}