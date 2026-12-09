import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/repo";
import { CategoriesManager } from "@/components/admin/categories-manager";

export const metadata: Metadata = { title: "Categories" };
export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const user = await requirePageAdmin();
  const categories = listCategories({ activeOnly: false });

  return (
    <CategoriesManager
      initialCategories={categories}
      user={user}
    />
  );
}