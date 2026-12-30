import { createFileRoute } from "@tanstack/react-router";
import { V9Page } from "@/components/v9/V9SeasonGate";

// Renders through the /v9test parent, like /v9/rian. 日安 has its own
// home-screen icon and 晴空藍 colours here (V9App adds them on /v9test).
export const Route = createFileRoute("/v9test/rian")({
  head: () => ({
    meta: [
      { title: "OnCourt 日安（測試版）" },
      // 日安 晴空藍 home-screen app: its own icon, colour and start page
      // (the sized link wins over the /v9test parent's plain one on iOS).
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "OnCourt 日安" },
      { name: "theme-color", content: "#edf5ff" },
    ],
    links: [
      { rel: "manifest", href: `${import.meta.env.BASE_URL}v9/manifest-rian-test.webmanifest` },
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: `${import.meta.env.BASE_URL}v9/brand-rian/icon-180.png`,
      },
      {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: `${import.meta.env.BASE_URL}v9/brand-rian/favicon-32.png`,
      },
    ],
  }),
  component: V9Page,
});
