// DRAW-V9 relay score, the same rules as the Worker's drawRelayScore (V6-050;
// 傳羽〈羽球團體接力賽賽制〉): one leg per 10 points, pairs (1,2)(2,3)…(N,1);
// when either team first reaches the next multiple of 10 both teams change
// pair; the first team to the target wins. A team one player short plays
// (1,2)…(N,1) and then 1 + the partner its captain picked. Used by 示範模式;
// the real pages get the computed score from the Worker.
export type V9RelayTeam = "dragon" | "tiger";
export type V9RelayPair = { signupId: string | null; name: string }[];
export type V9RelayLeg = {
  leg: number;
  pairs: Record<V9RelayTeam, V9RelayPair>;
  start: Record<V9RelayTeam, number> | null;
  points: Record<V9RelayTeam, number> | null;
  done: boolean;
  playing: boolean;
};
export type V9RelayScore = {
  target: number;
  legCount: number;
  totals: Record<V9RelayTeam, number>;
  currentLeg: number;
  started: boolean;
  winner: V9RelayTeam | null;
  ready: boolean;
  legs: V9RelayLeg[];
};

export function v9LegPair(
  order: string[],
  extraPartner: string | null,
  k: number,
): (string | null)[] {
  const n = order.length;
  if (!n) return [];
  if (n === 1) return [order[0] ?? null];
  if (k < n) return [order[k] ?? null, order[(k + 1) % n] ?? null];
  if (k === n) return [order[0] ?? null, extraPartner || null];
  return [order[k % n] ?? null, order[(k + 1) % n] ?? null];
}

export function v9RelayScore(
  points: V9RelayTeam[],
  target: number,
  orders: Record<V9RelayTeam, { order: string[]; extra: string | null }>,
  nameOf: (id: string | null) => string,
  ready: boolean,
): V9RelayScore {
  const legCount = Math.max(1, Math.ceil(target / 10));
  const totals = { dragon: 0, tiger: 0 };
  const legs: {
    start: Record<V9RelayTeam, number>;
    points: Record<V9RelayTeam, number>;
    done: boolean;
  }[] = [{ start: { dragon: 0, tiger: 0 }, points: { dragon: 0, tiger: 0 }, done: false }];
  let winner: V9RelayTeam | null = null;
  for (const team of points) {
    const leg = legs[legs.length - 1];
    if (winner || !leg) break;
    totals[team] += 1;
    leg.points[team] += 1;
    if (totals[team] >= target) {
      winner = team;
      leg.done = true;
      break;
    }
    if (Math.max(totals.dragon, totals.tiger) >= 10 * legs.length && legs.length < legCount) {
      leg.done = true;
      legs.push({ start: { ...totals }, points: { dragon: 0, tiger: 0 }, done: false });
    }
  }
  const named = (ids: (string | null)[]): V9RelayPair =>
    ids.map((id) => ({ signupId: id, name: nameOf(id) }));
  return {
    target,
    legCount,
    totals,
    currentLeg: legs.length,
    started: points.length > 0,
    winner,
    ready,
    legs: Array.from({ length: legCount }, (_, k) => {
      const leg = legs[k];
      const pairs = {
        dragon: named(v9LegPair(orders.dragon.order, orders.dragon.extra, k)),
        tiger: named(v9LegPair(orders.tiger.order, orders.tiger.extra, k)),
      };
      return leg
        ? {
            leg: k + 1,
            pairs,
            start: leg.start,
            points: leg.points,
            done: leg.done,
            playing: !leg.done && !winner,
          }
        : { leg: k + 1, pairs, start: null, points: null, done: false, playing: false };
    }),
  };
}
