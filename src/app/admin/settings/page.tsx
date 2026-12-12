import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { getSettings, listShippingZones, getAllStoreControls } from "@/lib/repo";
import { isAIConfigured } from "@/lib/ai";
import { isEmailConfigured } from "@/lib/mailer";
import { isSheetsConfigured, sheetLinks } from "@/lib/sheets";
import { SettingsForm } from "@/components/admin/settings-form";
import { ShippingZonesManager } from "@/components/admin/shipping-zones-manager";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requirePageAdmin();
  const links = sheetLinks();
  const controls = await getAllStoreControls();
  const settings = await getSettings();

  return (
    <div className="space-y-5">
      <SettingsForm
        settings={settings}
        integrations={{
          email: isEmailConfigured(),
          sheets: isSheetsConfigured(),
          ai: isAIConfigured(),
          google: Boolean(
            process.env.GOOGLE_CLIENT_ID?.trim() &&
              process.env.GOOGLE_CLIENT_SECRET?.trim(),
          ),
          cron: Boolean(process.env.CRON_SECRET?.trim()) && isEmailConfigured(),
          sheetUrl: links?.root ?? null,
        }}
        controls={controls}
      />
      <ShippingZonesManager zones={await listShippingZones({ activeOnly: false })} />
    </div>
  );
}
