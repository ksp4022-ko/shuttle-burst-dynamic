// DRAW-V9: 分組抽籤 page (/v9test/draw/?event=<id>). LINE login, then only
// the meetup's locked roster may enter. A progress bar (報名 → 抽籤 → 選隊長
// → 排棒次 → 比賽) and one card per stage tell each player what to do now;
// everyone gets a pop-up when the stage moves on; captains are voted in
// each team (Worker V6-052). The Worker (V6-050) draws; this page
// plays the 竹籤筒搖籤 rite (V9ShakeDraw), shows the 龍隊 / 虎隊 board
// (polled every 3s), the captain's batting order (saved as often as needed,
// locked by the admin) and the relay score. 示範模式 (?demo=1, /v9test only)
// runs on browser demo data and adds the 翻牌版 rite (V9DrawCeremony, for
// comparison) and the 管理員視角.
import { useCallback, useEffect, useRef, useState } from "react";
import { useV8LineAuth } from "@/hooks/use-v8-line-auth";
import {
  V9_DRAW_TEAM_NAME,
  fetchV9Draw,
  postV9Draw,
  postV9DrawLineup,
  postV9DrawVote,
  type V9DrawData,
  type V9DrawTeamKey,
} from "@/lib/v9-draw";
import { isV9TestRoute } from "@/lib/v9-route";
import {
  demoFetchDraw,
  demoPostDraw,
  demoPostLineup,
  demoPostVote,
  demoReset,
} from "@/lib/v9-draw-demo";
import { v9DrawStage } from "@/lib/v9-draw-stage";
import { V9PreviewBadge } from "../V9PreviewBadge";
import { V9DrawStyles } from "./V9DrawStyles";
import { V9DrawCeremony } from "./V9DrawCeremony";
import { V9ShakeDraw } from "./V9ShakeDraw";
import { V9DrawTeams, V9ScoreView } from "./V9DrawBoard";
import { V9LegSwapPopup, useV9LegSwap } from "./V9LegSwap";
import { V9DrawLineup } from "./V9DrawLineup";
import { V9DrawDemoAdmin } from "./V9DrawDemoAdmin";
import {
  V9DrawLineupWait,
  V9DrawStagePopup,
  V9DrawSteps,
  V9DrawVote,
  useV9DrawStagePop,
} from "./V9DrawFlow";

const POLL_MS = 3000;
const ART = `${import.meta.env.BASE_URL}v9/mascot/`;

type LoadError = { code: string; message: string } | null;

function readEventId() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("event")?.trim() || "";
}

// 示範模式 (/v9test only): no login, no Worker (src/lib/v9-draw-demo.ts).
function readDemo() {
  if (typeof window === "undefined" || !isV9TestRoute()) return false;
  return new URLSearchParams(window.location.search).get("demo") === "1";
}

// Keep the event if a reply ever comes without one.
function withEvent(next: V9DrawData, prev: V9DrawData | null): V9DrawData {
  const event = next.event ?? prev?.event;
  return event ? { ...next, event } : next;
}

function errorOf(reason: unknown): { code: string; message: string; status: number } {
  const error = reason as { code?: string; status?: number; message?: string } | null;
  return {
    code: error?.code || "",
    status: Number(error?.status || 0),
    message: error?.message || "讀取失敗，請稍後再試。",
  };
}

export function V9DrawPage() {
  // Read after mount: the prerendered page has no query string, so the
  // first client render must match it (null = not read yet).
  const [eventId, setEventId] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    const isDemo = readDemo();
    setDemo(isDemo);
    setEventId(isDemo ? "demo" : readEventId());
  }, []);
  const auth = useV8LineAuth();
  const token = auth.token;
  const [data, setData] = useState<V9DrawData | null>(null);
  const [loadError, setLoadError] = useState<LoadError>(null);
  const [notice, setNotice] = useState("");
  // The rite overlay: open while drawing; team null until the Worker answers.
  const [ceremony, setCeremony] = useState<{ team: V9DrawTeamKey | null } | null>(null);
  // 示範模式 only.
  const [rite, setRite] = useState<"flip" | "shake">("shake");
  const [adminView, setAdminView] = useState(false);
  const [demoRound, setDemoRound] = useState(0);
  const seq = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!eventId || (!demo && !token)) return;
      const mine = ++seq.current;
      try {
        const next = demo ? await demoFetchDraw() : await fetchV9Draw(token || "", eventId, signal);
        if (mine !== seq.current) return;
        setData((prev) => withEvent(next, prev));
        setLoadError(null);
      } catch (reason) {
        if (signal?.aborted || mine !== seq.current) return;
        const error = errorOf(reason);
        if (error.status === 401) {
          auth.refreshIdentity().catch(() => undefined);
          return;
        }
        // A failed poll keeps the board on screen; only a first load shows it.
        setLoadError({ code: error.code, message: error.message });
      }
    },
    // auth.refreshIdentity changes every render; the token is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, eventId, demo],
  );

  useEffect(() => {
    if (!eventId || (!demo && !token)) return;
    const controller = new AbortController();
    void load(controller.signal);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onShow = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [token, eventId, demo, load]);

  // The draw call itself; returns the team (null on failure, with a notice).
  const requestDraw = async (): Promise<V9DrawTeamKey | null> => {
    if (!eventId || (!demo && !token)) return null;
    setNotice("");
    try {
      const result = demo ? await demoPostDraw() : await postV9Draw(token || "", eventId);
      seq.current++;
      setData((prev) => withEvent(result, prev));
      return result.team;
    } catch (reason) {
      setNotice(errorOf(reason).message);
      void load();
      return null;
    }
  };

  // 翻牌版: the overlay opens on the tap; the reveal waits for the answer.
  const drawWithFlip = async () => {
    if (ceremony) return;
    setCeremony({ team: null });
    const team = await requestDraw();
    if (team) setCeremony({ team });
    else setCeremony(null);
  };

  const legSwap = useV9LegSwap(data?.board.score);
  const stagePop = useV9DrawStagePop(data?.board, demoRound);
  // The shake rite's full-screen stage / reveal is open.
  const [riteBusy, setRiteBusy] = useState(false);

  const vote = async (candidate: string) => {
    if (!eventId || (!demo && !token)) return;
    const next = demo
      ? await demoPostVote(candidate)
      : await postV9DrawVote(token || "", eventId, candidate);
    seq.current++;
    setData((prev) => withEvent(next, prev));
  };

  const testRoute = isV9TestRoute();
  let content: React.ReactNode;
  if (eventId === null) {
    content = <DrawMessage title="讀取抽籤中…" />;
  } else if (!eventId) {
    content = <DrawMessage title="找不到抽籤" text="網址少了聚會代碼，請用管理員給的連結開啟。" />;
  } else if (!demo && auth.loading && !token) {
    content = <DrawMessage title="確認登入中…" />;
  } else if (!demo && !token) {
    content = (
      <DrawMessage title="分組抽籤" text="請先用 LINE 登入，確認你在本場參賽名單內。">
        <button type="button" className="v9d-btn is-line" onClick={auth.startLogin}>
          LINE 登入
        </button>
      </DrawMessage>
    );
  } else if (!data && loadError) {
    const text =
      loadError.code === "DRAW_NOT_PARTICIPANT"
        ? "你登入的 LINE 帳號不在本場參賽名單內。若你有報名，請聯絡管理員。"
        : loadError.code === "DRAW_NOT_FOUND"
          ? "本場還沒有準備抽籤。"
          : loadError.message;
    content = (
      <DrawMessage
        title={loadError.code === "DRAW_NOT_PARTICIPANT" ? "不在參賽名單" : "無法進入抽籤"}
        text={text}
      >
        <button type="button" className="v9d-btn is-ghost" onClick={() => void load()}>
          重新整理
        </button>
      </DrawMessage>
    );
  } else if (!data) {
    content = <DrawMessage title="讀取抽籤中…" />;
  } else {
    const myTeam = data.me.team;
    const captainTeam = data.me.captain && myTeam ? data.board.teams[myTeam] : null;
    const score = data.board.score;
    const stage = v9DrawStage(data.board);
    const scoreUrl = demo
      ? `${import.meta.env.BASE_URL}${testRoute ? "v9test" : "v9"}/score/?demo=1`
      : `${import.meta.env.BASE_URL}${testRoute ? "v9test" : "v9"}/score/?event=${encodeURIComponent(eventId)}`;
    content = (
      <>
        <header className="v9d-head">
          <img
            className="v9d-title"
            src={`${import.meta.env.BASE_URL}v9/brand/title.webp`}
            alt="OnCourt"
          />
          <h1>分組抽籤</h1>
          {data.event ? (
            <p className="v9d-event">
              {data.event.eventDate.slice(5).replace("-", "/")}・{data.event.name}
            </p>
          ) : null}
          <p className="v9d-hi">{data.me.name}，你好</p>
          {demo ? (
            <div className="v9d-demo">
              <span>示範模式：不用登入，資料只在這支手機，不會寫入系統。</span>
              <div className="v9d-demo-row">
                <div className="v9d-seg" role="group" aria-label="抽籤效果">
                  <button
                    type="button"
                    aria-pressed={rite === "flip"}
                    onClick={() => setRite("flip")}
                  >
                    翻牌版
                  </button>
                  <button
                    type="button"
                    aria-pressed={rite === "shake"}
                    onClick={() => setRite("shake")}
                  >
                    搖籤版
                  </button>
                </div>
                <div className="v9d-seg" role="group" aria-label="視角">
                  <button
                    type="button"
                    aria-pressed={!adminView}
                    onClick={() => setAdminView(false)}
                  >
                    參賽者
                  </button>
                  <button type="button" aria-pressed={adminView} onClick={() => setAdminView(true)}>
                    管理員
                  </button>
                </div>
                <button
                  type="button"
                  className="v9d-mini"
                  onClick={() => {
                    demoReset();
                    seq.current++;
                    setData(null);
                    setNotice("");
                    setCeremony(null);
                    setDemoRound((n) => n + 1);
                    void load();
                  }}
                >
                  重來
                </button>
              </div>
            </div>
          ) : null}
        </header>

        <V9DrawSteps stage={stage} />

        {demo && adminView ? (
          <V9DrawDemoAdmin key={`admin-${demoRound}`} onChanged={() => void load()} />
        ) : (
          <>
            {stage <= 1 || !myTeam || riteBusy ? (
              <section className="v9d-draw" aria-live="polite">
                {data.board.status !== "open" ? (
                  <div className="v9d-wait">
                    抽籤尚未開放，請等管理員開放。
                    {demo ? (
                      <button
                        type="button"
                        className="v9d-mini v9d-wait-go"
                        onClick={() => setAdminView(true)}
                      >
                        示範：到管理員視角標性別、開放抽籤
                      </button>
                    ) : null}
                  </div>
                ) : !demo || rite === "shake" ? (
                  <V9ShakeDraw
                    key={`shake-${demoRound}`}
                    team={myTeam}
                    disabled={!data.me.canDraw}
                    onDraw={requestDraw}
                    onBusy={setRiteBusy}
                  />
                ) : (
                  <DrawCard
                    team={myTeam}
                    onDraw={drawWithFlip}
                    disabled={!data.me.canDraw || Boolean(ceremony)}
                  />
                )}
                {notice ? <div className="v9d-notice">{notice}</div> : null}
              </section>
            ) : null}

            {stage === 1 ? (
              <section className="v9d-stage-card">
                <div className="v9d-progress-row">
                  <span>全場已抽</span>
                  <div className="v9d-vote-bar">
                    <i
                      style={{
                        width: `${(data.board.drawn / Math.max(1, data.board.total)) * 100}%`,
                      }}
                    />
                  </div>
                  <span>
                    {data.board.drawn}／{data.board.total}
                  </span>
                </div>
                <p className="v9d-small">全部抽完會自動進入「選隊長」。</p>
              </section>
            ) : null}

            {stage === 2 && myTeam ? (
              <V9DrawVote
                board={data.board}
                team={myTeam}
                myVote={data.me.myVote ?? null}
                meId={data.me.signupId}
                onVote={vote}
              />
            ) : null}

            {stage === 3 && myTeam && !data.me.captain ? (
              <V9DrawLineupWait team={data.board.teams[myTeam]} />
            ) : null}

            {captainTeam && myTeam ? (
              <V9DrawLineup
                key={`${myTeam}-${captainTeam.members.length}-${captainTeam.lineupLocked}-${demoRound}`}
                team={myTeam}
                board={captainTeam}
                myLineup={data.me.myLineup}
                legCount={score.legCount}
                onSave={async (order, extra) => {
                  if (!demo && !token) return;
                  const next = demo
                    ? await demoPostLineup(order, extra)
                    : await postV9DrawLineup(token || "", eventId, order, extra);
                  seq.current++;
                  setData((prev) => withEvent(next, prev));
                }}
              />
            ) : null}
          </>
        )}

        {score.ready && !(demo && adminView) ? (
          <>
            <V9ScoreView score={score} compact />
            <a className="v9d-btn is-ghost v9d-score-link" href={scoreUrl}>
              打開完整比分看板
            </a>
          </>
        ) : null}

        <V9DrawTeams board={data.board} meId={data.me.signupId} />
      </>
    );
  }

  return (
    <div className="v9d-page">
      <V9DrawStyles />
      <V9PreviewBadge />
      <main className="v9d-main">{content}</main>
      {ceremony ? <V9DrawCeremony team={ceremony.team} onClose={() => setCeremony(null)} /> : null}
      {legSwap.swap ? <V9LegSwapPopup swap={legSwap.swap} onClose={legSwap.close} /> : null}
      {stagePop.pop && !(demo && adminView) && !riteBusy && !ceremony ? (
        <V9DrawStagePopup
          pop={stagePop.pop}
          onClose={stagePop.close}
          onVote={() => {
            stagePop.close();
            window.setTimeout(
              () =>
                document
                  .getElementById("v9d-vote")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" }),
              50,
            );
          }}
        />
      ) : null}
    </div>
  );
}

function DrawMessage({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="v9d-message">
      <img
        src={`${import.meta.env.BASE_URL}v9/brand/title.webp`}
        alt="OnCourt"
        className="v9d-title"
      />
      <h1>{title}</h1>
      {text ? <p>{text}</p> : null}
      {children}
    </div>
  );
}

// Before the draw: two face-down cards and the button (the rite plays in
// the overlay); after it: the team card.
function DrawCard({
  team,
  onDraw,
  disabled,
}: {
  team: V9DrawTeamKey | null;
  onDraw: () => void;
  disabled: boolean;
}) {
  if (team) {
    return (
      <div className="v9d-card-wrap">
        <div className="v9d-card is-up is-instant">
          <div className="v9d-face v9d-front" />
          <div className={`v9d-face v9d-back is-${team}`}>
            <img src={`${ART}rally-${team}.webp`} alt="" />
            <strong>{V9_DRAW_TEAM_NAME[team]}</strong>
          </div>
        </div>
        <p className={`v9d-result is-${team}`}>你被分到 {V9_DRAW_TEAM_NAME[team]}！</p>
        <p className="v9d-small">每人只能抽一次，結果已公開在下方看板。</p>
      </div>
    );
  }
  return (
    <div className="v9d-card-wrap">
      <div className="v9d-pair" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i} className="v9d-face v9d-front v9d-mini-card">
            <img src={`${ART}shuttle.webp`} alt="" />
            <span>籤</span>
          </div>
        ))}
      </div>
      <button type="button" className="v9d-btn is-draw" onClick={onDraw} disabled={disabled}>
        抽籤
      </button>
      <p className="v9d-small">龍隊還是虎隊？按下抽籤揭曉（每人只能抽一次）。</p>
    </div>
  );
}
