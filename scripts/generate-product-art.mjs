#!/usr/bin/env node
/**
 * Generates the brand's demo product artwork. These lightweight SVGs are
 * deliberately abstract (no third-party imagery) and can be replaced with
 * real product photos from the admin dashboard at any time.
 */
import fs from "node:fs";
import path from "node:path";

const outDir = path.join(process.cwd(), "public", "products");
fs.mkdirSync(outDir, { recursive: true });

const products = [
  {
    file: "atlas-45l-backpack.svg",
    label: "TREKKING PACKS",
    accent: "#8D673A",
    icon: `<path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm4 0h8m-8 8h8"/><path d="M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>`,
  },
  {
    file: "sinai-summit-tent.svg",
    label: "SHELTER",
    accent: "#3A462B",
    icon: `<path d="M3.5 20.5 14 3l10.5 17.5Z"/><path d="M9 20.5 14 12l5 8.5M2 20.5h20"/>`,
  },
  {
    file: "dune-trail-boots.svg",
    label: "FOOTWEAR",
    accent: "#8D673A",
    icon: `<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M17 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M4 13h4M16 17h4"/>`,
  },
  {
    file: "camel-trek-poles.svg",
    label: "TREKKING POLES",
    accent: "#C29B6B",
    icon: `<path d="M6 4v16"/><circle cx="6" cy="3.5" r="2.5"/><path d="M18 4v16"/><circle cx="18" cy="3.5" r="2.5"/><path d="M3 8h6M15 8h6M4.5 20h3M16.5 20h3"/>`,
  },
  {
    file: "oasis-water-bottle.svg",
    label: "HYDRATION",
    accent: "#3A462B",
    icon: `<path d="M10 2h4M11 2v2M10 4h4M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M8 8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Z"/><path d="M9 13h6M9 16h4"/>`,
  },
  {
    file: "desert-night-headlamp.svg",
    label: "LIGHTING",
    accent: "#8D673A",
    icon: `<path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><path d="M6 6h12M12 12v6"/>`,
  },
  {
    file: "siwa-softshell-jacket.svg",
    label: "APPAREL",
    accent: "#C29B6B",
    icon: `<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23Z"/><path d="M12 2v20"/>`,
  },
  {
    file: "bedouin-camp-stove.svg",
    label: "CAMP KITCHEN",
    accent: "#3A462B",
    icon: `<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/><path d="M5 21h14M7 17.5h10"/>`,
  },
];

const camelBadge = (fill) => `
  <g transform="translate(48 58)" fill="${fill}">
    <circle cx="30" cy="30" r="28" fill="none" stroke="${fill}" stroke-width="2"/>
    <path transform="translate(8 11) scale(0.043) translate(-20 -30)" d="M420.8 26.91c-11.4.76-23.7 4.65-33.6 10.29c-5.3-4.86-13.5-10.52-19.3-6.11c-12.5 9.46-2.4 20.76 6.8 27.94c5.5 35.86 20.7 93.17-9.8 105.97C317 183.1 308.4 36.14 241 37.94c-40.4 1.08-22.6 59.65-62.6 61.65c-29.5 1.51-27.3-54.51-51.9-55.36c-25.9-.9-44.62 18.9-57.71 86.97c-25.63-.1-35.73 20.1-47.42 59.2c-11.686 39-3 115.6 1.2 162.4l7.87-76.3c2.43 12 6.19 24.1 11.91 36.7c3.91 18.7 5.44 37.4 5.81 56c-8.2 10.2-8.8 26.2-.42 35.5c-.92 26.8-2.67 53.5-1.68 80.3c34.48.5 66.04-1 99.54 0c1.8-11.9-14.9-20.4-34.3-30.3c.3-13.7.2-30.5 0-47.5c8.8-10.2 9-28.1-.2-36.8c.1-21.3.8-38.6 3.3-43.9c8-17.1 20.6-31.9 29.1-47.2c28.7 5.3 59.7 2.9 91.9-4.7l.7 85.5c-7.7 11.3-8 27.7.3 37.8c4.7 29 .6 58.1.8 87.1h58c2.3-15-22.5-23.1-34.6-30.1c0-22.1-3.9-38.8-.4-60.3c5-9.9 5.3-21.5.4-30.8c.9-33 3.3-66 10.7-99c1.6-.6 7.9-3.7 9.3-5.3l10.9 98.4c-5.6 11.9-4.4 27.3 4 36.7c6.6 30.1 4.5 59.5 7.9 89.6l61.2.8c.3-12.3-29.1-20-40.3-25.5c-6.4-21.4-5.7-43.1-6.7-64.9c8-12.1 7.6-28.9-1.1-39.5c.5-38.3 5.5-76.8 18.4-114.6c106.6-5.9 96.2-72 99.3-133.2c1.4-27.24 55.5 1.7 60-11.61c2.4-6.92 3.6-13.89 0-21.84c-8.6-19.29-23.9-20.32-36.7-20.63c-12.3-7.36-22.6-25.96-35.5-26.31z"/>
  </g>`;

let n = 0;
for (const p of products) {
  n += 1;
  const sunX = n % 2 === 0 ? 610 : 190;
  const sunY = 220 + (n % 3) * 28;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" role="img">
  <defs>
    <linearGradient id="bg${n}" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#F7F4EC"/>
      <stop offset="0.55" stop-color="#F2EDE1"/>
      <stop offset="1" stop-color="#EFE9DB"/>
    </linearGradient>
    <linearGradient id="dune${n}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3A462B" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#8D673A" stop-opacity="0.22"/>
    </linearGradient>
    <clipPath id="frame${n}"><rect width="800" height="1000" rx="0"/></clipPath>
  </defs>
  <g clip-path="url(#frame${n})">
    <rect width="800" height="1000" fill="url(#bg${n})"/>
    <circle cx="${sunX}" cy="${sunY}" r="170" fill="${p.accent}" opacity="0.14"/>
    <circle cx="${sunX}" cy="${sunY}" r="94" fill="#C29B6B" opacity="0.28"/>
    <g fill="none" stroke="#3A462B" stroke-opacity="0.07" stroke-width="1.6">
      <path d="M-40 380c150-60 260 40 420 0s300-100 470-20"/>
      <path d="M-40 420c150-60 260 40 420 0s300-100 470-20"/>
      <path d="M-40 460c150-60 260 40 420 0s300-100 470-20"/>
      <path d="M-40 500c150-60 260 40 420 0s300-100 470-20"/>
      <path d="M-40 540c150-60 260 40 420 0s300-100 470-20"/>
    </g>
    <g fill="none" stroke="#8D673A" stroke-opacity="0.24" stroke-width="2.5">
      <path d="M40 870 250 640l150 130 170-210 210 300"/>
      <path d="m177 712 73-72 73 72M520 640l50-70 50 70"/>
    </g>
    <path d="M0 845c160-70 270 40 430 0s280-90 410-10v200H0Z" fill="url(#dune${n})"/>
    <path d="M0 910c190-70 330 50 510 0s220-40 320 10v120H0Z" fill="#3A462B" opacity="0.08"/>

    <g transform="translate(80 120)">
      <circle cx="270" cy="310" r="236" fill="#F7F4EC" opacity="0.9"/>
      <circle cx="270" cy="310" r="235" fill="none" stroke="#3A462B" stroke-opacity="0.2" stroke-width="1.5" stroke-dasharray="2 10" stroke-linecap="round"/>
      <circle cx="270" cy="310" r="208" fill="none" stroke="${p.accent}" stroke-opacity="0.35" stroke-width="1.5"/>
      <g transform="translate(110 170) scale(13.3)" fill="none" stroke="#3A462B" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        ${p.icon}
      </g>
      <g transform="translate(355 110)" fill="none" stroke="${p.accent}" stroke-width="2.5" stroke-linecap="round">
        <path d="M0 18v22M9 7v44M18 18v22"/>
      </g>
    </g>

    ${camelBadge("#3A462B")}

    <text x="122" y="104" font-family="Outfit, Inter, Arial, sans-serif" font-size="17" letter-spacing="5" font-weight="700" fill="#3A462B">HIKING CAMEL</text>
    <text x="400" y="806" text-anchor="middle" font-family="Outfit, Inter, Arial, sans-serif" font-size="15" letter-spacing="5" fill="#8D673A">${p.label}</text>
    <text x="400" y="930" text-anchor="middle" font-family="Outfit, Inter, Arial, sans-serif" font-size="12" letter-spacing="4" fill="#3A462B" opacity="0.55">GEAR FOR EVERY ADVENTURE</text>
  </g>
</svg>`;
  fs.writeFileSync(path.join(outDir, p.file), svg, "utf8");
}

console.log(`Generated ${products.length} product illustrations in public/products.`);
