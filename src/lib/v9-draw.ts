// DRAW-V9: 分組抽籤 (龍隊 / 虎隊) for participants (LINE login). The draw
// itself happens on the Worker (V6-050); this only reads the board, asks for
// a draw and sends the captain's order. See docs/DRAW_V9_PLAN.md.
import { alphaFetch } from "@/lib/database-alpha";
import type { V9RelayScore } from "@/lib/v9-relay";

export type V9DrawTeamKey = "dragon" | "tiger";

export type V9DrawMember = {
  signupId: string;
  name: string;
  captain: boolean;
  leg: number | null;
  // 示範模式的管理員視角 only; the player API never sends it.
  gender?: "F" | "M";
};

// 選隊長 by vote (Worker V6-052): open while the team is full and has no
// captain. counts only in the admin view.
export type V9DrawVote = {
  open: boolean;
  voters: number;
  voted: number;
  captainVotes: number | null;
  tie: boolean;
  counts?: { signupId: string; votes: number }[];
};

export type V9DrawTeam = {
  size: number;
  femaleSlots: number;
  femaleDrawn: number;
  members: V9DrawMember[];
  captainSignupId: string | null;
  // Saved by the captain; others see the order only once the admin locked it.
  lineupSaved: boolean;
  lineupLocked: boolean;
  lineup: string[];
  extraPartnerSignupId: string | null;
  // Missing on a Worker older than V6-052.
  vote?: V9DrawVote;
};

export type V9DrawBoard = {
  status: "draft" | "open";
  total: number;
  drawn: number;
  teams: Record<V9DrawTeamKey, V9DrawTeam>;
  score: V9RelayScore;
};

export type V9DrawMe = {
  signupId: string;
  name: string;
  team: V9DrawTeamKey | null;
  canDraw: boolean;
  captain: boolean;
  // Who I voted for as captain (null = not yet).
  myVote?: string | null;
  // A captain's own saved order (also before the admin locks it).
  myLineup?: { order: string[]; extraPartnerSignupId: string | null; savedAt: string | null };
};

export type V9DrawData = {
  event?: { id: string; name: string; eventDate: string; siteId: string };
  board: V9DrawBoard;
  me: V9DrawMe;
};

export type V9DrawResult = V9DrawData & { team: V9DrawTeamKey; already: boolean };

const enc = encodeURIComponent;

function bearer(token: string) {
  return { authorization: `Bearer ${token}` };
}

export function fetchV9Draw(token: string, eventId: string, signal?: AbortSignal) {
  return alphaFetch<V9DrawData>(`/events/${enc(eventId)}/draw`, {
    headers: bearer(token),
    cache: "no-store",
    ...(signal ? { signal } : {}),
  });
}

export function postV9Draw(token: string, eventId: string) {
  return alphaFetch<V9DrawResult>(`/events/${enc(eventId)}/draw`, {
    method: "POST",
    headers: bearer(token),
    body: "{}",
  });
}

export function postV9DrawLineup(
  token: string,
  eventId: string,
  order: string[],
  extraPartnerSignupId: string | null,
) {
  return alphaFetch<V9DrawData>(`/events/${enc(eventId)}/draw/lineup`, {
    method: "POST",
    headers: bearer(token),
    body: JSON.stringify({ order, extraPartnerSignupId }),
  });
}

// Public relay scoreboard (no login): names, score and pairs only.
export type V9ScoreboardData = {
  event: { id: string; name: string; eventDate: string; siteId: string };
  board: V9DrawBoard;
};

export function fetchV9Scoreboard(eventId: string, signal?: AbortSignal) {
  return alphaFetch<V9ScoreboardData>(`/events/${enc(eventId)}/draw/scoreboard`, {
    cache: "no-store",
    ...(signal ? { signal } : {}),
  });
}

export function postV9DrawVote(token: string, eventId: string, candidate: string) {
  return alphaFetch<V9DrawData>(`/events/${enc(eventId)}/draw/vote`, {
    method: "POST",
    headers: bearer(token),
    body: JSON.stringify({ candidate }),
  });
}

// Scoring from the scoreboard (no login, by decision): +1 for a team, or
// take back the last point. Clearing stays in V10.
export function postV9Score(eventId: string, team: V9DrawTeamKey) {
  return alphaFetch<V9ScoreboardData>(`/events/${enc(eventId)}/draw/score`, {
    method: "POST",
    body: JSON.stringify({ team }),
  });
}

export function postV9ScoreUndo(eventId: string) {
  return alphaFetch<V9ScoreboardData>(`/events/${enc(eventId)}/draw/score-undo`, {
    method: "POST",
    body: "{}",
  });
}

export const V9_DRAW_TEAM_NAME: Record<V9DrawTeamKey, string> = {
  dragon: "龍隊",
  tiger: "虎隊",
};
