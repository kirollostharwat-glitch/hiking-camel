import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { HomePageContent } from "./home-page-content";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getSessionUser();

  // If authenticated, redirect to appropriate dashboard
  if (user) {
    return redirect(user.role === "admin" ? "/admin" : "/shop");
  }

  return <HomePageContent />;
}