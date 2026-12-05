import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { ActivityManager } from "@/components/admin/activity-manager";

export const metadata: Metadata = { title: "Activity Log" };
export const dynamic = "force-dynamic";

export default async function AdminActivityPage() {
  await requirePageAdmin();
  return <ActivityManager />;
}