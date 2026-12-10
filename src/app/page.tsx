import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getSessionUser();
  if (!user) redirect("/shop"); // Middleware handles unauthenticated redirect to login
  redirect(user.role === "admin" ? "/admin" : "/shop");
}
