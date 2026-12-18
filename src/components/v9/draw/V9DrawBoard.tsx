// DRAW-V9 board (both teams, progress; orders only once the admin locked
// them) and the relay score view (big score, leg, pairs on court, each leg's
// pair points, and the pair ranking: points for / against / net).
import type { V9DrawBoard as Board, V9DrawTeam, V9DrawTeamKey } from "@/lib/v9-draw";
import { V9_DRAW_TEAM_NAME } from "@/lib/v9-draw";
import type { V9RelayScore } from "@/lib/v9-relay";

const ART = `${import.meta.env.BASE_URL}v9/mascot/`;
const TEAMS: V9DrawTeamKey[] = ["dragon", "tiger"];

function sortedMembers(team: V9DrawTeam) {
  if (!team.lineupLocked) return team.members;
  return [...team.members].sort((a, b) => (a.leg ?? 99) - (b.leg ?? 99));
}

function lineupNote(team: V9DrawTeam) {
  if (team.lineupLocked) return "棒次已鎖定";
  if (team.lineupSaved) return "隊長排定中（管理員鎖定後公開）";
  if (team.captainSignupId) return "等隊長排棒次";
  return "等管理員指定隊長";
}

export function V9DrawTeams({ board, meId }: { board: Board; meId?: string }) {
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
                  <li key={member.signupId} className={member.signupId === meId ? "is-me" : ""}>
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
              {team.members.length >= team.size ? (
                <p className="v9d-locked">{lineupNote(team)}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function pairText(pair: { name: string }[]) {
  return pair.map((p) => p.name || "未指定").join("＋") || "—";
}

type PairRow = {
  team: V9DrawTeamKey;
  leg: number;
  pair: string;
  for: number;
  against: number;
};

function pairRows(score: V9RelayScore): PairRow[] {
  const rows: PairRow[] = [];
  for (const leg of score.legs) {
    if (!leg.points) continue;
    for (const team of TEAMS) {
      const other = team === "dragon" ? "tiger" : "dragon";
      rows.push({
        team,
        leg: leg.leg,
        pair: pairText(leg.pairs[team]),
        for: leg.points[team],
        against: leg.points[other],
      });
    }
  }
  return rows.sort((a, b) => b.for - b.against - (a.for - a.against) || b.for - a.for);
}

export function V9ScoreView({
  score,
  compact = false,
}: {
  score: V9RelayScore;
  compact?: boolean;
}) {
  if (!score.ready) {
    return (
      <section className="v9d-score is-waiting">
        <h2>比分看板</h2>
        <p className="v9d-small">兩隊棒次由管理員鎖定後才會公布搭檔並開始記分。</p>
      </section>
    );
  }
  const current = score.legs[score.currentLeg - 1];
  const rows = pairRows(score);
  return (
    <section className={`v9d-score${score.winner ? " is-over" : ""}`} aria-live="polite">
      <div className="v9d-score-top">
        {TEAMS.map((team) => (
          <div
            key={team}
            className={`v9d-score-side is-${team}${score.winner === team ? " is-win" : ""}`}
          >
            <span>{V9_DRAW_TEAM_NAME[team]}</span>
            <strong>{score.totals[team]}</strong>
          </div>
        ))}
      </div>
      <p className="v9d-score-meta">
        {score.winner
          ? `${V9_DRAW_TEAM_NAME[score.winner]}先到 ${score.target} 分，獲勝！`
          : `第 ${score.currentLeg} 棒／共 ${score.legCount} 棒・打到 ${score.target} 分`}
      </p>
      {current && !score.winner ? (
        <div className="v9d-oncourt">
          {TEAMS.map((team) => (
            <div key={team} className={`is-${team}`}>
              <span>場上</span>
              <b>{pairText(current.pairs[team])}</b>
            </div>
          ))}
        </div>
      ) : null}
      {compact ? null : (
        <>
          <table className="v9d-legs">
            <thead>
              <tr>
                <th>棒</th>
                <th>龍隊搭檔</th>
                <th>分</th>
                <th>虎隊搭檔</th>
                <th>分</th>
              </tr>
            </thead>
            <tbody>
              {score.legs.map((leg) => (
                <tr
                  key={leg.leg}
                  className={leg.playing ? "is-playing" : leg.points ? "" : "is-later"}
                >
                  <td>{leg.leg}</td>
                  <td>{pairText(leg.pairs.dragon)}</td>
                  <td className="is-num">{leg.points ? leg.points.dragon : ""}</td>
                  <td>{pairText(leg.pairs.tiger)}</td>
                  <td className="is-num">{leg.points ? leg.points.tiger : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length ? (
            <div className="v9d-rank">
              <h3>每組得分排行</h3>
              <ol>
                {rows.map((row) => (
                  <li key={`${row.team}-${row.leg}`} className={`is-${row.team}`}>
                    <span className="v9d-rank-team">{row.team === "dragon" ? "龍" : "虎"}</span>
                    <span className="v9d-name">
                      第 {row.leg} 棒 {row.pair}
                    </span>
                    <span className="v9d-rank-num">
                      得 {row.for}・失 {row.against}・
                      <b>
                        {row.for - row.against > 0 ? "+" : ""}
                        {row.for - row.against}
                      </b>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
