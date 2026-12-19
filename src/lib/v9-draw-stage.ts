// DRAW-V9 流程階段, read off the board (no stored stage): 0 報名 (draft),
// 1 抽籤, 2 選隊長 (everyone drawn, a team still without a captain),
// 3 排棒次 (both captains, orders not both locked), 4 比賽 (both locked).
import type { V9DrawBoard } from "@/lib/v9-draw";

export const V9_DRAW_STAGES = ["報名", "抽籤", "選隊長", "排棒次", "比賽"] as const;
export type V9DrawStage = 0 | 1 | 2 | 3 | 4;

export function v9DrawStage(board: V9DrawBoard): V9DrawStage {
  if (board.status !== "open") return 0;
  if (board.drawn < board.total) return 1;
  const { dragon, tiger } = board.teams;
  if (!dragon.captainSignupId || !tiger.captainSignupId) return 2;
  if (!dragon.lineupLocked || !tiger.lineupLocked) return 3;
  return 4;
}
