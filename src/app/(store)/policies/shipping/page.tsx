import type { Metadata } from "next";
import { getSettings } from "@/lib/repo";
import { PolicyPage } from "@/components/store/policy-page";

export const metadata: Metadata = { title: "Shipping & Free Pickup Policy" };

export default async function ShippingPolicyPage() {
  const settings = await getSettings();
  return <PolicyPage policy="shipping" settings={settings} />;
}