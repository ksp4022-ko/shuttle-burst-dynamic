// DRAW-V9 換棒提醒: when the score moves on to the next leg (either team first
// reaching the next multiple of 10), a big centre pop-up shows both teams on
// a diagonal (龍隊 top-left, 虎隊 bottom-right): who goes off (slides out,
// struck through), who stays (續打) and who comes on (drops in, gold). Not on
// the first load, not when an undo goes back a leg, not when the game is
// over; a jump over several legs shows the newest. Closed with 知道了.
import { useEffect, useRef, useState } from "react";
import type { V9RelayPair, V9RelayScore, V9RelayTeam } from "@/lib/v9-relay";
import { V9_DRAW_TEAM_NAME } from "@/lib/v9-draw";

const TEAMS: V9RelayTeam[] = ["dragon", "tiger"];

export type V9LegSwapInfo = {
  leg: number;
  totals: Record<V9RelayTeam, number>;
  teams: Record<V9RelayTeam, { off: string[]; stay: string[]; on: string[] }>;
};

const idOf = (p: V9RelayPair[number]) => p.signupId || `name:${p.name}`;
const nameOf = (p: V9RelayPair[number]) => p.name || "未指定";

function diff(before: V9RelayPair, after: V9RelayPair) {
  const was = new Set(before.map(idOf));
  const now = new Set(after.map(idOf));
  return {
    off: before.filter((p) => !now.has(idOf(p))).map(nameOf),
    stay: after.filter((p) => was.has(idOf(p))).map(nameOf),
    on: after.filter((p) => !was.has(idOf(p))).map(nameOf),
  };
}

// Watches the score; returns the swap to show (null = none) and a closer.
export function useV9LegSwap(score: V9RelayScore | null | undefined) {
  const [swap, setSwap] = useState<V9LegSwapInfo | null>(null);
  const seen = useRef<number | null>(null);
  const ready = Boolean(score?.ready);
  const leg = score?.currentLeg ?? 0;

  useEffect(() => {
    if (!score || !ready) {
      seen.current = null;
      return;
    }
    const before = seen.current;
    seen.current = leg;
    // First look: remember where we are, show nothing.
    if (before === null) return;
    if (leg < before) {
      // Undone back to an earlier leg: drop a pop-up that no longer holds.
      setSwap((cur) => (cur && cur.leg > leg ? null : cur));
      return;
    }
    if (leg === before || score.winner) return;
    const from = score.legs[leg - 2];
    const to = score.legs[leg - 1];
    if (!from || !to) return;
    setSwap({
      leg,
      totals: { ...score.totals },
      teams: {
        dragon: diff(from.pairs.dragon, to.pairs.dragon),
        tiger: diff(from.pairs.tiger, to.pairs.tiger),
      },
    });
    // Only the leg change matters; the rest of the score is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, leg, score?.winner]);

  // Game over while it is open: the winner takes over.
  useEffect(() => {
    if (score?.winner) setSwap(null);
  }, [score?.winner]);

  return { swap, close: () => setSwap(null) };
}

export function V9LegSwapPopup({ swap, onClose }: { swap: V9LegSwapInfo; onClose: () => void }) {
  return (
    <div
      className="v9d-swap"
      role="dialog"
      aria-modal="true"
      aria-label={`換棒，第 ${swap.leg} 棒`}
    >
      <div className="v9d-swap-card" key={swap.leg}>
        <p className="v9d-swap-kicker">換棒！</p>
        <h2 className="v9d-swap-title">第 {swap.leg} 棒</h2>
        <p className="v9d-swap-score">
          <b className="is-dragon">龍 {swap.totals.dragon}</b>
          <span>：</span>
          <b className="is-tiger">{swap.totals.tiger} 虎</b>
        </p>
        <div className="v9d-swap-stage">
          {TEAMS.map((team) => {
            const t = swap.teams[team];
            return [
              team === "tiger" ? (
                <div key="vs" className="v9d-swap-vs" aria-hidden="true">
                  <span>VS</span>
                </div>
              ) : null,
              <section key={team} className={`v9d-swap-team is-${team}`}>
                <h3>{V9_DRAW_TEAM_NAME[team]}</h3>
                <ul>
                  {t.off.map((name) => (
                    <li key={`off-${name}`} className="is-off">
                      <em>↓ 下場</em>
                      <b>{name}</b>
                    </li>
                  ))}
                  {t.stay.map((name) => (
                    <li key={`stay-${name}`} className="is-stay">
                      <em>續打</em>
                      <b>{name}</b>
                    </li>
                  ))}
                  {t.on.map((name) => (
                    <li key={`on-${name}`} className="is-on">
                      <em>↑ 上場</em>
                      <b>{name}</b>
                    </li>
                  ))}
                </ul>
              </section>,
            ];
          })}
        </div>
        <button type="button" className="v9d-btn is-draw v9d-swap-ok" onClick={onClose}>
          知道了
        </button>
      </div>
    </div>
  );
}
