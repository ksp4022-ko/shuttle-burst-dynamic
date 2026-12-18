import { createFileRoute } from "@tanstack/react-router";
import { V9ScorePage } from "@/components/v9/draw/V9ScorePage";

// DRAW-V9: public relay scoreboard (dev route /v9test/score/?event=<id>;
// /v9/score once accepted). Outside the /v9test parent, which renders the
// signup page.
export const Route = createFileRoute("/v9test_/score")({
  head: () => ({
    meta: [{ title: "OnCourt 比分看板（測試版）" }, { name: "robots", content: "noindex" }],
  }),
  component: V9ScorePage,
});
