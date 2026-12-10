// DRAW-V9: 分組抽籤 page (/v9test/draw/?event=<id>). LINE login, then only
// the meetup's locked roster may enter. The Worker (V6-050) draws; this page
// shows the flip, the 龍隊 / 虎隊 board (polled every 3s) and, for a
// captain, the batting order (drag or ▲▼, sent once and locked).
import { useCallback, useEffect, useRef, useState } from "react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { useV8LineAuth } from "@/hooks/use-v8-line-auth";
import {
  V9_DRAW_TEAM_NAME,
  fetchV9Draw,
  postV9Draw,
  postV9DrawLineup,
  type V9DrawData,
  type V9DrawMember,
  type V9DrawTeam,
  type V9DrawTeamKey,
} from "@/lib/v9-draw";
import { isV9TestRoute } from "@/lib/v9-route";
import { demoFetchDraw, demoPostDraw, demoPostLineup, demoReset } from "@/lib/v9-draw-demo";
import { V9PreviewBadge } from "../V9PreviewBadge";
import { V9DrawStyles } from "./V9DrawStyles";

const POLL_MS = 3000;
// The card shakes at least this long, so a fast reply still reads as a draw.
const SHAKE_MS = 700;
const ART = `${import.meta.env.BASE_URL}v9/mascot/`;
const TEAMS: V9DrawTeamKey[] = ["dragon", "tiger"];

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

// Draw / lineup replies carry no event: keep the one the board loaded.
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
  // The flip: "idle" (face down), "shaking" (waiting on the Worker), "shown".
  const [flip, setFlip] = useState<"idle" | "shaking" | "shown">("idle");
  const [justDrawn, setJustDrawn] = useState<V9DrawTeamKey | null>(null);
  const seq = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!eventId || (!demo && !token)) return;
      const mine = ++seq.current;
      try {
        const next = demo ? await demoFetchDraw() : await fetchV9Draw(token || "", eventId, signal);
        if (mine !== seq.current) return;
        setData(next);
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

  const draw = async () => {
    if (!eventId || (!demo && !token) || flip !== "idle") return;
    setNotice("");
    setFlip("shaking");
    const started = Date.now();
    try {
      const result = demo ? await demoPostDraw() : await postV9Draw(token || "", eventId);
      const wait = Math.max(0, SHAKE_MS - (Date.now() - started));
      window.setTimeout(() => {
        seq.current++;
        setData((prev) => withEvent(result, prev));
        setJustDrawn(result.team);
        setFlip("shown");
      }, wait);
    } catch (reason) {
      setFlip("idle");
      setNotice(errorOf(reason).message);
      void load();
    }
  };

  let body: React.ReactNode;
  if (eventId === null) {
    body = <DrawMessage title="讀取抽籤中…" />;
  } else if (!eventId) {
    body = <DrawMessage title="找不到抽籤" text="網址少了聚會代碼，請用管理員給的連結開啟。" />;
  } else if (!demo && auth.loading && !token) {
    body = <DrawMessage title="確認登入中…" />;
  } else if (!demo && !token) {
    body = (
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
    body = (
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
    body = <DrawMessage title="讀取抽籤中…" />;
  } else {
    const myTeam = data.me.team;
    const shownTeam = flip === "shown" ? justDrawn || myTeam : myTeam;
    const captainTeam = data.me.captain && myTeam ? data.board.teams[myTeam] : null;
    body = (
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
              <button
                type="button"
                onClick={() => {
                  demoReset();
                  seq.current++;
                  setData(null);
                  setNotice("");
                  setFlip("idle");
                  setJustDrawn(null);
                  void load();
                }}
              >
                重來
              </button>
            </div>
          ) : null}
        </header>

        <section className="v9d-draw" aria-live="polite">
          {data.board.status !== "open" ? (
            <div className="v9d-wait">抽籤尚未開放，請等管理員開放。</div>
          ) : (
            <DrawCard
              team={shownTeam}
              flip={myTeam && flip === "idle" ? "done" : flip}
              onDraw={draw}
              disabled={!data.me.canDraw}
            />
          )}
          {notice ? <div className="v9d-notice">{notice}</div> : null}
        </section>

        <Board data={data} />

        {captainTeam && myTeam ? (
          <LineupEditor
            key={`${myTeam}-${captainTeam.members.length}-${captainTeam.lineupLocked}`}
            team={myTeam}
            board={captainTeam}
            onSend={async (order) => {
              if (!demo && !token) return;
              const next = demo
                ? await demoPostLineup(order)
                : await postV9DrawLineup(token || "", eventId, order);
              seq.current++;
              setData((prev) => withEvent(next, prev));
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="v9d-page">
      <V9DrawStyles />
      <V9PreviewBadge />
      <main className="v9d-main">{body}</main>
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

// Face down → shakes while the Worker draws → flips to the team.
function DrawCard({
  team,
  flip,
  onDraw,
  disabled,
}: {
  team: V9DrawTeamKey | null;
  flip: "idle" | "shaking" | "shown" | "done";
  onDraw: () => void;
  disabled: boolean;
}) {
  const reduce = useReducedMotion();
  const faceUp = Boolean(team) && (flip === "shown" || flip === "done");
  return (
    <div className="v9d-card-wrap">
      <div
        className={`v9d-card${faceUp ? " is-up" : ""}${flip === "shaking" ? " is-shaking" : ""}${
          flip === "done" || reduce ? " is-instant" : ""
        }`}
      >
        <div className="v9d-face v9d-front">
          <img src={`${ART}shuttle.webp`} alt="" />
          <span>籤</span>
        </div>
        <div className={`v9d-face v9d-back${team ? ` is-${team}` : ""}`}>
          {team ? (
            <>
              <img src={`${ART}rally-${team}.webp`} alt="" />
              <strong>{V9_DRAW_TEAM_NAME[team]}</strong>
            </>
          ) : null}
        </div>
      </div>
      {faceUp && team ? (
        <p className={`v9d-result is-${team}`}>你被分到 {V9_DRAW_TEAM_NAME[team]}！</p>
      ) : (
        <button
          type="button"
          className="v9d-btn is-draw"
          onClick={onDraw}
          disabled={disabled || flip === "shaking"}
        >
          {flip === "shaking" ? "抽籤中…" : "抽籤"}
        </button>
      )}
      {faceUp ? <p className="v9d-small">每人只能抽一次，結果已公開在下方看板。</p> : null}
    </div>
  );
}

function sortedMembers(team: V9DrawTeam) {
  if (!team.lineupLocked) return team.members;
  return [...team.members].sort((a, b) => (a.leg ?? 99) - (b.leg ?? 99));
}

function Board({ data }: { data: V9DrawData }) {
  const { board } = data;
  return (
    <section className="v9d-board" aria-label="分組看板">
      <div className="v9d-progress">
        <span>抽籤進度</span>
        <strong>
          {board.drawn}/{board.total}
        </strong>
        <span className="v9d-bar">
          <i style={{ width: `${board.total ? (board.drawn / board.total) * 100 : 0}%` }} />
        </span>
      </div>
      <div className="v9d-cols">
        {TEAMS.map((key) => {
          const team = board.teams[key];
          return (
            <div key={key} className={`v9d-team is-${key}`}>
              <div className="v9d-team-head">
                <img src={`${ART}rally-${key}.webp`} alt="" />
                <div>
                  <h2>{V9_DRAW_TEAM_NAME[key]}</h2>
                  <p>
                    {team.members.length}/{team.size} 人・女生 {team.femaleDrawn}/{team.femaleSlots}
                  </p>
                </div>
              </div>
              <ol className="v9d-members">
                {sortedMembers(team).map((member) => (
                  <li
                    key={member.signupId}
                    className={member.signupId === data.me.signupId ? "is-me" : ""}
                  >
                    {team.lineupLocked && member.leg ? (
                      <b className="v9d-leg">{member.leg}</b>
                    ) : null}
                    <span className="v9d-name">{member.name}</span>
                    {member.captain ? <em className="v9d-cap">隊長</em> : null}
                  </li>
                ))}
                {Array.from({ length: Math.max(0, team.size - team.members.length) }, (_, i) => (
                  <li key={`empty-${i}`} className="is-empty">
                    <span className="v9d-name">待抽</span>
                  </li>
                ))}
              </ol>
              {team.lineupLocked ? <p className="v9d-locked">棒次已鎖定</p> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function LineupEditor({
  team,
  board,
  onSend,
}: {
  team: V9DrawTeamKey;
  board: V9DrawTeam;
  onSend: (order: string[]) => Promise<void>;
}) {
  const [order, setOrder] = useState<V9DrawMember[]>(board.members);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const complete = board.members.length >= board.size;

  if (board.lineupLocked) return null;
  if (!complete) {
    return (
      <section className={`v9d-lineup is-${team}`}>
        <h2>排棒次（隊長）</h2>
        <p className="v9d-small">
          隊員還沒全部抽完（{board.members.length}/{board.size}），抽完就能排棒次。
        </p>
      </section>
    );
  }
  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    setOrder(next);
    setConfirming(false);
  };
  const send = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSending(true);
    setError("");
    try {
      await onSend(order.map((member) => member.signupId));
    } catch (reason) {
      setError(errorOf(reason).message);
      setSending(false);
      setConfirming(false);
    }
  };
  return (
    <section className={`v9d-lineup is-${team}`}>
      <h2>排棒次（隊長）</h2>
      <p className="v9d-small">按住右邊的把手拖拉，或用 ▲▼ 調整。送出後鎖定，不能修改。</p>
      <Reorder.Group
        axis="y"
        values={order}
        onReorder={(next: V9DrawMember[]) => {
          setOrder(next);
          setConfirming(false);
        }}
        className="v9d-order"
      >
        {order.map((member, index) => (
          <LineupRow
            key={member.signupId}
            member={member}
            index={index}
            last={index === order.length - 1}
            onMove={move}
          />
        ))}
      </Reorder.Group>
      {error ? <div className="v9d-notice">{error}</div> : null}
      <button
        type="button"
        className={`v9d-btn is-send${confirming ? " is-confirm" : ""}`}
        onClick={send}
        disabled={sending}
      >
        {sending ? "送出中…" : confirming ? "確定送出？送出後不能改" : "送出棒次"}
      </button>
    </section>
  );
}

function LineupRow({
  member,
  index,
  last,
  onMove,
}: {
  member: V9DrawMember;
  index: number;
  last: boolean;
  onMove: (index: number, delta: number) => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={member}
      dragListener={false}
      dragControls={controls}
      className="v9d-order-row"
    >
      <b className="v9d-leg">{index + 1}</b>
      <span className="v9d-name">{member.name}</span>
      <button
        type="button"
        aria-label="往前"
        disabled={index === 0}
        onClick={() => onMove(index, -1)}
      >
        ▲
      </button>
      <button type="button" aria-label="往後" disabled={last} onClick={() => onMove(index, 1)}>
        ▼
      </button>
      <span
        className="v9d-grip"
        aria-hidden="true"
        onPointerDown={(event) => controls.start(event)}
      >
        ≡
      </span>
    </Reorder.Item>
  );
}
