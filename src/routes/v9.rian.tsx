import { createFileRoute } from "@tanstack/react-router";
import { V9Page } from "@/components/v9/V9SeasonGate";

// Renders through the /v9 parent (same as /v8/<site>); V9App reads the site
// from the path.
export const Route = createFileRoute("/v9/rian")({
  head: () => ({
    meta: [
      { title: "OnCourt 日安羽球報名" },
      { name: "description", content: "OnCourt 羽球報名。" },
      // Home-screen app (V9-009): its own name, icon and start page.
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "OnCourt 日安" },
      { name: "theme-color", content: "#edf5ff" },
    ],
    // V9-077: 日安's own icon (the sized link wins over the /v9 parent's plain
    // one on iOS) and 晴空藍 colours.
    links: [
      { rel: "manifest", href: `${import.meta.env.BASE_URL}v9/manifest-rian.webmanifest` },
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
