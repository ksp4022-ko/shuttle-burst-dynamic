// DRAW-V9 示範模式 (/v9test/draw/?demo=1): the draw page without login or
// Worker, so the look and flow can be tried before V6-050 is deployed. The
// "server" is this file, in the browser (sessionStorage): the same split as
// the Worker (teams even, women even, men fill), others draw one by one as
// the board polls, and once your team is full you are its captain. Nothing
// is sent anywhere.
import { v9StorageKey } from "@/lib/v9-route";
import type { V9DrawData, V9DrawResult, V9DrawTeamKey } from "@/lib/v9-draw";

type DemoPerson = { id: string; name: string; gender: "F" | "M" };
type DemoSlot = { team: V9DrawTeamKey; gender: "F" | "M"; signupId: string | null; at: number };
type DemoState = {
  people: DemoPerson[];
  slots: DemoSlot[];
  captains: Record<V9DrawTeamKey, string | null>;
  lineups: Record<V9DrawTeamKey, string[] | null>;
  clock: number;
};

const ME = "demo-me";
const OTHERS: [string, "F" | "M"][] = [
  ["阿牛", "M"],
  ["葉美玲", "F"],
  ["Rich", "M"],
  ["Kelly", "F"],
  ["楊適丞", "M"],
  ["Ariana", "F"],
  ["Harry", "M"],
  ["子齊", "M"],
  ["吳宗恩", "M"],
  ["千賀", "F"],
  ["偉", "M"],
  ["Roger", "M"],
  ["菊", "F"],
];
const TEAMS: V9DrawTeamKey[] = ["dragon", "tiger"];

function key() {
  return v9StorageKey("draw-demo");
}

function coin() {
  return Math.random() < 0.5;
}

function shuffle<T>(items: T[]) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = list[i] as T;
    list[i] = list[j] as T;
    list[j] = a;
  }
  return list;
}

function freshState(): DemoState {
  const people: DemoPerson[] = [
    { id: ME, name: "你（示範）", gender: "M" },
    ...OTHERS.map(([name, gender], i) => ({ id: `demo-${i}`, name, gender })),
  ];
  const total = people.length;
  const women = people.filter((p) => p.gender === "F").length;
  const dragonSize = total % 2 ? Math.floor(total / 2) + (coin() ? 1 : 0) : total / 2;
  const dragonWomen = women % 2 ? Math.floor(women / 2) + (coin() ? 1 : 0) : women / 2;
  const sizes = { dragon: dragonSize, tiger: total - dragonSize };
  const womenOf = { dragon: dragonWomen, tiger: women - dragonWomen };
  const slots: DemoSlot[] = shuffle(
    TEAMS.flatMap((team) =>
      Array.from({ length: sizes[team] }, (_, i) => ({
        team,
        gender: (i < womenOf[team] ? "F" : "M") as "F" | "M",
        signupId: null,
        at: 0,
      })),
    ),
  );
  const state: DemoState = {
    people,
    slots,
    captains: { dragon: null, tiger: null },
    lineups: { dragon: null, tiger: null },
    clock: 0,
  };
  // A few have drawn before you arrive.
  for (let i = 0; i < 4; i += 1) drawOther(state);
  return state;
}

function load(): DemoState {
  try {
    const raw = window.sessionStorage.getItem(key());
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    // Storage blocked: a new demo each time.
  }
  return freshState();
}

function save(state: DemoState) {
  try {
    window.sessionStorage.setItem(key(), JSON.stringify(state));
  } catch {
    // Storage blocked: the demo simply restarts on reload.
  }
}

function take(state: DemoState, person: DemoPerson) {
  const existing = state.slots.find((slot) => slot.signupId === person.id);
  if (existing) return { team: existing.team, already: true };
  const slot = state.slots.find((s) => s.gender === person.gender && !s.signupId);
  if (!slot) return null;
  state.clock += 1;
  slot.signupId = person.id;
  slot.at = state.clock;
  return { team: slot.team, already: false };
}

function drawOther(state: DemoState) {
  const drawn = new Set(state.slots.map((slot) => slot.signupId));
  const waiting = state.people.filter((p) => p.id !== ME && !drawn.has(p.id));
  const next = waiting[Math.floor(Math.random() * waiting.length)];
  if (next) take(state, next);
}

// Once a team is full: you captain your own team; the other team's first
// member captains it and sends an order straight away.
function settleCaptains(state: DemoState) {
  for (const team of TEAMS) {
    const members = state.slots.filter((s) => s.team === team);
    if (state.captains[team] || members.some((s) => !s.signupId)) continue;
    const ids = members.sort((a, b) => a.at - b.at).map((s) => s.signupId as string);
    if (ids.includes(ME)) {
      state.captains[team] = ME;
    } else {
      state.captains[team] = ids[0] ?? null;
      state.lineups[team] = ids;
    }
  }
}

function view(state: DemoState): V9DrawData {
  const names = new Map(state.people.map((p) => [p.id, p.name]));
  const teams = Object.fromEntries(
    TEAMS.map((team) => {
      const slots = state.slots.filter((s) => s.team === team);
      const lineup = state.lineups[team] || [];
      return [
        team,
        {
          size: slots.length,
          femaleSlots: slots.filter((s) => s.gender === "F").length,
          femaleDrawn: slots.filter((s) => s.gender === "F" && s.signupId).length,
          members: slots
            .filter((s) => s.signupId)
            .sort((a, b) => a.at - b.at)
            .map((s) => {
              const id = s.signupId as string;
              const leg = lineup.indexOf(id);
              return {
                signupId: id,
                name: names.get(id) || "",
                captain: state.captains[team] === id,
                leg: leg >= 0 ? leg + 1 : null,
              };
            }),
          captainSignupId: state.captains[team],
          lineupLocked: Boolean(state.lineups[team]),
          lineup,
        },
      ];
    }),
  ) as V9DrawData["board"]["teams"];
  const mine = state.slots.find((s) => s.signupId === ME);
  const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  return {
    event: { id: "demo", name: "團體賽（示範）", eventDate: today, siteId: "kangxuan" },
    board: {
      status: "open",
      total: state.people.length,
      drawn: state.slots.filter((s) => s.signupId).length,
      teams,
    },
    me: {
      signupId: ME,
      name: "你（示範）",
      team: mine ? mine.team : null,
      canDraw: !mine,
      captain: Boolean(mine && state.captains[mine.team] === ME),
    },
  };
}

const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

// Each poll: one more person draws, like a live board.
export async function demoFetchDraw(): Promise<V9DrawData> {
  const state = load();
  drawOther(state);
  settleCaptains(state);
  save(state);
  return view(state);
}

export async function demoPostDraw(): Promise<V9DrawResult> {
  const state = load();
  const me = state.people.find((p) => p.id === ME) as DemoPerson;
  const result = take(state, me);
  settleCaptains(state);
  save(state);
  await pause(400);
  if (!result) throw Object.assign(new Error("已沒有可抽的名額。"), { code: "DRAW_NO_SLOT" });
  return { ...view(state), team: result.team, already: result.already };
}

export async function demoPostLineup(order: string[]): Promise<V9DrawData> {
  const state = load();
  const mine = state.slots.find((s) => s.signupId === ME);
  if (!mine || state.captains[mine.team] !== ME) {
    throw Object.assign(new Error("只有隊長可以排棒次。"), { code: "DRAW_NOT_CAPTAIN" });
  }
  if (state.lineups[mine.team]) {
    throw Object.assign(new Error("棒次已送出，不能修改。"), { code: "DRAW_LINEUP_LOCKED" });
  }
  state.lineups[mine.team] = order;
  save(state);
  await pause(300);
  return view(state);
}

export function demoReset() {
  try {
    window.sessionStorage.removeItem(key());
  } catch {
    // Nothing stored.
  }
}
