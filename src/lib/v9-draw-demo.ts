// DRAW-V9 示範模式 (/v9test/draw/?demo=1, /v9test/score/?demo=1): the draw,
// the admin side and the relay score without login or Worker, so the look
// and flow can be tried before V6-050 is deployed. The "server" is this file,
// in the browser (localStorage, so the scoreboard tab sees the same demo):
// it starts as a draft, the admin view marks each player 女 / 男 (LINE has
// no gender; some are "remembered" from an earlier draw) and opens the draw
// with the same split as the Worker (teams even, women even, men fill);
// others draw one by one as the board polls, and the admin view picks
// captains, draws for others, locks orders and keeps score. Nothing is sent
// anywhere.
import { v9StorageKey } from "@/lib/v9-route";
import { v9RelayScore, type V9RelayTeam } from "@/lib/v9-relay";
import type { V9DrawBoard, V9DrawData, V9DrawResult, V9DrawTeamKey } from "@/lib/v9-draw";

type DemoGender = "F" | "M";
// gender: what the admin marked (null = not yet); remembered: carried over
// from an earlier draw, like the Worker does by member / LINE account.
type DemoPerson = { id: string; name: string; gender: DemoGender | null; remembered: boolean };
type DemoSlot = { team: V9DrawTeamKey; gender: "F" | "M"; signupId: string | null; at: number };
type DemoLineup = { order: string[]; extra: string | null } | null;
type DemoState = {
  status?: "draft" | "open";
  people: DemoPerson[];
  slots: DemoSlot[];
  captains: Record<V9DrawTeamKey, string | null>;
  lineups: Record<V9DrawTeamKey, DemoLineup>;
  locked: Record<V9DrawTeamKey, boolean>;
  points: V9RelayTeam[];
  target: number;
  clock: number;
  // 選隊長 votes: voter -> candidate (missing in older demo data).
  votes?: Record<string, string>;
};

export const V9_DEMO_ME = "demo-me";
// [name, gender, remembered from an earlier draw]
const OTHERS: [string, DemoGender, boolean][] = [
  ["阿牛", "M", true],
  ["葉美玲", "F", true],
  ["Rich", "M", true],
  ["Kelly", "F", false],
  ["楊適丞", "M", true],
  ["Ariana", "F", false],
  ["Harry", "M", true],
  ["子齊", "M", false],
  ["吳宗恩", "M", true],
  ["千賀", "F", false],
  ["偉", "M", true],
  ["Roger", "M", true],
  ["菊", "F", false],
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
    { id: V9_DEMO_ME, name: "你（示範）", gender: null, remembered: false },
    ...OTHERS.map(([name, gender, remembered], i) => ({
      id: `demo-${i}`,
      name,
      gender: remembered ? gender : null,
      remembered,
    })),
  ];
  return {
    status: "draft",
    people,
    slots: [],
    captains: { dragon: null, tiger: null },
    lineups: { dragon: null, tiger: null },
    locked: { dragon: false, tiger: false },
    points: [],
    target: 70,
    clock: 0,
  };
}

// 開放抽籤: teams even (an odd total: a random team gets the extra player),
// women even (an odd count: a random team gets the extra woman), men fill.
function openDraw(state: DemoState) {
  const total = state.people.length;
  const women = state.people.filter((p) => p.gender === "F").length;
  const dragonSize = total % 2 ? Math.floor(total / 2) + (coin() ? 1 : 0) : total / 2;
  let dragonWomen = women % 2 ? Math.floor(women / 2) + (coin() ? 1 : 0) : women / 2;
  dragonWomen = Math.min(dragonWomen, dragonSize);
  if (women - dragonWomen > total - dragonSize) dragonWomen = women - (total - dragonSize);
  const sizes = { dragon: dragonSize, tiger: total - dragonSize };
  const womenOf = { dragon: dragonWomen, tiger: women - dragonWomen };
  state.slots = shuffle(
    TEAMS.flatMap((team) =>
      Array.from({ length: sizes[team] }, (_, i) => ({
        team,
        gender: (i < womenOf[team] ? "F" : "M") as DemoGender,
        signupId: null,
        at: 0,
      })),
    ),
  );
  state.status = "open";
  state.target = Math.max(sizes.dragon, sizes.tiger) * 10;
  // A few draw right away, before you arrive.
  for (let i = 0; i < 4; i += 1) drawOther(state);
}

function load(): DemoState {
  try {
    const raw = window.localStorage.getItem(key());
    if (raw) {
      const state = JSON.parse(raw) as DemoState;
      // Older demo data (before the 標記性別 step) had no status and is
      // started over.
      if (Array.isArray(state.points) && state.locked && state.status) return state;
    }
  } catch {
    // Storage blocked: a new demo each time.
  }
  return freshState();
}

function save(state: DemoState) {
  try {
    window.localStorage.setItem(key(), JSON.stringify(state));
  } catch {
    // Storage blocked: the demo simply restarts on reload.
  }
}

function fail(code: string, message: string): never {
  throw Object.assign(new Error(message), { code });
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
  if (state.status !== "open") return;
  const drawn = new Set(state.slots.map((slot) => slot.signupId));
  const waiting = state.people.filter((p) => p.id !== V9_DEMO_ME && !drawn.has(p.id));
  const next = waiting[Math.floor(Math.random() * waiting.length)];
  if (next) take(state, next);
}

function teamIds(state: DemoState, team: V9DrawTeamKey) {
  return state.slots
    .filter((s) => s.team === team && s.signupId)
    .sort((a, b) => a.at - b.at)
    .map((s) => s.signupId as string);
}

function teamFull(state: DemoState, team: V9DrawTeamKey) {
  return state.slots.filter((s) => s.team === team).every((s) => s.signupId);
}

// 選隊長: a full team without a captain votes. The others vote a few at a
// time as the board polls (mostly for the first two drawn); the vote closes
// when everyone in the team has voted (you too, in your team), or when the
// admin view ends it. Most votes wins, a tie is drawn at random.
function voteOpen(state: DemoState, team: V9DrawTeamKey) {
  return state.status === "open" && teamFull(state, team) && !state.captains[team];
}

function closeVote(state: DemoState, team: V9DrawTeamKey) {
  const ids = teamIds(state, team);
  const counts = new Map<string, number>();
  for (const [voter, cand] of Object.entries(state.votes || {})) {
    if (ids.includes(voter) && ids.includes(cand)) counts.set(cand, (counts.get(cand) || 0) + 1);
  }
  const top = Math.max(0, ...counts.values());
  const pool = top ? [...counts].filter(([, n]) => n === top).map(([id]) => id) : ids;
  state.captains[team] = pool[Math.floor(Math.random() * pool.length)] ?? null;
}

function botVotes(state: DemoState) {
  state.votes ||= {};
  for (const team of TEAMS) {
    if (!voteOpen(state, team)) continue;
    const ids = teamIds(state, team);
    const waiting = ids.filter((id) => id !== V9_DEMO_ME && !state.votes?.[id]);
    for (const voter of waiting.slice(0, 2)) {
      const favourite = Math.random() < 0.7 ? ids[Math.floor(Math.random() * 2)] : undefined;
      state.votes[voter] = favourite ?? ids[Math.floor(Math.random() * ids.length)] ?? voter;
    }
    if (ids.every((id) => state.votes?.[id])) closeVote(state, team);
  }
}

// A captain other than you saves an order straight away (still to be locked
// by the admin).
function settleCaptains(state: DemoState) {
  for (const team of TEAMS) {
    const captain = state.captains[team];
    if (captain && captain !== V9_DEMO_ME && !state.lineups[team] && teamFull(state, team)) {
      const ids = teamIds(state, team);
      state.lineups[team] = {
        order: ids,
        extra: ids.length < legCount(state) ? (ids[1] ?? null) : null,
      };
    }
  }
}

function legCount(state: DemoState) {
  return Math.ceil(state.target / 10);
}

function voteSummary(state: DemoState, team: V9DrawTeamKey, admin: boolean) {
  const ids = teamIds(state, team);
  const counts = new Map<string, number>();
  let voted = 0;
  for (const [voter, cand] of Object.entries(state.votes || {})) {
    if (!ids.includes(voter) || !ids.includes(cand)) continue;
    voted += 1;
    counts.set(cand, (counts.get(cand) || 0) + 1);
  }
  const captain = state.captains[team];
  const top = Math.max(0, ...counts.values());
  const captainVotes = captain && voted ? counts.get(captain) || 0 : null;
  return {
    open: voteOpen(state, team),
    voters: ids.length,
    voted,
    captainVotes,
    tie: Boolean(
      captain &&
      captainVotes &&
      captainVotes === top &&
      [...counts].some(([id, n]) => id !== captain && n === top),
    ),
    ...(admin
      ? {
          counts: [...counts]
            .map(([signupId, votes]) => ({ signupId, votes }))
            .sort((a, b) => b.votes - a.votes),
        }
      : {}),
  };
}

function board(state: DemoState, admin: boolean): V9DrawBoard {
  const names = new Map(state.people.map((p) => [p.id, p.name]));
  const nameOf = (id: string | null) => (id ? names.get(id) || "" : "");
  const teams = Object.fromEntries(
    TEAMS.map((team) => {
      const slots = state.slots.filter((s) => s.team === team);
      const visible = state.locked[team] || admin;
      const lineup = visible ? state.lineups[team]?.order || [] : [];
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
                name: nameOf(id),
                captain: state.captains[team] === id,
                leg: leg >= 0 ? leg + 1 : null,
                ...(admin ? { gender: s.gender } : {}),
              };
            }),
          captainSignupId: state.captains[team],
          lineupSaved: Boolean(state.lineups[team]),
          lineupLocked: state.locked[team],
          lineup,
          extraPartnerSignupId: visible ? state.lineups[team]?.extra || null : null,
          vote: voteSummary(state, team, admin),
        },
      ];
    }),
  ) as V9DrawBoard["teams"];
  const orders = {
    dragon: {
      order: state.locked.dragon ? state.lineups.dragon?.order || [] : [],
      extra: state.locked.dragon ? state.lineups.dragon?.extra || null : null,
    },
    tiger: {
      order: state.locked.tiger ? state.lineups.tiger?.order || [] : [],
      extra: state.locked.tiger ? state.lineups.tiger?.extra || null : null,
    },
  };
  return {
    status: state.status === "open" ? "open" : "draft",
    total: state.people.length,
    drawn: state.slots.filter((s) => s.signupId).length,
    teams,
    score: v9RelayScore(
      state.points,
      state.target,
      orders,
      nameOf,
      state.locked.dragon && state.locked.tiger,
    ),
  };
}

function today() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

const DEMO_EVENT = () => ({
  id: "demo",
  name: "團體賽（示範）",
  eventDate: today(),
  siteId: "kangxuan",
});

function view(state: DemoState): V9DrawData {
  const mine = state.slots.find((s) => s.signupId === V9_DEMO_ME);
  const captain = Boolean(mine && state.captains[mine.team] === V9_DEMO_ME);
  const myLineup = mine && captain ? state.lineups[mine.team] : null;
  return {
    event: DEMO_EVENT(),
    board: board(state, false),
    me: {
      signupId: V9_DEMO_ME,
      name: "你（示範）",
      team: mine ? mine.team : null,
      canDraw: !mine && state.status === "open",
      captain,
      myVote: state.votes?.[V9_DEMO_ME] ?? null,
      ...(captain
        ? {
            myLineup: {
              order: myLineup?.order || [],
              extraPartnerSignupId: myLineup?.extra || null,
              savedAt: myLineup ? "demo" : null,
            },
          }
        : {}),
    },
  };
}

const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

// --- participant ---

// Each poll: one more person draws, like a live board.
export async function demoFetchDraw(): Promise<V9DrawData> {
  const state = load();
  drawOther(state);
  botVotes(state);
  settleCaptains(state);
  save(state);
  return view(state);
}

export async function demoPostVote(candidate: string): Promise<V9DrawData> {
  const state = load();
  const mine = state.slots.find((s) => s.signupId === V9_DEMO_ME);
  if (!mine) fail("DRAW_NOT_DRAWN", "抽籤後才能投票。");
  if (!voteOpen(state, mine.team)) fail("DRAW_VOTE_CLOSED", "現在不能投票。");
  if (!teamIds(state, mine.team).includes(candidate))
    fail("DRAW_VOTE_INVALID", "只能投給自己隊的隊員。");
  state.votes ||= {};
  state.votes[V9_DEMO_ME] = candidate;
  if (teamIds(state, mine.team).every((id) => state.votes?.[id])) closeVote(state, mine.team);
  settleCaptains(state);
  save(state);
  await pause(250);
  return view(state);
}

export async function demoPostDraw(): Promise<V9DrawResult> {
  const state = load();
  const me = state.people.find((p) => p.id === V9_DEMO_ME) as DemoPerson;
  if (state.status !== "open") fail("DRAW_NOT_OPEN", "抽籤尚未開放。");
  const result = take(state, me);
  settleCaptains(state);
  save(state);
  await pause(400);
  if (!result) fail("DRAW_NO_SLOT", "已沒有可抽的名額。");
  return { ...view(state), team: result.team, already: result.already };
}

export async function demoPostLineup(order: string[], extra: string | null): Promise<V9DrawData> {
  const state = load();
  const mine = state.slots.find((s) => s.signupId === V9_DEMO_ME);
  if (!mine || state.captains[mine.team] !== V9_DEMO_ME)
    fail("DRAW_NOT_CAPTAIN", "只有隊長可以排棒次。");
  if (state.locked[mine.team]) fail("DRAW_LINEUP_LOCKED", "棒次已由管理員鎖定，不能修改。");
  state.lineups[mine.team] = { order, extra: order.length < legCount(state) ? extra : null };
  save(state);
  await pause(300);
  return view(state);
}

// --- public scoreboard ---

export async function demoScoreboard() {
  const state = load();
  return { event: DEMO_EVENT(), board: board(state, false) };
}

// Scoring from the scoreboard: the same rules as the admin +1 / undo.
export async function demoScoreboardScore(team: V9RelayTeam) {
  demoAdminScore(team);
  await pause(150);
  return demoScoreboard();
}

export async function demoScoreboardUndo() {
  demoAdminUndo();
  await pause(150);
  return demoScoreboard();
}

// --- admin view ---

export type V9DemoAdmin = {
  status: "draft" | "open";
  people: { signupId: string; name: string; gender: DemoGender | null; remembered: boolean }[];
  board: V9DrawBoard;
  undrawn: { signupId: string; name: string }[];
};

function adminView(state: DemoState): V9DemoAdmin {
  const drawn = new Set(state.slots.map((s) => s.signupId));
  return {
    status: state.status === "open" ? "open" : "draft",
    people: state.people.map((p) => ({
      signupId: p.id,
      name: p.name,
      gender: p.gender,
      remembered: p.remembered,
    })),
    board: board(state, true),
    undrawn: state.people
      .filter((p) => !drawn.has(p.id))
      .map((p) => ({ signupId: p.id, name: p.name })),
  };
}

function adminWrite(change: (state: DemoState) => void): V9DemoAdmin {
  const state = load();
  change(state);
  save(state);
  return adminView(state);
}

export function demoAdmin(): V9DemoAdmin {
  return adminWrite(() => undefined);
}

export function demoAdminMark(signupId: string, gender: DemoGender) {
  return adminWrite((state) => {
    if (state.status === "open") fail("DRAW_ALREADY_OPEN", "抽籤已開放，要改性別請先重設抽籤。");
    const person = state.people.find((p) => p.id === signupId);
    if (person) person.gender = gender;
  });
}

export function demoAdminOpen() {
  return adminWrite((state) => {
    if (state.status === "open") return;
    const missing = state.people.filter((p) => !p.gender).length;
    if (missing) fail("DRAW_GENDER_MISSING", `還有 ${missing} 人未標性別。`);
    openDraw(state);
  });
}

// Back to the draft: slots, captains, orders and score go; the marks stay
// (and count as remembered), like the Worker's reset.
export function demoAdminBackToDraft() {
  return adminWrite((state) => {
    state.status = "draft";
    state.slots = [];
    state.captains = { dragon: null, tiger: null };
    state.lineups = { dragon: null, tiger: null };
    state.locked = { dragon: false, tiger: false };
    state.points = [];
    state.clock = 0;
    state.votes = {};
    for (const p of state.people) if (p.gender) p.remembered = true;
  });
}

export function demoAdminCloseVote() {
  return adminWrite((state) => {
    const open = TEAMS.filter((team) => voteOpen(state, team));
    if (!open.length) fail("DRAW_VOTE_CLOSED", "目前沒有進行中的投票。");
    for (const team of open) closeVote(state, team);
    settleCaptains(state);
  });
}

export function demoAdminDrawFor(signupId: string) {
  return adminWrite((state) => {
    const person = state.people.find((p) => p.id === signupId);
    if (person) take(state, person);
    settleCaptains(state);
  });
}

export function demoAdminDrawAllOthers() {
  return adminWrite((state) => {
    for (const person of state.people) if (person.id !== V9_DEMO_ME) take(state, person);
    settleCaptains(state);
  });
}

export function demoAdminCaptain(team: V9DrawTeamKey, signupId: string | null) {
  return adminWrite((state) => {
    if (state.locked[team]) fail("DRAW_LINEUP_LOCKED", "這隊棒次已鎖定，要換隊長請先解鎖。");
    state.captains[team] = signupId;
    if (signupId && signupId !== V9_DEMO_ME && teamFull(state, team)) {
      const ids = teamIds(state, team);
      state.lineups[team] = {
        order: ids,
        extra: ids.length < legCount(state) ? (ids[1] ?? null) : null,
      };
    } else if (signupId === V9_DEMO_ME) {
      state.lineups[team] = null;
    }
  });
}

export function demoAdminLock(team: V9DrawTeamKey, locked: boolean) {
  return adminWrite((state) => {
    if (locked && !state.lineups[team]) fail("DRAW_LINEUP_NOT_SAVED", "隊長還沒儲存棒次。");
    if (!locked && state.points.length)
      fail("DRAW_SCORE_STARTED", "已開始記分，不能解鎖；要改請先清除比分。");
    state.locked[team] = locked;
  });
}

export function demoAdminTarget(target: number) {
  return adminWrite((state) => {
    if (state.points.length) fail("DRAW_SCORE_STARTED", "已開始記分，不能改目標分數。");
    state.target = target;
  });
}

export function demoAdminScore(team: V9RelayTeam) {
  return adminWrite((state) => {
    if (!state.locked.dragon || !state.locked.tiger)
      fail("DRAW_LINEUP_NOT_LOCKED", "兩隊棒次都鎖定後才能開始記分。");
    const totals = { dragon: 0, tiger: 0 };
    for (const p of state.points) totals[p] += 1;
    if (totals.dragon >= state.target || totals.tiger >= state.target)
      fail("DRAW_GAME_OVER", "比賽已結束。");
    state.points.push(team);
  });
}

export function demoAdminUndo() {
  return adminWrite((state) => {
    if (!state.points.length) fail("DRAW_SCORE_EMPTY", "沒有可以復原的分數。");
    state.points.pop();
  });
}

export function demoAdminClear() {
  return adminWrite((state) => {
    state.points = [];
  });
}

export function demoReset() {
  try {
    window.localStorage.removeItem(key());
  } catch {
    // Nothing stored.
  }
}
