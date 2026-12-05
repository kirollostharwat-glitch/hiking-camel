import type { Metadata } from "next";
import { getSettings } from "@/lib/repo";
import { PolicyPage } from "@/components/store/policy-page";

export const metadata: Metadata = { title: "Shipping & Free Pickup Policy" };

export default function ShippingPolicyPage() {
  const settings = getSettings();
  return <PolicyPage policy="shipping" settings={settings} />;
}