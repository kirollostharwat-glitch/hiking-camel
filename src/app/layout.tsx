import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import Script from "next/script";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { Analytics } from "@/components/analytics";
import { LANGUAGE_COOKIE } from "@/lib/constants";
import type { Language } from "@/lib/types";

const outfit = localFont({
  src: "./fonts/outfit-latin.woff2",
  variable: "--font-outfit",
  weight: "100 900",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const cairo = localFont({
  src: "./fonts/cairo-arabic.woff2",
  variable: "--font-cairo",
  weight: "200 900",
  display: "swap",
  fallback: ["Segoe UI", "Tahoma", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: "Hiking Camel — Gear for Every Adventure",
    template: "%s · Hiking Camel",
  },
  description:
    "Trail-tested hiking gear delivered across Cairo and Giza. Backpacks, tents, footwear and camp gear — pay cash on delivery or with InstaPay.",
  applicationName: "Hiking Camel",
  keywords: [
    "Hiking Camel",
    "hiking gear Cairo",
    "hiking gear Giza",
    "backpacks Egypt",
    "camping gear Cairo",
    "تجهيزات هايكينج القاهرة",
    "هايكينج كامل",
  ],
  authors: [{ name: "Hiking Camel" }],
  creator: "Hiking Camel",
  icons: {
    icon: [
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/brand/icon-192.png",
    apple: "/brand/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "Hiking Camel",
    title: "Hiking Camel — Gear for Every Adventure",
    description:
      "Trail-tested hiking gear for Cairo and Giza's deserts, wadis and mountains. Cash on delivery or InstaPay.",
    images: [
      {
        url: "/brand/og.jpg",
        width: 1200,
        height: 630,
        alt: "Hiking Camel — Gear for Every Adventure",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hiking Camel — Gear for Every Adventure",
    description: "Trail-tested hiking gear delivered across Cairo and Giza.",
    images: ["/brand/og.jpg"],
  },
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F7F4EC",
  colorScheme: "light",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const language: Language = store.get(LANGUAGE_COOKIE)?.value === "ar" ? "ar" : "en";

  return (
    <html
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      className={`${outfit.variable} ${cairo.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Google Analytics 4 */}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <Script
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
            />
            <Script
              id="ga-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}');
                `,
              }}
            />
          </>
        )}

        {/* Meta Pixel */}
        {process.env.NEXT_PUBLIC_META_PIXEL_ID && (
          <Script
            id="meta-pixel"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                fbq('init', '${process.env.NEXT_PUBLIC_META_PIXEL_ID}');
                fbq('track', 'PageView');
              `,
            }}
          />
        )}
      </head>
      <body className="min-h-dvh font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-olive focus:px-4 focus:py-2 focus:text-cream"
        >
          Skip to content
        </a>
        <Analytics />
        <AppProviders initialLanguage={language}>{children}</AppProviders>
      </body>
    </html>
  );
}
