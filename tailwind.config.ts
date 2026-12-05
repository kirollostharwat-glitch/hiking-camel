import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F7F4EC",
        sand: "#EFE9DB",
        olive: {
          DEFAULT: "#3A462B",
          deep: "#2C3521",
          soft: "#55643F",
        },
        camel: {
          DEFAULT: "#8D673A",
          light: "#C29B6B",
        },
        ink: "#1E2418",
        muted: "#6B6F61",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "var(--font-cairo)", "system-ui", "sans-serif"],
        arabic: ["var(--font-cairo)", "system-ui", "sans-serif"],
        display: ["var(--font-outfit)", "var(--font-cairo)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 18px 50px -28px rgba(30, 36, 24, 0.35)",
        card: "0 12px 32px -24px rgba(30, 36, 24, 0.45)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fade: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      animation: {
        rise: "rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        fade: "fade 0.35s ease both",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
