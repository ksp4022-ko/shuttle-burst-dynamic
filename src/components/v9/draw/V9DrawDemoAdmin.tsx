// DRAW-V9 示範模式「管理員視角」: what the admin does in V10, on the demo data
// (src/lib/v9-draw-demo.ts): draw for others, pick captains, lock / unlock
// orders, set the target and keep score (+1, undo, clear).
import { useCallback, useEffect, useState } from "react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";
import {
  demoAdmin,
  demoAdminCaptain,
  demoAdminClear,
  demoAdminDrawAllOthers,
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
                    {t.captainSignupId ? "隊長還沒儲存棒次" : "先指定隊長"}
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
      {error ? <div className="v9d-notice">{error}</div> : null}
    </section>
  );
}
