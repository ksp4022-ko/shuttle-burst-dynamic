// DRAW-V9 public relay scoreboard (/v9test/score/?event=<id>): no login;
// names, score, the pairs on court, each leg's pair points and the pair
// ranking, refreshed every 2s. ?demo=1 (/v9test only) shows the 示範模式 data
// (src/lib/v9-draw-demo.ts), updated by its 管理員視角 in another tab.
// Scoring is here too: tap the blue / red score for +1 (no login, by
// decision; a tap within 0.4s of the last one on that team is ignored),
// "復原上一分" takes the last point back; the screen stays awake while
// scoring. Clearing the score stays in V10.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchV9Scoreboard,
  postV9Score,
  postV9ScoreUndo,
  type V9DrawTeamKey,
  type V9ScoreboardData,
} from "@/lib/v9-draw";
import { demoScoreboard, demoScoreboardScore, demoScoreboardUndo } from "@/lib/v9-draw-demo";
import { isV9TestRoute } from "@/lib/v9-route";
import { V9PreviewBadge } from "../V9PreviewBadge";
import { V9DrawStyles } from "./V9DrawStyles";
import { V9DrawTeams, V9ScoreView } from "./V9DrawBoard";
import { V9LegSwapPopup, useV9LegSwap } from "./V9LegSwap";

const POLL_MS = 2000;
// A second tap on the same team this soon counts as a slip, not a point.
const TAP_GAP_MS = 400;

type WakeLockLike = { release: () => Promise<void> };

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
  const [pending, setPending] = useState<Record<V9DrawTeamKey, number>>({ dragon: 0, tiger: 0 });
  const pendingCount = useRef(0);
  const lastTap = useRef<Record<V9DrawTeamKey, number>>({ dragon: 0, tiger: 0 });
  const tapSeq = useRef(0);
  const [undoBusy, setUndoBusy] = useState(false);

  const load = useCallback(async () => {
    if (!source?.eventId) return;
    // While taps are on the way their answers bring the score; a poll now
    // could count a point twice for a moment.
    if (pendingCount.current > 0) return;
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

  const score = async (team: V9DrawTeamKey) => {
    if (!source?.eventId) return;
    const now = Date.now();
    if (now - lastTap.current[team] < TAP_GAP_MS) return;
    lastTap.current[team] = now;
    const mine = ++tapSeq.current;
    seq.current++;
    pendingCount.current += 1;
    setPending((cur) => ({ ...cur, [team]: cur[team] + 1 }));
    try {
      const next = source.demo
        ? await demoScoreboardScore(team)
        : await postV9Score(source.eventId, team);
      if (mine === tapSeq.current) setData(next);
      setError("");
    } catch (reason) {
      setError((reason as Error)?.message || "記分失敗，請再按一次。");
    } finally {
      pendingCount.current -= 1;
      setPending((cur) => ({ ...cur, [team]: Math.max(0, cur[team] - 1) }));
      if (pendingCount.current === 0 && mine !== tapSeq.current) void load();
    }
  };

  const undo = async () => {
    if (!source?.eventId || undoBusy || pendingCount.current > 0) return;
    setUndoBusy(true);
    seq.current++;
    try {
      const next = source.demo ? await demoScoreboardUndo() : await postV9ScoreUndo(source.eventId);
      tapSeq.current++;
      setData(next);
      setError("");
    } catch (reason) {
      setError((reason as Error)?.message || "復原失敗，請再試一次。");
    } finally {
      setUndoBusy(false);
    }
  };

  const legSwap = useV9LegSwap(data?.board.score);

  // Keep the screen on while the game is being scored.
  const scoring = Boolean(data?.board.score.ready && !data.board.score.winner);
  useEffect(() => {
    if (!scoring) return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> };
    };
    if (!nav.wakeLock) return;
    let lock: WakeLockLike | null = null;
    let stopped = false;
    const take = () => {
      if (document.visibilityState !== "visible" || !nav.wakeLock) return;
      nav.wakeLock
        .request("screen")
        .then((got) => {
          if (stopped) void got.release().catch(() => undefined);
          else lock = got;
        })
        .catch(() => undefined);
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", take);
      if (lock) void lock.release().catch(() => undefined);
    };
  }, [scoring]);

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
        <V9ScoreView
          score={data.board.score}
          {...(data.board.score.ready
            ? { taps: { onScore: score, onUndo: undo, pending, undoBusy } }
            : {})}
        />
        <V9DrawTeams board={data.board} />
        {error ? <div className="v9d-notice">{error}</div> : null}
      </>
    );

  return (
    <div className="v9d-page">
      <V9DrawStyles />
      <V9PreviewBadge />
      <main className="v9d-main">{content}</main>
      {legSwap.swap ? <V9LegSwapPopup swap={legSwap.swap} onClose={legSwap.close} /> : null}
    </div>
  );
}
