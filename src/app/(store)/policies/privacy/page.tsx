import type { Metadata } from "next";
import { getSettings } from "@/lib/repo";
import { PolicyPage } from "@/components/store/policy-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default async function PrivacyPolicyPage() {
  const settings = await getSettings();
  return <PolicyPage policy="privacy" settings={settings} />;
}