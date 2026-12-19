// DRAW-V9 換棒提醒 (版本 C 斜切對決): when the score moves on to the next leg
// (either team first reaching the next multiple of 10), a pop-up split on a
// diagonal, 龍隊 blue above and 虎隊 red below with their mascots, a gold
// 換棒 stamp across the cut; each half puts the player coming on first (big
// name, 棒次 number and a gold 上場！ stamp beside the name), thanks the one going off (辛苦了, never struck through)
// and names the partner who stays. Not on the first load, not when an undo goes
// back a leg, not when the game is over; a jump over several legs shows the
// newest. Closed with "Ready. Go!".
import { Fragment, useEffect, useRef, useState } from "react";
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

const ART = `${import.meta.env.BASE_URL}v9/mascot/`;
// Names in the team's bright colour, each after its number: a small circle
// (outlined, the same for the partner and the one going off).
function Names({ players, chip }: { players: SwapPlayer[]; chip: "gold" | "line" }) {
  return (
    <>
      {players.map((p, i) => (
        <Fragment key={p.name}>
          {i ? "、" : null}
          <span className={`v9d-swap-chip is-${chip}`}>{p.no ?? "–"}</span>
          <span className="v9d-swap-name">{p.name}</span>
        </Fragment>
      ))}
    </>
  );
}

// "第 5、6 棒 開始": the 棒次 numbers now on court (the one staying, then
// the one coming on); a team one short may differ on its last leg.
function legLabel(swap: V9LegSwapInfo) {
  const nos = (team: V9RelayTeam) =>
    [...swap.teams[team].stay, ...swap.teams[team].on].map((p) => p.no ?? "–").join("、");
  const dragon = nos("dragon");
  const tiger = nos("tiger");
  return dragon === tiger ? `第 ${dragon} 棒 開始` : `龍 ${dragon}／虎 ${tiger} 棒 開始`;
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
        {TEAMS.map((team) => {
          const t = swap.teams[team];
          const half = (
            <div key={team} className={`v9d-swap-half is-${team}`}>
              <img className="v9d-swap-mascot" src={`${ART}rally-${team}.webp`} alt="" />
              <span className="v9d-swap-team">{V9_DRAW_TEAM_NAME[team]}</span>
              {t.off.length ? (
                <span className="v9d-swap-thanks">
                  辛苦了・
                  <Names players={t.off} chip="line" />
                </span>
              ) : null}
              {t.on.map((p) => (
                <div key={p.name} className="v9d-swap-in">
                  <span className="v9d-swap-person">
                    <span className="v9d-swap-no">{p.no ?? "–"}</span>
                    <b>{p.name}</b>
                    <span className="v9d-swap-up">上場！</span>
                  </span>
                </div>
              ))}
              {t.stay.length ? (
                <span className="v9d-swap-pair">
                  搭檔：
                  <Names players={t.stay} chip="line" />
                </span>
              ) : null}
            </div>
          );
          return team === "tiger"
            ? [
                <div key="stamp" className="v9d-swap-stamp">
                  換棒
                  <small>{legLabel(swap)}</small>
                </div>,
                half,
              ]
            : half;
        })}
        <button type="button" className="v9d-btn is-draw v9d-swap-ok" onClick={onClose}>
          Ready. Go!
        </button>
      </div>
    </div>
  );
}
