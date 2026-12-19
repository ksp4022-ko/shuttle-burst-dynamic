// DRAW-V9 示範模式「管理員視角」: what the admin does in V10, on the demo data
// (src/lib/v9-draw-demo.ts): mark each player 女 / 男 and open the draw
// (LINE has no gender, so the admin marks it; earlier marks are remembered),
// draw for others, pick captains, lock / unlock orders, set the target and
// keep score (+1, undo, clear); 重設抽籤 goes back to the marking.
import { useCallback, useEffect, useState } from "react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";
import {
  demoAdmin,
  demoAdminBackToDraft,
  demoAdminMark,
  demoAdminOpen,
  demoAdminCaptain,
  demoAdminClear,
  demoAdminDrawAllOthers,
  demoAdminCloseVote,
  demoAdminDrawFor,
  demoAdminLock,
  demoAdminScore,
  demoAdminTarget,
  demoAdminUndo,
  type V9DemoAdmin,
} from "@/lib/v9-draw-demo";
import { V9ScoreView } from "./V9DrawBoard";

const TEAMS: V9DrawTeamKey[] = ["dragon", "tiger"];

export function V9DrawDemoAdmin({ onChanged }: { onChanged: () => void }) {
  const [data, setData] = useState<V9DemoAdmin | null>(null);
  const [error, setError] = useState("");
  const [clearArmed, setClearArmed] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);

  const refresh = useCallback(() => setData(demoAdmin()), []);
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 1500);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const run = (work: () => V9DemoAdmin) => {
    setError("");
    try {
      setData(work());
      onChanged();
    } catch (reason) {
      setError((reason as Error).message || "操作失敗。");
    }
  };

  if (!data) return null;
  const { board, undrawn } = data;
  if (data.status === "draft") {
    const { people } = data;
    const women = people.filter((p) => p.gender === "F").length;
    const men = people.filter((p) => p.gender === "M").length;
    const missing = people.length - women - men;
    return (
      <section className="v9d-admin">
        <h2>管理員視角（示範）</h2>
        <p className="v9d-small">
          正式版在 V10「當次聚會」的「分組抽籤」卡操作；這裡用示範資料試同樣的步驟。
        </p>
        <div className="v9d-admin-block">
          <h3>1. 標記性別</h3>
          <p className="v9d-small v9d-left">
            LINE
            帳號沒有性別資料，請依報名名字幫每個人點「女／男」。標過一次會記住，下次抽籤自動帶入（標「上次」的就是帶入的）。開放時女生會平均分到兩隊。
          </p>
          <p className="v9d-gender-sum">
            共 {people.length} 人・女 {women}・男 {men}
            {missing ? <b>・未標 {missing}</b> : null}
          </p>
          <ul className="v9d-gender-list">
            {people.map((p) => (
              <li key={p.signupId} className={p.gender ? "" : "is-missing"}>
                <span className="v9d-name">
                  {p.name}
                  {p.remembered ? <em className="v9d-tag">上次</em> : null}
                </span>
                {(["F", "M"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`v9d-gender-btn is-${g}`}
                    aria-pressed={p.gender === g}
                    onClick={() => run(() => demoAdminMark(p.signupId, g))}
                  >
                    {g === "F" ? "女" : "男"}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </div>
        <div className="v9d-admin-block">
          <h3>2. 開放抽籤</h3>
          <button
            type="button"
            className="v9d-btn is-draw"
            disabled={missing > 0}
            onClick={() => run(demoAdminOpen)}
          >
            {missing ? `還有 ${missing} 人未標性別` : "開放抽籤"}
          </button>
          <p className="v9d-small">
            {women % 2
              ? `女生 ${women} 人：一隊 ${Math.ceil(women / 2)} 位、一隊 ${Math.floor(women / 2)} 位（多的那位隨機）。`
              : `女生 ${women} 人：兩隊各 ${women / 2} 位。`}
          </p>
        </div>
        {error ? <div className="v9d-notice">{error}</div> : null}
      </section>
    );
  }
  const score = board.score;
  const scoreUrl = `${import.meta.env.BASE_URL}v9test/score/?demo=1`;
  return (
    <section className="v9d-admin">
      <h2>管理員視角（示範）</h2>
      <p className="v9d-small">
        正式版在 V10「當次聚會」的「分組抽籤」卡操作；這裡用示範資料試同樣的步驟。
      </p>

      <div className="v9d-admin-block">
        <h3>
          抽籤進度 {board.drawn}/{board.total}
        </h3>
        {undrawn.length ? (
          <>
            <ul className="v9d-admin-list">
              {undrawn.map((p) => (
                <li key={p.signupId}>
                  <span className="v9d-name">{p.name}</span>
                  <button type="button" onClick={() => run(() => demoAdminDrawFor(p.signupId))}>
                    代抽
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="v9d-mini" onClick={() => run(demoAdminDrawAllOthers)}>
              其他人一次抽完
            </button>
          </>
        ) : (
          <p className="v9d-small">全部抽完了。</p>
        )}
      </div>

      <div className="v9d-admin-block">
        <h3>隊長與棒次</h3>
        {TEAMS.some((team) => board.teams[team].vote?.open) ? (
          <div className="v9d-admin-vote">
            <p className="v9d-small v9d-left">
              選隊長投票中：全隊投完會自動揭曉；也可以現在結束（最高票當選，平手由系統抽）。
            </p>
            <button
              type="button"
              className="v9d-mini is-on"
              onClick={() => run(demoAdminCloseVote)}
            >
              結束投票
            </button>
          </div>
        ) : null}
        <div className="v9d-admin-teams">
          {TEAMS.map((team) => {
            const t = board.teams[team];
            const names = new Map(t.members.map((m) => [m.signupId, m.name]));
            return (
              <div key={team} className={`v9d-admin-team is-${team}`}>
                <h4>
                  {V9_DRAW_TEAM_NAME[team]} {t.members.length}/{t.size}
                  <small>
                    女 {t.femaleDrawn}/{t.femaleSlots}
                  </small>
                </h4>
                <label>
                  隊長
                  <select
                    value={t.captainSignupId || ""}
                    disabled={t.lineupLocked || t.members.length === 0}
                    onChange={(e) => run(() => demoAdminCaptain(team, e.target.value || null))}
                  >
                    <option value="">（未指定）</option>
                    {t.members.map((m) => (
                      <option key={m.signupId} value={m.signupId}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                {t.vote?.open ? (
                  <div className="v9d-admin-tally">
                    <b>
                      投票 {t.vote.voted}／{t.vote.voters}
                    </b>
                    {(t.vote.counts || []).map((c) => (
                      <span key={c.signupId}>
                        {names.get(c.signupId)} {c.votes}
                      </span>
                    ))}
                  </div>
                ) : t.captainSignupId && t.vote?.captainVotes != null ? (
                  <p className="v9d-small v9d-left">
                    投票選出：{t.vote.captainVotes} 票{t.vote.tie ? "（平手抽中）" : ""}
                  </p>
                ) : null}
                <ul className="v9d-admin-members">
                  {t.members.map((m) => (
                    <li key={m.signupId}>
                      {m.name}
                      {m.gender === "F" ? <em className="v9d-tag is-f">女</em> : null}
                      {m.captain ? <em className="v9d-tag is-cap">隊長</em> : null}
                    </li>
                  ))}
                </ul>
                {t.lineupSaved ? (
                  <div className="v9d-admin-draft">
                    <span>{t.lineupLocked ? "棒次（已公開）" : "隊長已儲存（未公開）"}</span>
                    <ol className="v9d-admin-order">
                      {t.lineup.map((id) => (
                        <li key={id}>{names.get(id)}</li>
                      ))}
                      {t.extraPartnerSignupId ? (
                        <li className="is-extra">
                          最後一棒：1 號＋{names.get(t.extraPartnerSignupId)}
                        </li>
                      ) : null}
                    </ol>
                  </div>
                ) : (
                  <p className="v9d-small">
                    {t.captainSignupId ? "隊長還沒儲存棒次" : "等選出隊長"}
                  </p>
                )}
                <button
                  type="button"
                  className={`v9d-mini${t.lineupLocked ? " is-on" : ""}`}
                  disabled={!t.lineupSaved || (t.lineupLocked && score.started)}
                  onClick={() => run(() => demoAdminLock(team, !t.lineupLocked))}
                >
                  {t.lineupLocked ? (score.started ? "已鎖定（記分中）" : "解鎖棒次") : "鎖定棒次"}
                </button>
                {t.lineupLocked && score.started ? (
                  <p className="v9d-small">要改棒次請先清除比分。</p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="v9d-admin-block">
        <h3>記分</h3>
        {!score.ready ? (
          <p className="v9d-small">兩隊棒次都鎖定後才能開始記分。</p>
        ) : (
          <>
            {!score.started ? (
              <label className="v9d-extra">
                目標分數
                <select
                  value={score.target}
                  onChange={(e) => run(() => demoAdminTarget(Number(e.target.value)))}
                >
                  {[50, 60, 70, 80, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} 分
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="v9d-plus">
              {TEAMS.map((team) => (
                <button
                  key={team}
                  type="button"
                  className={`is-${team}`}
                  disabled={Boolean(score.winner)}
                  onClick={() => run(() => demoAdminScore(team))}
                >
                  {V9_DRAW_TEAM_NAME[team]} ＋1
                </button>
              ))}
            </div>
            <div className="v9d-admin-row">
              <button
                type="button"
                className="v9d-mini"
                disabled={!score.started}
                onClick={() => run(demoAdminUndo)}
              >
                復原上一分
              </button>
              <button
                type="button"
                className={`v9d-mini${clearArmed ? " is-danger" : ""}`}
                disabled={!score.started}
                onClick={() => {
                  if (!clearArmed) {
                    setClearArmed(true);
                    return;
                  }
                  setClearArmed(false);
                  run(demoAdminClear);
                }}
              >
                {clearArmed ? "再按一次清除比分" : "清除比分"}
              </button>
              <a className="v9d-mini" href={scoreUrl} target="_blank" rel="noreferrer">
                開比分看板
              </a>
            </div>
            <V9ScoreView score={score} compact />
          </>
        )}
      </div>
      <div className="v9d-admin-block">
        <button
          type="button"
          className={`v9d-mini${resetArmed ? " is-danger" : ""}`}
          onClick={() => {
            if (!resetArmed) {
              setResetArmed(true);
              return;
            }
            setResetArmed(false);
            run(demoAdminBackToDraft);
          }}
        >
          {resetArmed ? "再按一次：清掉抽籤結果，回到標記性別" : "重設抽籤（回到標記性別）"}
        </button>
      </div>
      {error ? <div className="v9d-notice">{error}</div> : null}
    </section>
  );
}
