import { createFileRoute } from "@tanstack/react-router";
import { V9DrawPage } from "@/components/v9/draw/V9DrawPage";

// DRAW-V9: 分組抽籤 (dev route /v9test/draw/?event=<id>; /v9/draw once
// accepted). Outside the /v9test parent, which renders the signup page.
export const Route = createFileRoute("/v9test_/draw")({
  head: () => ({
    meta: [{ title: "OnCourt 分組抽籤（測試版）" }, { name: "robots", content: "noindex" }],
  }),
  component: V9DrawPage,
});
