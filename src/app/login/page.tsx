import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/security";
import { LoginView } from "@/components/auth/login-view";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to Hiking Camel to shop trail-tested gear and track your orders.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/shop");

  const params = await searchParams;
  const nextPath = safeNextPath(params.next, "");
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );

  return <LoginView nextPath={nextPath} initialError={params.error ?? ""} googleEnabled={googleEnabled} />;
}
