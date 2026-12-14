import type { V8LineClaim, V8LineIdentity } from "./v8-line-auth-storage";

const SLOTS: Record<string, string> = { rian__D01: "週一", rian__D04: "週四" };

export type V9RianBinding = {
  groupId: string;
  slotLabel: string;
  title: string;
  bindLabel: string;
  currentMemberId: string | null;
  currentMemberName: string | null;
  otherSlots: string[];
};

// groupId is returned by the claims-aware Worker. Older stored claims may omit it.
function groupOf(claim: V8LineClaim): string | null {
  const value = (claim as V8LineClaim & { groupId?: unknown }).groupId;
  return typeof value === "string" ? value : null;
}

export function getV9RianBinding(
  siteId: string,
  groupId: string | null | undefined,
  identity: V8LineIdentity | null,
  rosterMemberId: string | null = null,
): V9RianBinding | null {
  const slotLabel = groupId ? SLOTS[groupId] : undefined;
  if (siteId !== "rian" || !groupId || !slotLabel) return null;
  const claims = (identity?.claims || []).filter((claim) => claim.siteId === siteId);
  const current = claims.find(
    (claim) => groupOf(claim) === groupId || claim.memberId === rosterMemberId,
  );
  const otherSlots = [
    ...new Set(
      claims
        .filter((claim) => groupOf(claim) !== groupId)
        .map((claim) => SLOTS[groupOf(claim) || ""])
        .filter((label): label is string => Boolean(label)),
    ),
  ];
  return {
    groupId,
    slotLabel,
    title: "日安・" + slotLabel + "季打",
    bindLabel: "綁定" + slotLabel + "季打",
    currentMemberId: current?.memberId || rosterMemberId,
    currentMemberName:
      current?.memberName || (rosterMemberId ? identity?.confirmedName || null : null),
    otherSlots,
  };
}
