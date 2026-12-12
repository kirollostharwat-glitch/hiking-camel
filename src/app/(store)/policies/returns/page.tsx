import type { Metadata } from "next";
import { getSettings } from "@/lib/repo";
import { PolicyPage } from "@/components/store/policy-page";

export const metadata: Metadata = { title: "Return & Exchange Policy" };

export default async function ReturnsPolicyPage() {
  const settings = await getSettings();
  return <PolicyPage policy="returns" settings={settings} />;
}