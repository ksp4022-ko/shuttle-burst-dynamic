// DRAW-V9 換棒提醒: when the score moves on to the next leg (either team first
// reaching the next multiple of 10), a centre pop-up puts the exchange first:
// for each team (龍隊 offset left, 虎隊 offset right, a diagonal) the player
// going off ⇄ the player coming on, each with their 棒次 number so everyone
// knows their place, and who stays on (續打). The one going off is only
// dimmed (never struck through). Not on the first load, not when an undo goes
// back a leg, not when the game is over; a jump over several legs shows the
// newest. Closed with 知道了.
import { useEffect, useRef, useState } from "react";
import type { V9RelayLeg, V9RelayPair, V9RelayScore, V9RelayTeam } from "@/lib/v9-relay";
import { V9_DRAW_TEAM_NAME } from "@/lib/v9-draw";

const TEAMS: V9RelayTeam[] = ["dragon", "tiger"];

type SwapPlayer = { name: string; no: number | null };

export type V9LegSwapInfo = {
  leg: number;
  totals: Record<V9RelayTeam, number>;
  teams: Record<V9RelayTeam, { off: SwapPlayer[]; stay: SwapPlayer[]; on: SwapPlayer[] }>;
};

const idOf = (p: V9RelayPair[number]) => p.signupId || `name:${p.name}`;

// Each player's 棒次 from the rotation: leg k is (k, k+1), so the first of
// leg k is player k; the last players may only ever be second.
function orderNumbers(legs: V9RelayLeg[], team: V9RelayTeam) {
  const no = new Map<string, number>();
  legs.forEach((leg, k) => {
    const first = leg.pairs[team][0];
    if (first && !no.has(idOf(first))) no.set(idOf(first), k + 1);
  });
  legs.forEach((leg, k) => {
    const second = leg.pairs[team][1];
    if (second && !no.has(idOf(second))) no.set(idOf(second), k + 2);
  });
  return no;
}

function diff(before: V9RelayPair, after: V9RelayPair, no: Map<string, number>) {
  const was = new Set(before.map(idOf));
  const now = new Set(after.map(idOf));
  const player = (p: V9RelayPair[number]) => ({
    name: p.name || "未指定",
    no: no.get(idOf(p)) ?? null,
  });
  return {
    off: before.filter((p) => !now.has(idOf(p))).map(player),
    stay: after.filter((p) => was.has(idOf(p))).map(player),
    on: after.filter((p) => !was.has(idOf(p))).map(player),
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
        dragon: diff(from.pairs.dragon, to.pairs.dragon, orderNumbers(score.legs, "dragon")),
        tiger: diff(from.pairs.tiger, to.pairs.tiger, orderNumbers(score.legs, "tiger")),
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

function Player({ p, kind }: { p: SwapPlayer; kind: "off" | "on" | "stay" }) {
  return (
    <span className={`v9d-swap-player is-${kind}`}>
      <span className="v9d-swap-no">
        <small>棒次</small>
        {p.no ?? "–"}
      </span>
      <b>{p.name}</b>
    </span>
  );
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
        <header className="v9d-swap-head">
          <h2>換棒</h2>
          <div>
            <span className="v9d-swap-leg">第 {swap.leg} 棒開始</span>
            <span className="v9d-swap-score">
              <b className="is-dragon">龍 {swap.totals.dragon}</b>：
              <b className="is-tiger">{swap.totals.tiger} 虎</b>
            </span>
          </div>
        </header>
        {TEAMS.map((team) => {
          const t = swap.teams[team];
          const rows = Math.max(t.off.length, t.on.length);
          return (
            <section key={team} className={`v9d-swap-team is-${team}`}>
              <h3>{V9_DRAW_TEAM_NAME[team]}</h3>
              {Array.from({ length: rows }, (_, i) => {
                const off = t.off[i];
                const on = t.on[i];
                return (
                  <div key={i} className="v9d-swap-row">
                    <div className="v9d-swap-col">
                      <em>下場休息</em>
                      {off ? (
                        <Player p={off} kind="off" />
                      ) : (
                        <span className="v9d-swap-none">—</span>
                      )}
                    </div>
                    <span className="v9d-swap-arrow" aria-label="換成">
                      ➜
                    </span>
                    <div className="v9d-swap-col is-in">
                      <em>上場</em>
                      {on ? <Player p={on} kind="on" /> : <span className="v9d-swap-none">—</span>}
                    </div>
                  </div>
                );
              })}
              {t.stay.length ? (
                <p className="v9d-swap-stay">
                  續打
                  {t.stay.map((p) => (
                    <Player key={p.name} p={p} kind="stay" />
                  ))}
                </p>
              ) : null}
            </section>
          );
        })}
        <button type="button" className="v9d-btn is-draw v9d-swap-ok" onClick={onClose}>
          知道了
        </button>
      </div>
    </div>
  );
}
