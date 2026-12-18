// DRAW-V9 public relay scoreboard (/v9test/score/?event=<id>): no login;
// names, score, the pairs on court, each leg's pair points and the pair
// ranking, refreshed every 2s. ?demo=1 (/v9test only) shows the 示範模式 data
// (src/lib/v9-draw-demo.ts), updated by its 管理員視角 in another tab.
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchV9Scoreboard, type V9ScoreboardData } from "@/lib/v9-draw";
import { demoScoreboard } from "@/lib/v9-draw-demo";
import { isV9TestRoute } from "@/lib/v9-route";
import { V9PreviewBadge } from "../V9PreviewBadge";
import { V9DrawStyles } from "./V9DrawStyles";
import { V9DrawTeams, V9ScoreView } from "./V9DrawBoard";

const POLL_MS = 2000;

export function V9ScorePage() {
  // Read after mount (the prerendered page has no query string).
  const [source, setSource] = useState<{ eventId: string; demo: boolean } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demo = isV9TestRoute() && params.get("demo") === "1";
    setSource({ eventId: demo ? "demo" : params.get("event")?.trim() || "", demo });
  }, []);
  const [data, setData] = useState<V9ScoreboardData | null>(null);
  const [error, setError] = useState("");
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!source?.eventId) return;
    const mine = ++seq.current;
    try {
      const next = source.demo ? await demoScoreboard() : await fetchV9Scoreboard(source.eventId);
      if (mine !== seq.current) return;
      setData(next);
      setError("");
    } catch (reason) {
      if (mine !== seq.current) return;
      setError((reason as Error)?.message || "讀取失敗，請稍後再試。");
    }
  }, [source]);

  useEffect(() => {
    if (!source?.eventId) return;
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [source, load]);

  let content: React.ReactNode;
  if (!source) content = <p className="v9d-wait">讀取中…</p>;
  else if (!source.eventId)
    content = (
      <div className="v9d-message">
        <h1>找不到比賽</h1>
        <p>網址少了聚會代碼，請用管理員給的連結開啟。</p>
      </div>
    );
  else if (!data)
    content = error ? (
      <div className="v9d-message">
        <h1>無法讀取比分</h1>
        <p>{error}</p>
      </div>
    ) : (
      <p className="v9d-wait">讀取比分中…</p>
    );
  else
    content = (
      <>
        <header className="v9d-head">
          <img
            className="v9d-title"
            src={`${import.meta.env.BASE_URL}v9/brand/title.webp`}
            alt="OnCourt"
          />
          <h1>龍虎接力賽</h1>
          <p className="v9d-event">
            {data.event.eventDate.slice(5).replace("-", "/")}・{data.event.name}
          </p>
          {source.demo ? (
            <div className="v9d-demo">示範模式：比分來自這支手機的示範資料。</div>
          ) : null}
        </header>
        <V9ScoreView score={data.board.score} />
        <V9DrawTeams board={data.board} />
        {error ? <div className="v9d-notice">更新失敗，顯示的是先前的比分：{error}</div> : null}
      </>
    );

  return (
    <div className="v9d-page">
      <V9DrawStyles />
      <V9PreviewBadge />
      <main className="v9d-main">{content}</main>
    </div>
  );
}
