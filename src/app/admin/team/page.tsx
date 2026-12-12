import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { listAdminUsers } from "@/lib/repo";
import { TeamManager } from "@/components/admin/team-manager";

export const metadata: Metadata = { title: "Team Management" };
export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
  await requirePageAdmin();
  // Only owner can access team management
  const users = await listAdminUsers();
  return <TeamManager initialUsers={users} />;
}