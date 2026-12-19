// DRAW-V9: 分組抽籤 for the meetup picked in ① 當次聚會 (Worker V6-050).
// 準備名單（鎖定正取）→ 標性別 → 開放抽籤 → 代抽（沒連 LINE 的人）→ 指定隊長 → 重置
// (two taps + the Worker's confirm word). The draw itself is always the
// Worker's; this card never decides a team.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AdminApiError,
  adminApi,
  adminWriteApi,
  type AdminDraw,
  type AdminDrawTeamKey,
} from "@/lib/v6admin-api";
import type { V9RelayScore as AdminDrawScore } from "@/lib/v9-relay";
import { V9_DRAW_STAGES } from "@/lib/v9-draw-stage";
import { runWrite, useToast, type WriteLock } from "@/lib/v6admin-write";
import { Toast } from "./AdminParts";

const TEAM_NAME: Record<AdminDrawTeamKey, string> = { dragon: "龍隊", tiger: "虎隊" };
const TEAMS: AdminDrawTeamKey[] = ["dragon", "tiger"];

// The same stages players see (src/lib/v9-draw-stage.ts), read off the board.
function adminStage(board: NonNullable<AdminDraw["board"]>) {
  if (board.status !== "open") return 0;
  if (board.drawn < board.total) return 1;
  if (TEAMS.some((k) => !board.teams[k].captainSignupId)) return 2;
  if (TEAMS.some((k) => !board.teams[k].lineupLocked)) return 3;
  return 4;
}

function scoreLink(eventId: string) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${import.meta.env.BASE_URL}v9test/score/?event=${encodeURIComponent(eventId)}`;
}

function drawLink(eventId: string) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${import.meta.env.BASE_URL}v9test/draw/?event=${encodeURIComponent(eventId)}`;
}

export function DrawCard({
  password,
  eventId,
  writeLock,
  writing,
}: {
  password: string;
  eventId: string;
  writeLock: WriteLock;
  writing: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draw, setDraw] = useState<AdminDraw | null>(null);
  const [error, setError] = useState("");
  const [genders, setGenders] = useState<Record<string, "F" | "M">>({});
  const [captains, setCaptains] = useState<Record<AdminDrawTeamKey, string>>({
    dragon: "",
    tiger: "",
  });
  const [resetArmed, setResetArmed] = useState(false);
  const [toast, showToast] = useToast();

  const apply = useCallback((next: AdminDraw) => {
    setDraw(next);
    setGenders({});
    setCaptains({
      dragon: next.board?.teams.dragon.captainSignupId || "",
      tiger: next.board?.teams.tiger.captainSignupId || "",
    });
  }, []);

  const load = useCallback(async () => {
    setError("");
    try {
      apply(await adminApi.draw(password, eventId));
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "讀取失敗。");
    }
  }, [apply, eventId, password]);

  useEffect(() => {
    setDraw(null);
    setResetArmed(false);
    if (open) void load();
  }, [open, load]);

  // While players are drawing or voting, refresh every 5s (visible tab only)
  // so the progress and the vote show live; a captain picked in the select
  // but not saved yet is kept.
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);
  const live = Boolean(
    draw?.board &&
    draw.board.status === "open" &&
    (draw.board.drawn < draw.board.total || TEAMS.some((k) => draw.board?.teams[k].vote?.open)),
  );
  useEffect(() => {
    if (!open || !live) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await adminApi.draw(password, eventId);
        const prev = drawRef.current;
        setDraw(next);
        setCaptains((cur) => {
          const out = { ...cur };
          for (const k of TEAMS) {
            const was = prev?.board?.teams[k].captainSignupId || "";
            if (cur[k] === was) out[k] = next.board?.teams[k].captainSignupId || "";
          }
          return out;
        });
      } catch {
        // Keep what is on screen; the next tick tries again.
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [open, live, password, eventId]);

  function run(work: () => Promise<AdminDraw>, okText: string) {
    setResetArmed(false);
    return runWrite({
      writeLock,
      work,
      okText,
      reread: (unknown) => (unknown ? [load()] : []),
      onDataChanged: () => undefined,
      onRejected: (message) => {
        if (message) showToast(message, "error");
      },
      onClose: () => undefined,
      onSuccess: apply,
      toast: showToast,
    });
  }

  const session = draw?.session || null;
  const participants = draw?.participants || [];
  const board = draw?.board;
  const genderOf = (p: (typeof participants)[number]) => genders[p.signupId] ?? p.gender;
  const unsaved = Object.keys(genders).length > 0;
  const missing = participants.filter((p) => !p.gender).length;
  const females = participants.filter((p) => genderOf(p) === "F").length;
  const males = participants.filter((p) => genderOf(p) === "M").length;

  let body: React.ReactNode = null;
  if (!open) body = null;
  else if (error)
    body = (
      <div className="ctl-error">
        {error}{" "}
        <button className="ctl-btn-ghost" type="button" onClick={() => void load()}>
          重試
        </button>
      </div>
    );
  else if (!draw) body = <div className="ctl-loading">讀取中…</div>;
  else if (!session)
    body = (
      <div className="ctl-draw-step">
        <p className="ctl-sub">先鎖定本場正取名單，再逐一標記性別，標完才能開放抽籤。</p>
        <button
          type="button"
          className="ctl-btn is-wide"
          disabled={writing}
          onClick={() => run(() => adminWriteApi.drawPrepare(password, eventId), "已鎖定正取名單")}
        >
          準備抽籤名單
        </button>
      </div>
    );
  else if (session.status === "draft")
    body = (
      <div className="ctl-draw-step">
        <p className="ctl-sub">
          共 {participants.length} 人・女 {females}・男 {males}
          {missing ? `・未標 ${missing}` : ""}
        </p>
        <ul className="ctl-draw-list">
          {participants.map((p) => (
            <li key={p.signupId}>
              <span className="ctl-draw-name">
                {p.name}
                {!p.linked ? <em className="ctl-draw-tag">未連 LINE</em> : null}
              </span>
              {(["F", "M"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ctl-act${genderOf(p) === g ? " is-pay" : ""}`}
                  aria-pressed={genderOf(p) === g}
                  disabled={writing}
                  onClick={() =>
                    setGenders((cur) => {
                      const next = { ...cur };
                      if (p.gender === g) delete next[p.signupId];
                      else next[p.signupId] = g;
                      return next;
                    })
                  }
                >
                  {g === "F" ? "女" : "男"}
                </button>
              ))}
            </li>
          ))}
        </ul>
        <div className="ctl-actions">
          <button
            type="button"
            className="ctl-act"
            disabled={writing}
            onClick={() =>
              run(() => adminWriteApi.drawPrepare(password, eventId), "已依目前正取更新名單")
            }
          >
            依目前正取更新名單
          </button>
          <button
            type="button"
            className="ctl-act is-pay"
            disabled={writing || !unsaved}
            onClick={() =>
              run(
                () =>
                  adminWriteApi.drawGenders(
                    password,
                    eventId,
                    Object.entries(genders).map(([signupId, gender]) => ({ signupId, gender })),
                  ),
                "性別已儲存",
              )
            }
          >
            儲存性別
          </button>
        </div>
        <button
          type="button"
          className="ctl-btn is-wide"
          disabled={writing || unsaved || missing > 0 || participants.length < 2}
          onClick={() => run(() => adminWriteApi.drawOpen(password, eventId), "抽籤已開放")}
        >
          {unsaved ? "先儲存性別" : missing ? `還有 ${missing} 人未標性別` : "開放抽籤"}
        </button>
      </div>
    );
  else if (board) {
    const undrawn = participants.filter((p) => !p.team);
    body = (
      <div className="ctl-draw-step">
        <ol className="ctl-draw-flow" aria-label="流程">
          {V9_DRAW_STAGES.map((label, i) => {
            const now = adminStage(board);
            return (
              <li key={label} className={i < now ? "is-done" : i === now ? "is-now" : ""}>
                {i < now ? "✓ " : ""}
                {label}
              </li>
            );
          })}
        </ol>
        <p className="ctl-sub">
          抽籤進度 {board.drawn}/{board.total}
        </p>
        <div className="ctl-draw-teams">
          {TEAMS.map((key) => {
            const team = board.teams[key];
            return (
              <div key={key} className={`ctl-draw-team is-${key}`}>
                <h3>
                  {TEAM_NAME[key]} {team.members.length}/{team.size}
                  <small>
                    女 {team.femaleDrawn}/{team.femaleSlots}
                  </small>
                </h3>
                <ol>
                  {[...team.members]
                    .sort((a, b) => (team.lineupLocked ? (a.leg ?? 99) - (b.leg ?? 99) : 0))
                    .map((m) => (
                      <li key={m.signupId}>
                        {team.lineupLocked && m.leg ? <b>{m.leg}</b> : null}
                        {m.name}
                        {m.gender === "F" ? <em className="ctl-draw-tag">女</em> : null}
                        {m.drawnBy === "admin" ? <em className="ctl-draw-tag">代抽</em> : null}
                        {m.captain ? <em className="ctl-draw-tag is-cap">隊長</em> : null}
                      </li>
                    ))}
                </ol>
                {team.vote?.open ? (
                  <p className="ctl-sub ctl-draw-vote">
                    <b>
                      選隊長投票中 {team.vote.voted}/{team.vote.voters}
                    </b>
                    {(team.vote.counts || []).map((c) => (
                      <em key={c.signupId} className="ctl-draw-tag">
                        {team.members.find((m) => m.signupId === c.signupId)?.name || "?"} {c.votes}
                      </em>
                    ))}
                  </p>
                ) : team.captainSignupId && team.vote?.captainVotes != null ? (
                  <p className="ctl-sub">
                    投票選出：{team.vote.captainVotes} 票{team.vote.tie ? "（平手抽中）" : ""}
                  </p>
                ) : null}
                <label className="ctl-draw-cap">
                  隊長
                  <select
                    className="ctl-select"
                    value={captains[key]}
                    disabled={writing || team.lineupLocked}
                    onChange={(e) => setCaptains((cur) => ({ ...cur, [key]: e.target.value }))}
                  >
                    <option value="">（未指定）</option>
                    {team.members.map((m) => (
                      <option key={m.signupId} value={m.signupId}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                {team.lineupSaved && !team.lineupLocked ? (
                  <div className="ctl-draw-draft">
                    <span>隊長已儲存（未公開）</span>
                    <ol>
                      {team.lineup.map((id) => (
                        <li key={id}>{team.members.find((m) => m.signupId === id)?.name || "?"}</li>
                      ))}
                    </ol>
                    {team.extraPartnerSignupId ? (
                      <span>
                        最後一棒：1 號＋
                        {team.members.find((m) => m.signupId === team.extraPartnerSignupId)?.name}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <p className="ctl-sub">
                  {team.lineupLocked
                    ? "棒次已鎖定（已公開）"
                    : team.lineupSaved
                      ? "等你確認後鎖定"
                      : "隊長還沒儲存棒次"}
                </p>
                <button
                  type="button"
                  className={`ctl-act${team.lineupLocked ? "" : " is-pay"}`}
                  disabled={
                    writing ||
                    (!team.lineupLocked && !team.lineupSaved) ||
                    (team.lineupLocked && board.score.started)
                  }
                  onClick={() =>
                    run(
                      () =>
                        adminWriteApi.drawLineupLock(password, eventId, key, !team.lineupLocked),
                      team.lineupLocked
                        ? `${TEAM_NAME[key]}棒次已解鎖`
                        : `${TEAM_NAME[key]}棒次已鎖定`,
                    )
                  }
                >
                  {team.lineupLocked
                    ? board.score.started
                      ? "記分中（清除比分才能解鎖）"
                      : "解鎖棒次"
                    : "鎖定棒次"}
                </button>
              </div>
            );
          })}
        </div>
        {TEAMS.some((k) => board.teams[k].vote?.open) ? (
          <button
            type="button"
            className="ctl-act"
            disabled={writing}
            onClick={() =>
              run(() => adminWriteApi.drawVoteClose(password, eventId), "投票已結束，隊長已選出")
            }
          >
            結束投票（最高票當選，平手系統抽）
          </button>
        ) : null}
        <button
          type="button"
          className="ctl-act is-pay"
          disabled={
            writing || TEAMS.every((k) => captains[k] === (board.teams[k].captainSignupId || ""))
          }
          onClick={() =>
            run(
              () =>
                adminWriteApi.drawCaptains(
                  password,
                  eventId,
                  Object.fromEntries(
                    TEAMS.filter(
                      (k) =>
                        !board.teams[k].lineupLocked &&
                        captains[k] !== (board.teams[k].captainSignupId || ""),
                    ).map((k) => [k, captains[k] || null]),
                  ) as { dragon?: string; tiger?: string },
                ),
              "隊長已設定",
            )
          }
        >
          儲存隊長
        </button>
        {undrawn.length ? (
          <div>
            <p className="ctl-sub">還沒抽的人（沒連 LINE 的可由管理員代抽，一樣由系統隨機）：</p>
            <ul className="ctl-draw-list">
              {undrawn.map((p) => (
                <li key={p.signupId}>
                  <span className="ctl-draw-name">
                    {p.name}
                    {!p.linked ? <em className="ctl-draw-tag">未連 LINE</em> : null}
                  </span>
                  <button
                    type="button"
                    className="ctl-act"
                    disabled={writing}
                    onClick={() =>
                      run(
                        () => adminWriteApi.drawFor(password, eventId, p.signupId),
                        `已幫 ${p.name} 代抽`,
                      )
                    }
                  >
                    代抽
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <ScoreConsole
          score={board.score}
          writing={writing}
          onTarget={(target) =>
            run(() => adminWriteApi.drawTarget(password, eventId, target), `目標分數 ${target}`)
          }
          onScore={(team) =>
            run(() => adminWriteApi.drawScore(password, eventId, team), `${TEAM_NAME[team]} +1`)
          }
          onUndo={() => run(() => adminWriteApi.drawScoreUndo(password, eventId), "已復原上一分")}
          onClear={() => run(() => adminWriteApi.drawScoreClear(password, eventId), "比分已清除")}
        />
      </div>
    );
  }

  return (
    <section className="ctl-card ctl-draw">
      <div className="ctl-card-title">
        <h2>分組抽籤</h2>
        <button className="ctl-btn-ghost" type="button" onClick={() => setOpen((v) => !v)}>
          {open ? "收合" : "打開"}
        </button>
      </div>
      {open ? (
        <>
          {body}
          {session ? (
            <div className="ctl-draw-foot">
              <div className="ctl-draw-link">
                <span>抽籤頁連結</span>
                <code>{drawLink(eventId)}</code>
                <button
                  type="button"
                  className="ctl-act"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(drawLink(eventId))
                      .then(() => showToast("已複製連結"))
                      .catch(() => showToast("複製失敗，請長按連結複製", "error"));
                  }}
                >
                  複製
                </button>
              </div>
              <div className="ctl-draw-link">
                <span>公開比分看板（不用登入）</span>
                <code>{scoreLink(eventId)}</code>
                <button
                  type="button"
                  className="ctl-act"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(scoreLink(eventId))
                      .then(() => showToast("已複製連結"))
                      .catch(() => showToast("複製失敗，請長按連結複製", "error"));
                  }}
                >
                  複製
                </button>
              </div>
              <button
                type="button"
                className={`ctl-btn-ghost is-danger${resetArmed ? " is-armed" : ""}`}
                disabled={writing}
                onClick={() => {
                  if (!resetArmed) {
                    setResetArmed(true);
                    return;
                  }
                  void run(() => adminWriteApi.drawReset(password, eventId), "抽籤已重置");
                }}
              >
                {resetArmed
                  ? "再按一次確認重置（清空抽籤、隊長、棒次、比分；保留性別）"
                  : "重置抽籤"}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      <Toast toast={toast} />
    </section>
  );
}

// Relay score (Worker V6-050): +1 per point, undo, clear (two taps); the
// target can change until the first point. The Worker works out legs and
// pairs; this only shows them.
function ScoreConsole({
  score,
  writing,
  onTarget,
  onScore,
  onUndo,
  onClear,
}: {
  score: AdminDrawScore;
  writing: boolean;
  onTarget: (target: number) => void;
  onScore: (team: AdminDrawTeamKey) => void;
  onUndo: () => void;
  onClear: () => void;
}) {
  const [clearArmed, setClearArmed] = useState(false);
  if (!score.ready) {
    return (
      <div className="ctl-score">
        <h3>記分</h3>
        <p className="ctl-sub">兩隊棒次都鎖定後才能開始記分。</p>
      </div>
    );
  }
  const leg = score.legs[score.currentLeg - 1];
  const pair = (team: AdminDrawTeamKey) =>
    leg?.pairs[team].map((p) => p.name || "未指定").join("＋") || "—";
  return (
    <div className="ctl-score">
      <h3>記分</h3>
      <div className="ctl-score-total">
        {TEAMS.map((team) => (
          <div key={team} className={`is-${team}${score.winner === team ? " is-win" : ""}`}>
            <span>{TEAM_NAME[team]}</span>
            <strong>{score.totals[team]}</strong>
          </div>
        ))}
      </div>
      <p className="ctl-sub">
        {score.winner
          ? `${TEAM_NAME[score.winner]}先到 ${score.target} 分，比賽結束（可復原修正）`
          : `第 ${score.currentLeg} 棒／共 ${score.legCount} 棒・場上：龍 ${pair("dragon")}｜虎 ${pair("tiger")}`}
      </p>
      {!score.started ? (
        <label className="ctl-draw-cap">
          目標分數
          <select
            className="ctl-select"
            value={score.target}
            disabled={writing}
            onChange={(e) => onTarget(Number(e.target.value))}
          >
            {[40, 50, 60, 70, 80, 90, 100].map((n) => (
              <option key={n} value={n}>
                {n} 分
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="ctl-score-plus">
        {TEAMS.map((team) => (
          <button
            key={team}
            type="button"
            className={`is-${team}`}
            disabled={writing || Boolean(score.winner)}
            onClick={() => onScore(team)}
          >
            {TEAM_NAME[team]} ＋1
          </button>
        ))}
      </div>
      <div className="ctl-actions">
        <button
          type="button"
          className="ctl-act"
          disabled={writing || !score.started}
          onClick={onUndo}
        >
          復原上一分
        </button>
        <button
          type="button"
          className={`ctl-act is-danger${clearArmed ? " is-armed" : ""}`}
          disabled={writing || !score.started}
          onClick={() => {
            if (!clearArmed) {
              setClearArmed(true);
              return;
            }
            setClearArmed(false);
            onClear();
          }}
        >
          {clearArmed ? "再按一次清除比分" : "清除比分"}
        </button>
      </div>
    </div>
  );
}
