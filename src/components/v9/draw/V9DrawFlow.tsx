// DRAW-V9 流程: the shared progress bar (報名 → 抽籤 → 選隊長 → 排棒次 →
// 比賽), the 選隊長 vote card, the card the others see while their captain
// sets the order, and the pop-ups shown to everyone when the stage moves on
// (not on the first load; a jump over several stages shows the newest).
import { useEffect, useRef, useState } from "react";
import {
  V9_DRAW_TEAM_NAME,
  type V9DrawBoard,
  type V9DrawTeam,
  type V9DrawTeamKey,
} from "@/lib/v9-draw";
import { V9_DRAW_STAGES, v9DrawStage, type V9DrawStage } from "@/lib/v9-draw-stage";

const TEAMS: V9DrawTeamKey[] = ["dragon", "tiger"];

export function V9DrawSteps({ stage }: { stage: V9DrawStage }) {
  return (
    <ol className="v9d-steps" aria-label={`流程：目前在「${V9_DRAW_STAGES[stage]}」`}>
      <i className="v9d-steps-fill" style={{ width: `${(stage / 4) * 80}%` }} aria-hidden="true" />
      {V9_DRAW_STAGES.map((label, i) => (
        <li
          key={label}
          className={i < stage ? "is-done" : i === stage ? "is-now" : ""}
          aria-current={i === stage ? "step" : undefined}
        >
          <em>{i < stage ? "✓" : i + 1}</em>
          {label}
        </li>
      ))}
    </ol>
  );
}

const nameIn = (team: V9DrawTeam, id: string | null) =>
  team.members.find((m) => m.signupId === id)?.name || "";

function captainLine(team: V9DrawTeam) {
  const v = team.vote;
  if (!v || v.captainVotes === null) return "";
  return v.tie ? `${v.captainVotes} 票（平手抽中）` : `${v.captainVotes} 票`;
}

// 選隊長: my team's teammates, tap to vote (can change until it closes).
export function V9DrawVote({
  board,
  team,
  myVote,
  meId,
  onVote,
}: {
  board: V9DrawBoard;
  team: V9DrawTeamKey;
  myVote: string | null;
  meId: string;
  onVote: (candidate: string) => Promise<void>;
}) {
  const t = board.teams[team];
  const other = team === "dragon" ? "tiger" : "dragon";
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const vote = t.vote;
  if (t.captainSignupId) {
    const otherTeam = board.teams[other];
    return (
      <section className={`v9d-stage-card is-${team}`} id="v9d-vote">
        <h2>{V9_DRAW_TEAM_NAME[team]}隊長出爐</h2>
        <p className="v9d-vote-winner">
          <b>{nameIn(t, t.captainSignupId)}</b>
          <span>{captainLine(t)}</span>
        </p>
        {!otherTeam.captainSignupId ? (
          <p className="v9d-small">
            等{V9_DRAW_TEAM_NAME[other]}投完票（{otherTeam.vote?.voted ?? 0}／
            {otherTeam.vote?.voters ?? otherTeam.members.length}），就會進入排棒次。
          </p>
        ) : null}
      </section>
    );
  }
  const voters = vote?.voters ?? t.members.length;
  const voted = vote?.voted ?? 0;
  return (
    <section className={`v9d-stage-card is-${team}`} id="v9d-vote">
      <h2>投票選出{V9_DRAW_TEAM_NAME[team]}隊長</h2>
      <div className="v9d-vote-progress">
        <span>已投</span>
        <div className="v9d-vote-bar">
          <i style={{ width: `${voters ? (voted / voters) * 100 : 0}%` }} />
        </div>
        <span>
          {voted}／{voters}
        </span>
      </div>
      <ul className="v9d-vote-list">
        {t.members.map((m) => {
          const mine = myVote === m.signupId;
          return (
            <li key={m.signupId} className={mine ? "is-mine" : ""}>
              <span className="v9d-vote-av" aria-hidden="true">
                {m.name.slice(0, 1)}
              </span>
              <b>
                {m.name}
                {m.signupId === meId ? <em className="v9d-tag is-cap">我</em> : null}
              </b>
              <button
                type="button"
                disabled={Boolean(sending) || !vote?.open}
                aria-pressed={mine}
                onClick={async () => {
                  setSending(m.signupId);
                  setError("");
                  try {
                    await onVote(m.signupId);
                  } catch (reason) {
                    setError((reason as Error)?.message || "投票失敗，請再試一次。");
                  } finally {
                    setSending(null);
                  }
                }}
              >
                {sending === m.signupId ? "送出中…" : mine ? "已投 ✓" : "投他"}
              </button>
            </li>
          );
        })}
      </ul>
      {error ? <div className="v9d-notice">{error}</div> : null}
      <p className="v9d-small">
        每人一票，可以投自己；投完前可以改票。全隊投完自動揭曉，平手由系統抽一位。
      </p>
    </section>
  );
}

// 排棒次 for everyone but the captain.
export function V9DrawLineupWait({ team }: { team: V9DrawTeam }) {
  return (
    <section className="v9d-stage-card v9d-stage-wait">
      <h2>隊長 {nameIn(team, team.captainSignupId)} 排棒次中</h2>
      <div className="v9d-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <p className="v9d-small">
        {team.lineupLocked
          ? "你們隊的棒次已鎖定，等另一隊鎖定後就公布、開始比賽。"
          : "管理員鎖定後會公布棒次，到時候這裡會跳提醒。"}
      </p>
    </section>
  );
}

type StagePop = { stage: V9DrawStage; board: V9DrawBoard };

// Watches the stage; returns the pop-up to show and a closer.
export function useV9DrawStagePop(board: V9DrawBoard | null | undefined, resetKey: number) {
  const [pop, setPop] = useState<StagePop | null>(null);
  const seen = useRef<number | null>(null);
  const stage = board ? v9DrawStage(board) : null;
  useEffect(() => {
    seen.current = null;
    setPop(null);
  }, [resetKey]);
  useEffect(() => {
    if (!board || stage === null) return;
    const before = seen.current;
    seen.current = stage;
    if (before === null || stage <= before) {
      if (before !== null && stage < before) setPop(null);
      return;
    }
    if (stage >= 2) setPop({ stage, board });
    // Only the stage change matters; the board is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  return { pop, close: () => setPop(null) };
}

export function V9DrawStagePopup({
  pop,
  onClose,
  onVote,
}: {
  pop: StagePop;
  onClose: () => void;
  onVote: () => void;
}) {
  if (pop.stage === 3) {
    return (
      <div className="v9d-swap" role="dialog" aria-modal="true" aria-label="隊長出爐">
        <div className="v9d-stagepop is-result">
          {TEAMS.map((team) => {
            const t = pop.board.teams[team];
            const half = (
              <div key={team} className={`v9d-stagepop-half is-${team}`}>
                <span className="v9d-stagepop-team">{V9_DRAW_TEAM_NAME[team]}隊長</span>
                <b>{nameIn(t, t.captainSignupId)}</b>
                {captainLine(t) ? (
                  <span className="v9d-stagepop-votes">{captainLine(t)}</span>
                ) : null}
              </div>
            );
            return team === "tiger"
              ? [
                  <div key="stamp" className="v9d-stagepop-stamp">
                    隊長出爐
                  </div>,
                  half,
                ]
              : half;
          })}
          <button type="button" className="v9d-btn is-draw v9d-stagepop-ok" onClick={onClose}>
            好，開始排棒次
          </button>
        </div>
      </div>
    );
  }
  const vote = pop.stage === 2;
  return (
    <div
      className="v9d-swap"
      role="dialog"
      aria-modal="true"
      aria-label={vote ? "抽籤完成" : "比賽開始"}
    >
      <div className="v9d-stagepop is-stage">
        <div className="v9d-stagepop-stamp is-inline">{vote ? "抽籤完成" : "棒次公布"}</div>
        <p className="v9d-stagepop-big">
          {vote ? (
            <>
              現在請投票
              <br />
              選出你們隊的隊長
            </>
          ) : (
            "比賽開始！"
          )}
        </p>
        <p className="v9d-stagepop-sm">
          {vote
            ? "每人一票，可以投自己；投完前可以改票。"
            : "兩隊棒次已公布，比分看板每 10 分會跳換棒提醒。"}
        </p>
        <button
          type="button"
          className="v9d-btn is-draw v9d-stagepop-ok"
          onClick={vote ? onVote : onClose}
        >
          {vote ? "去投票" : "Ready. Go!"}
        </button>
      </div>
    </div>
  );
}
