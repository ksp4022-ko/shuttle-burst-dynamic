// DRAW-V9: 分組抽籤 (龍隊 / 虎隊) for participants (LINE login). The draw
// itself happens on the Worker (V6-050); this only reads the board, asks for
// a draw and sends the captain's order. See docs/DRAW_V9_PLAN.md.
import { alphaFetch } from "@/lib/database-alpha";

export type V9DrawTeamKey = "dragon" | "tiger";

export type V9DrawMember = {
  signupId: string;
  name: string;
  captain: boolean;
  leg: number | null;
};

export type V9DrawTeam = {
  size: number;
  femaleSlots: number;
  femaleDrawn: number;
  members: V9DrawMember[];
  captainSignupId: string | null;
  lineupLocked: boolean;
  lineup: string[];
};

export type V9DrawBoard = {
  status: "draft" | "open";
  total: number;
  drawn: number;
  teams: Record<V9DrawTeamKey, V9DrawTeam>;
};

export type V9DrawMe = {
  signupId: string;
  name: string;
  team: V9DrawTeamKey | null;
  canDraw: boolean;
  captain: boolean;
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

export function postV9DrawLineup(token: string, eventId: string, order: string[]) {
  return alphaFetch<V9DrawData>(`/events/${enc(eventId)}/draw/lineup`, {
    method: "POST",
    headers: bearer(token),
    body: JSON.stringify({ order }),
  });
}

export const V9_DRAW_TEAM_NAME: Record<V9DrawTeamKey, string> = {
  dragon: "龍隊",
  tiger: "虎隊",
};
