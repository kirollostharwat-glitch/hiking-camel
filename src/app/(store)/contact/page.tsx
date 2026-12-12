import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { getSettings, getUserById } from "@/lib/repo";
import { ContactForm } from "@/components/store/contact-form";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const session = await getSessionUser();
  const user = session ? await getUserById(session.id) : null;
  const settings = await getSettings();
  return (
    <ContactForm
      settings={settings}
      defaults={{
        name: user?.name ?? session?.name ?? "",
        email: user?.email ?? session?.email ?? "",
      }}
    />
  );
}
