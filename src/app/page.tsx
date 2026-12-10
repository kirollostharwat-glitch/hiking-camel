import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { HomePageContent } from "./home-page-content";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getSessionUser();

  // If authenticated, redirect to appropriate dashboard
  if (user) {
    // This runs server-side before render; redirect is handled by middleware for unauth
    // But we still handle it here for completeness
    return null; // Middleware won't redirect authenticated users
  }

  return <HomePageContent />;
}