// V6 admin (/v10CtlPanel) API client. Talks to the V6 Worker admin API with
// the password the admin typed in (x-admin-password header). The password is
// only ever passed in from React state; it is never stored or logged here.
// P3 adds the ① 當次聚會 writes (adminWrite / adminWriteApi).

import type { V9RelayScore } from "@/lib/v9-relay";

export const V6_API_BASE =
  "https://badminton-signup-v6-alpha.badminton-signup-v6-worker.workers.dev/api/v6-alpha";

export class AdminApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

type ApiJson<T> = { ok?: boolean; data?: T; error?: { code?: string; message?: string } } | null;

// Requests that hang would otherwise keep the panel's write lock forever.
const GET_TIMEOUT_MS = 20_000;
const POST_TIMEOUT_MS = 30_000;

// fetch + JSON body under one deadline.
// For writes, anything short of a readable Worker reply (timeout, dropped
// connection, unreadable body) means the Worker may or may not have applied
// it: that is reported as an unknown result (see isUnknownResult), and callers
// must re-read instead of retrying (never auto-resend, e.g. a LINE push).
async function fetchJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  isWrite: boolean,
): Promise<{ res: Response; json: ApiJson<T> }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await fetch(V6_API_BASE + path, { ...init, cache: "no-store", signal: ctrl.signal });
    } catch {
      if (ctrl.signal.aborted) throw timeoutError(isWrite);
      if (isWrite) throw unknownResultError("連線中斷");
      throw new AdminApiError("網路連線失敗，請稍後再試。", "NETWORK", 0);
    }
    let json: ApiJson<T> = null;
    try {
      json = await res.json();
    } catch {
      if (ctrl.signal.aborted) throw timeoutError(isWrite);
      if (isWrite) throw unknownResultError("回應讀取失敗");
      json = null;
    }
    return { res, json };
  } finally {
    clearTimeout(timer);
  }
}

function timeoutError(isWrite: boolean) {
  return isWrite
    ? unknownResultError("連線逾時", "TIMEOUT")
    : new AdminApiError("連線逾時，請稍後再試。", "TIMEOUT", 0);
}

function unknownResultError(reason: string, code = "UNKNOWN_RESULT") {
  return new AdminApiError(`${reason}，無法確認是否已完成`, code, 0);
}

// A write whose outcome is unknown (vs. one the Worker clearly rejected).
export function isUnknownResult(err: unknown): err is AdminApiError {
  return err instanceof AdminApiError && (err.code === "TIMEOUT" || err.code === "UNKNOWN_RESULT");
}

// The season reports recompute every leave credit on the Worker; they get
// a longer deadline than other reads.
const SLOW_GET_TIMEOUT_MS = 45000;

export async function adminGet<T>(
  path: string,
  password: string,
  timeoutMs = GET_TIMEOUT_MS,
): Promise<T> {
  const { res, json } = await fetchJson<T>(
    path,
    { method: "GET", headers: { "x-admin-password": password } },
    timeoutMs,
    false,
  );
  if (!res.ok || !json || json.ok === false) {
    const code = json?.error?.code || `HTTP_${res.status}`;
    const message =
      res.status === 401 || res.status === 403
        ? "密碼錯誤或沒有權限。"
        : json?.error?.message || `讀取失敗（${res.status}）`;
    throw new AdminApiError(message, code, res.status);
  }
  return json.data as T;
}

// POST with a JSON body. Used only by adminWriteApi below.
async function adminPost<T>(path: string, password: string, body?: unknown): Promise<T> {
  const { res, json } = await fetchJson<T>(
    path,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify(body ?? {}),
    },
    POST_TIMEOUT_MS,
    true,
  );
  // Only an explicit { ok: false } from the Worker (or 401) is a definite
  // failure that may be retried from the sheet; anything else is unknown.
  if (json && json.ok === false) {
    const code = json.error?.code || `HTTP_${res.status}`;
    const message =
      res.status === 401
        ? "密碼錯誤或沒有權限。"
        : WRITE_ERROR_TEXT[code] || json.error?.message || `操作失敗（${res.status}）`;
    throw new AdminApiError(message, code, res.status);
  }
  if (res.status === 401) throw new AdminApiError("密碼錯誤或沒有權限。", "HTTP_401", 401);
  if (!res.ok || !json || json.ok !== true)
    throw unknownResultError(`伺服器回應異常（${res.status}）`);
  return json.data as T;
}

const WRITE_ERROR_TEXT: Record<string, string> = {
  EVENT_CLOSED: "聚會已關閉，不能再調整名單。",
  PAYMENT_CANCELLED: "這筆收費已取消，不能修改。",
  EVENT_CANCELLED: "已取消的聚會不能重新開放。",
};

const enc = encodeURIComponent;

// ---------- Types (only the fields the panel reads) ----------

export type AdminSite = { id: string; name: string; status?: string; permission?: string };
export type AdminSitesData = { admin?: { id?: string; name?: string }; sites: AdminSite[] };

// Event fields as returned by the Worker's getEvent (overview).
export type AdminEvent = {
  id: string;
  siteId: string;
  seasonId: string | null;
  groupId: string | null;
  eventDate: string;
  name: string;
  maxPeople: number;
  tempFee: number;
  courtCount: number;
  hours: number;
  status: string;
  eventKind?: string;
  ballType?: string;
  eventNote?: string;
  defaultAcHours?: number | null;
  defaultAcFeePerHour?: number | null;
  estimatedBallUsed?: number | null;
};

// Dashboard list rows: the event plus per-event counts.
export type AdminEventRow = AdminEvent & {
  confirmedCount: number;
  waitingCount: number;
  leaveCount: number;
  unpaidPaymentCount: number;
  paidPaymentCount: number;
  remainCount: number;
};

export type AdminSeason = {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  status?: string;
};
export type AdminGroup = {
  id: string;
  seasonId?: string | null;
  name: string;
  status?: string;
  settingSeasonIds?: string | null;
};

// Per season/group defaults for a new event (Worker getAdminEventDefaults).
export type EventDefault = {
  seasonId: string;
  groupId: string;
  maxPeople?: number | null;
  tempFee?: number | null;
  courtCount?: number | null;
  hours?: number | null;
  estimatedBallUsed?: number | null;
  ballType?: string | null;
  defaultAcFeePerHour?: number | null;
  defaultAcHours?: number | null;
};

export type NotificationStatus = {
  enabled: boolean;
  targetLabel?: string;
  notifySignup: boolean;
  notifyCancel: boolean;
  notifyLeave: boolean;
  notifyReturn: boolean;
  discordEnabled: boolean;
  discordNotifySignup: boolean;
  discordNotifyCancel: boolean;
  discordNotifyLeave: boolean;
  discordNotifyReturn: boolean;
  rosterReminderEnabled: boolean;
  rosterReminderTime?: string;
  // T-28 (Worker V6-045): absent until that Worker is deployed.
  discordRosterReminderEnabled?: boolean;
  discordRosterReminderTime?: string;
  // T-30 (Worker V6-047): absent until that Worker is deployed.
  discordNotifyPromoted?: boolean;
  discordNotifyDemoted?: boolean;
  discordNotifyProxy?: boolean;
  // T-38 (Worker V6-048): 收款確認, absent until that Worker is deployed.
  notifyPayment?: boolean;
  discordNotifyPayment?: boolean;
  lineConfigured: boolean;
  discordConfigured: boolean;
};

export type NotificationLog = {
  id: string;
  channel?: string;
  action?: string;
  personName?: string;
  status?: string;
  errorMessage?: string | null;
  createdAt?: string;
};

export type SystemSettings = {
  perf?: { requestCount?: number; errorCount?: number; avgMs?: number; maxMs?: number };
  audit?: { id: string; action?: string; targetType?: string; createdAt?: string }[];
  password?: { storedInD1?: boolean; passwordUpdatedAt?: string };
};

export type DashboardData = {
  site: AdminSite;
  events: AdminEventRow[];
  seasons: AdminSeason[];
  groups: AdminGroup[];
  eventDefaults?: EventDefault[];
  notification?: NotificationStatus;
  line?: { configured?: boolean };
  latestNotifications?: NotificationLog[];
  dataReadiness?: Record<string, number | null>;
  systemSettings?: SystemSettings;
};

export type LineClaim = {
  lineIdentityId: string;
  lineDisplayName?: string;
  confirmedName?: string;
  // V9-043: one row per claimed member (an account may hold several).
  memberId?: string;
  groupName?: string | null;
  claimCount?: number;
  memberName?: string;
  memberStatus?: string;
  nameConfirmedAt?: string | null;
  updatedAt?: string;
  activeIntentCount?: number;
};
export type LineClaimLog = {
  createdAt?: string;
  action?: string;
  lineDisplayName?: string;
  memberName?: string | null;
  previousMemberName?: string | null;
};
// Temp players: their self-chosen name next to their LINE name (Worker V6-026).
export type TempIdentity = {
  lineIdentityId: string;
  lineDisplayName?: string;
  confirmedName?: string;
  nameConfirmedAt?: string | null;
  updatedAt?: string;
  // V6-033: 季打 member linked by the admin for billing (identity stays 臨打).
  linkedMemberId?: string | null;
  linkedMemberName?: string | null;
  // V9-043 (R7): each linked member on this site, unlinked one at a time.
  linkedMembers?: { memberId: string; memberName: string }[];
};
// T-17: Discord 個人通知 (Worker discord-members). Links belong to a LINE
// identity, so both sites list the same people; the switches are per site.
export type DiscordMemberDm = {
  at: string;
  kind:
    "welcome" | "promoted" | "demoted" | "signup" | "leave" | "cancel" | "return" | "test" | string;
  // V9-039: proxy_signup / proxy_cancel / proxy_promoted / proxy_demoted.
  ok: boolean;
  error: string;
};
export type DiscordMember = {
  lineIdentityId: string;
  displayName: string;
  lineDisplayName: string;
  memberName: string | null;
  memberSiteId: string | null;
  // V9-043 / T-18: every claim (groupName from Worker V6-044) and the sites
  // with an own 臨打 signup in the last 60 days (V6-044); absent before.
  claims?: { siteId: string; memberName: string; groupName?: string }[];
  tempSites?: string[];
  identityType: string | null;
  identityActive: boolean;
  discordUsername: string;
  notifyPromoted: boolean;
  notifyDemoted: boolean;
  // V9-036 (Worker V6-035): absent until that Worker is deployed.
  notifySignup?: boolean;
  notifyLeave?: boolean;
  notifyCancel?: boolean;
  notifyReturn?: boolean;
  notifyProxy?: boolean;
  linkedAt: string;
  lastDm: DiscordMemberDm | null;
};
export type DiscordMemberSettings = {
  notifyPromoted: boolean;
  notifyDemoted: boolean;
  notifySignup?: boolean;
  notifyLeave?: boolean;
  notifyCancel?: boolean;
  notifyReturn?: boolean;
  notifyProxy?: boolean;
  updatedAt: string | null;
};
export type DiscordNotifyKey = Exclude<keyof DiscordMemberSettings, "updatedAt">;
export type DiscordMembersData = {
  configured: boolean;
  guildConfigured: boolean;
  settings: DiscordMemberSettings;
  members: DiscordMember[];
};
// V9-043: any active account, to add a claim on this site.
export type LineAccount = {
  lineIdentityId: string;
  lineDisplayName: string;
  confirmedName: string | null;
  identityType: string | null;
  claims: { siteId: string; memberName: string }[];
};
export type LineClaimsData = {
  claims: LineClaim[];
  // Missing until Worker V6-041 (V9-043) is deployed.
  accounts?: LineAccount[];
  // Missing until Worker V6-026 is deployed.
  tempIdentities?: TempIdentity[];
  logs: LineClaimLog[];
};

// Event form as the Worker's /admin sends it (FormData → strings).
export type EventFormInput = {
  eventDate: string;
  name: string;
  seasonId: string;
  groupId: string;
  maxPeople: string;
  tempFee: string;
  courtCount: string;
  hours: string;
  estimatedBallUsed: string;
  ballType: string;
  defaultAcFeePerHour: string;
  defaultAcHours: string;
  eventKind: string;
  eventNote: string;
};

export type RosterPerson = {
  id: string;
  memberId?: string | null;
  name: string;
  signupType: "fixed" | "temp";
  status: string;
  orderNo: number;
  createdByDisplayName?: string | null;
  participantLineIdentityId?: string | null;
  // V6-029: a claimed 季打's own LINE name (what V9 shows); T-40 uses it.
  claimedName?: string | null;
  createdAt?: string;
};

export type TempPayment = {
  id: string;
  signupId: string;
  name: string;
  amount: number;
  status: string;
  paidAt?: string | null;
  orderNo?: number;
  signupKind?: string;
};

export type EventFinance = {
  fixedPresentCount: number;
  perEventSeasonFee: number;
  seasonOperatingIncome: number;
  tempOperatingIncome: number;
  operatingIncome: number;
  operatingProfit: number | null;
  tempPaidAmount: number;
  tempUnpaidAmount: number;
  expectedExpense?: {
    courtFee?: number;
    ballFee?: number;
    acFee?: number;
    miscFee?: number;
    total?: number;
    courtCount?: number;
    hours?: number;
    ballUsed?: number;
    acHours?: number;
    courtFeePerCourtHour?: number;
    courtDiscountRate?: number;
    shuttleUnitCost?: number;
    acFeePerHour?: number;
  } | null;
  actualExpense: number | null;
  expenseBreakdown: {
    actualCourtCount: number;
    actualHours: number;
    actualCourtFee: number;
    actualBallUsed: number;
    actualBallFee: number;
    actualAcHours: number;
    actualAcFee: number;
    actualMiscFee: number;
    actualTotalCost: number;
  } | null;
};

export type EventUsage = {
  id?: string;
  note?: string | null;
  updatedAt?: string;
  actualCourtCount?: number | null;
  actualHours?: number | null;
  actualBallUsed?: number | null;
  actualAcHours?: number | null;
  actualMiscFee?: number | null;
  courtFeePerCourtHour?: number | null;
  courtDiscountRate?: number | null;
  shuttleUnitCost?: number | null;
  acFeePerHour?: number | null;
};

export type UsageInput = {
  actualCourtCount: string;
  actualHours: string;
  courtFeePerCourtHour: string;
  courtDiscountRate: string;
  actualBallUsed: string;
  shuttleUnitCost: string;
  actualAcHours: string;
  acFeePerHour: string;
  actualMiscFee: string;
  note: string;
};

export type EventOverview = {
  event: AdminEvent;
  roster: {
    fixedConfirmed: RosterPerson[];
    tempConfirmed: RosterPerson[];
    fixedWaiting: RosterPerson[];
    tempWaiting: RosterPerson[];
    fixedLeave: RosterPerson[];
    cancelled: RosterPerson[];
    summary: {
      confirmedCount: number;
      waitingCount: number;
      leaveCount: number;
      remainCount: number;
    };
  };
  payments: TempPayment[];
  usage: EventUsage | null;
  finance: EventFinance;
};

export type SeasonSetting = {
  seasonName?: string;
  groupName?: string;
  startMonth?: string;
  endMonth?: string;
  courtFeePerCourtHour?: number;
  courtDiscountRate?: number;
  courtCount?: number;
  hoursPerEvent?: number;
  shuttleTubePrice?: number;
  shuttlePerTube?: number;
  estimatedShuttlePerEvent?: number;
  acFeePerHour?: number;
  acHoursPerEvent?: number;
  miscFeePerSeason?: number;
  estimatedEventCount?: number;
  seasonMemberCount?: number;
  estimatedTotalCost?: number;
  estimatedFeePerMember?: number;
  seasonFee?: number;
  perEventSeasonFee?: number;
  tempFee?: number;
  roundingUnit?: number;
  shuttleUnitCost?: number;
  courtFeePerEvent?: number;
  shuttleFeePerEvent?: number;
  acFeePerEvent?: number;
  updatedAt?: string;
};

// P5-b: the 期初設定 form, same fields the Worker /admin page posts.
export type SeasonSettingInput = {
  seasonId: string;
  groupId: string;
  courtFeePerCourtHour: string;
  courtDiscountRate: string;
  courtCount: string;
  hoursPerEvent: string;
  shuttleTubePrice: string;
  shuttlePerTube: string;
  estimatedShuttlePerEvent: string;
  acFeePerHour: string;
  acHoursPerEvent: string;
  miscFeePerSeason: string;
  estimatedEventCount: string;
  seasonMemberCount: string;
  roundingUnit: string;
  tempFee: string;
};

export type GroupMemberInput = {
  id: string;
  name: string;
  orderNo: number;
  status: "active" | "disabled";
};

export type SettlementRow = {
  eventId: string;
  eventDate: string;
  eventName: string;
  included?: boolean;
  provisional?: boolean;
  fixedPresentCount?: number;
  perEventSeasonFee?: number;
  seasonOperatingIncome?: number;
  tempOperatingIncome?: number;
  operatingIncome?: number;
  actualExpense?: number | null;
  operatingProfit?: number | null;
};

export type Settlement = {
  fixedOperatingIncome?: number;
  tempOperatingIncome?: number;
  totalIncome?: number;
  totalExpense?: number;
  netProfit?: number;
  eventCount?: number;
  includedEventCount?: number;
  missingUsageCount?: number;
  openEventCount?: number;
  testExcludedCount?: number;
  canFinalize?: boolean;
  blockReasons?: string[];
  // V6-031 (P8): 季打 income of members on leave (not in fixedOperatingIncome)
  // and the leave refunds this season's members were given.
  fixedLeaveIncome?: number;
  leaveRefundTotal?: number;
  eventBreakdown?: SettlementRow[];
  collection?: {
    seasonReceivable?: number;
    seasonPaidAmount?: number;
    seasonUnpaidAmount?: number;
    tempReceivable?: number;
    tempPaidAmount?: number;
    tempUnpaidAmount?: number;
  };
};

export type SeasonManagementData = {
  seasonId: string;
  groupId: string;
  setting: SeasonSetting | null;
  settlement: Settlement | null;
  // V6-032: the latest saved 季末損益 of this season/group.
  lastProfitLoss?: {
    id: string;
    netProfit: number;
    totalIncome: number;
    totalExpense: number;
    note?: string | null;
    createdAt: string;
  } | null;
};

export type LinkedCredit = {
  fromSeasonName?: string;
  fromSeasonId?: string;
  refundUnit?: number;
  leaveCount?: number;
  refundAmount?: number;
  recalculatedLeaveCount?: number | null;
  recalculatedRefundAmount?: number | null;
  effectiveLeaveDates?: string[];
  leaveDateComplete?: boolean;
};

export type SeasonPaymentAuditRow = {
  id: string;
  memberId?: string | null;
  memberName: string;
  seasonId?: string;
  seasonName?: string;
  groupId?: string;
  groupName?: string;
  creditSourceSeasonId?: string | null;
  baseSeasonFee: number;
  refundCreditTotal: number;
  finalPayableAmount: number;
  calculatedFinalPayable: number;
  status: string;
  paidAt?: string | null;
  note?: string | null;
  linkedCredits?: LinkedCredit[];
  auditWarning?: boolean;
  relationMismatch?: boolean;
  missingPaidAt?: boolean;
  linkedCreditTotal?: number;
  discrepancyType?: "none" | "refund_due" | "additional_due";
  discrepancyAmount?: number;
  recalculatedPayableAmount?: number;
};

export type SeasonPaymentAudit = {
  payments: SeasonPaymentAuditRow[];
  summary: {
    memberCount: number;
    totalFinalPayable: number;
    paidCount: number;
    unpaidCount: number;
    paidAmount: number;
    unpaidAmount: number;
    warningCount: number;
  };
  relationLimitations?: { paymentsWithoutStableCreditRelation?: number };
};

// V6-027 (P7 一站式收款): people on a site and one person's bill. The bill is
// the same payload as V9's /me/billing (Worker respondV8Billing).
export type BillingPerson = {
  personId: string;
  kind: "line" | "member";
  displayName: string;
  lineDisplayName?: string | null;
  identityType?: string | null;
  memberId?: string | null;
  memberName?: string | null;
  groupName?: string | null;
  memberStatus?: string;
  seasonOutstanding: number;
  guestOutstanding: number;
  outstandingTotal: number;
  // V6-031 (P8): unused leave credit owed back in cash (not in the next roster).
  refundDue?: number;
};

// V6-031 (P8): a leave credit whose member is not in the next season's roster.
export type BillRefundItem = {
  creditId: string;
  fromSeasonId: string;
  fromSeasonName: string;
  toSeasonId: string;
  toSeasonName: string;
  groupName: string;
  leaveCount: number;
  refundUnit: number;
  refundAmount: number;
  status: "due" | "refunded";
  refundedAt: string | null;
  // V6-032: leave dates behind the refund (as a season fee's refund sources).
  leaveDates?: string[];
  leaveDateComplete?: boolean;
};

export type BillRefundSource = {
  creditId: string;
  sourceSeasonName: string;
  leaveCount: number;
  refundUnitAmount: number;
  refundAmount: number;
  leaveDates: string[];
  leaveDateComplete: boolean;
};

export type BillGuestItem = {
  paymentId: string;
  eventId: string;
  eventDate: string;
  eventName: string;
  guestName: string;
  signupKind: "own" | "proxy" | string;
  amount: number;
  status: string;
  signupStatus?: string;
  outstanding: number;
  paidAt?: string | null;
};

export type BillSeasonItem = {
  paymentId: string;
  seasonId: string;
  seasonName: string;
  groupName: string;
  baseSeasonFee: number;
  refundCreditTotal: number;
  finalPayableAmount: number;
  status: string;
  outstanding: number;
  paidAt?: string | null;
  refundSources: BillRefundSource[];
};

type BillPage<T> = { items: T[]; nextCursor: string | null; hasMore: boolean };

export type PersonBillPage = {
  totals: {
    totalAmountDue: number;
    seasonOutstandingTotal: number;
    otherGuestOutstandingTotal: number;
  };
  guestLedger: BillPage<BillGuestItem>;
  seasonPaymentHistory: BillPage<BillSeasonItem>;
  refundItems?: BillRefundItem[];
};

export type PersonBill = {
  totalAmountDue: number;
  guestItems: BillGuestItem[];
  seasonItems: BillSeasonItem[];
  refundItems: BillRefundItem[];
  complete: boolean;
};

// GET/POST refund-adjustments: per member, which source-season events count
// as leave for the refund credit (system result + manual include/exclude).
export type RefundAdjustment = {
  id: string;
  adjustmentType: "include" | "exclude";
  reason?: string;
  createdByDisplayName?: string;
  createdAt?: string;
};

export type RefundAdjustmentEvent = {
  eventId: string;
  eventDate: string;
  eventName?: string;
  systemEligible?: boolean;
  systemReason?: string;
  finalEligible: boolean;
  effectiveReason?: string;
  adjustment?: RefundAdjustment | null;
};

export type RefundAdjustmentScope = {
  sourceSeasonId: string;
  targetSeasonId: string;
  groupId: string;
  memberId: string;
};

export type RefundAdjustmentPreview = {
  scope: RefundAdjustmentScope & {
    memberName?: string;
    sourceSeasonName?: string;
    targetSeasonName?: string;
    groupName?: string;
  };
  systemLeaveCount: number;
  effectiveManualIncludeCount: number;
  effectiveManualExcludeCount: number;
  finalLeaveCount: number;
  events: RefundAdjustmentEvent[];
  refundUnit: number;
  refundAmount: number;
  payment?: {
    status?: string;
    paidAmount?: number;
    recalculatedPayableAmount?: number;
    discrepancyAmount?: number;
    discrepancyType?: "none" | "refund_due" | "additional_due";
  } | null;
};

export type RefundAdjustmentResult = { preview?: RefundAdjustmentPreview; unchanged?: boolean };

export type RefundCreditAuditRow = {
  id: string;
  memberName: string;
  fromSeasonName?: string;
  toSeasonName?: string;
  groupName?: string;
  leaveCount: number;
  refundUnit: number;
  refundAmount: number;
  status: string;
  auditWarning?: boolean;
  // V6-031 (P8): 1 = member not in the next roster (待退款); 1 = paid back in cash.
  refundDue?: number;
  cashRefunded?: number;
};

export type RefundCreditAudit = {
  credits: RefundCreditAuditRow[];
  summary: {
    recordCount: number;
    memberCount: number;
    totalRefundAmount: number;
    unusedRefundAmount: number;
    usedRefundAmount: number;
    warningCount: number;
  };
};

export type GroupMember = { id: string; name: string; orderNo?: number; status: string };
export type GroupSnapshot = {
  group: { id: string; name: string; status?: string };
  members: GroupMember[];
  hasSeasonSnapshot: boolean;
  bootstrapDraft: boolean;
};

export type SeasonConfirmSetting = {
  id: string;
  targetSeasonId: string;
  sourceSeasonId?: string | null;
  groupId: string;
  enabled?: number | boolean;
  status: string;
  leaveRulesText?: string | null;
  publicNote?: string | null;
  phase: "off" | "preparing" | "open" | "closed";
  deadlineAt?: string | null;
  capacityLimit?: number | null;
  finalizedAt?: string | null;
};
export type SeasonConfirmData = {
  settings: SeasonConfirmSetting[];
  seasons: AdminSeason[];
  groups: AdminGroup[];
};

export type SeasonIntentReply = {
  id: string;
  intent: string;
  status: string;
  enteredBy?: string;
  memberName?: string | null;
  applicantName?: string | null;
  lineDisplayName?: string;
};
export type SeasonIntentsData = {
  summary: {
    renew: number;
    decline: number;
    applySubmitted: number;
    applyApproved: number;
    noReply: number;
    sourceRoster: number;
  };
  rosterRows: {
    memberId: string;
    memberName: string;
    claimantLineName?: string;
    reply: SeasonIntentReply | null;
  }[];
  applyRows: SeasonIntentReply[];
};

// ---------- Read endpoints ----------

export const adminApi = {
  sites: (pw: string) => adminGet<AdminSitesData>("/admin/sites", pw),
  dashboard: (pw: string, siteId: string) =>
    adminGet<DashboardData>(`/admin/sites/${enc(siteId)}/dashboard?status=all&limit=50`, pw),
  eventOverview: (pw: string, eventId: string) =>
    adminGet<EventOverview>(`/admin/events/${enc(eventId)}/overview`, pw),
  draw: (pw: string, eventId: string) =>
    adminGet<AdminDraw>(`/admin/events/${enc(eventId)}/draw`, pw),
  seasonManagement: (pw: string, siteId: string, seasonId: string, groupId: string) =>
    adminGet<SeasonManagementData>(
      `/admin/sites/${enc(siteId)}/season-management?seasonId=${enc(seasonId)}&groupId=${enc(groupId)}`,
      pw,
      SLOW_GET_TIMEOUT_MS,
    ),
  seasonPaymentAudit: (pw: string, siteId: string, seasonId: string, groupId: string) =>
    adminGet<SeasonPaymentAudit>(
      `/admin/sites/${enc(siteId)}/season-payments/audit?seasonId=${enc(seasonId)}&groupId=${enc(groupId)}`,
      pw,
      SLOW_GET_TIMEOUT_MS,
    ),
  refundAdjustmentPreview: (pw: string, siteId: string, scope: RefundAdjustmentScope) =>
    adminGet<RefundAdjustmentPreview>(
      `/admin/sites/${enc(siteId)}/refund-adjustments/preview?sourceSeasonId=${enc(scope.sourceSeasonId)}&targetSeasonId=${enc(scope.targetSeasonId)}&groupId=${enc(scope.groupId)}&memberId=${enc(scope.memberId)}`,
      pw,
    ),
  billingPeople: (pw: string, siteId: string) =>
    adminGet<{ people: BillingPerson[] }>(`/admin/sites/${enc(siteId)}/billing-people`, pw),
  personBillPage: (
    pw: string,
    siteId: string,
    personId: string,
    guestCursor: string | null,
    seasonCursor: string | null,
  ) =>
    adminGet<PersonBillPage>(
      `/admin/sites/${enc(siteId)}/billing-people/${enc(personId)}/billing?guestLimit=50&seasonLimit=50` +
        (guestCursor ? `&guestCursor=${enc(guestCursor)}` : "") +
        (seasonCursor ? `&seasonCursor=${enc(seasonCursor)}` : ""),
      pw,
    ),
  refundCreditAudit: (pw: string, siteId: string, seasonId: string, groupId: string) =>
    adminGet<RefundCreditAudit>(
      `/admin/sites/${enc(siteId)}/refund-credits/audit?seasonId=${enc(seasonId)}&groupId=${enc(groupId)}`,
      pw,
      SLOW_GET_TIMEOUT_MS,
    ),
  group: (pw: string, siteId: string, groupId: string, seasonId: string) =>
    adminGet<GroupSnapshot>(
      `/admin/sites/${enc(siteId)}/groups/${enc(groupId)}?seasonId=${enc(seasonId)}`,
      pw,
    ),
  seasonConfirm: (pw: string, siteId: string) =>
    adminGet<SeasonConfirmData>(`/admin/sites/${enc(siteId)}/season-confirm`, pw),
  seasonIntents: (pw: string, siteId: string, settingId: string) =>
    adminGet<SeasonIntentsData>(
      `/admin/sites/${enc(siteId)}/season-confirm/${enc(settingId)}/intents`,
      pw,
    ),
  lineClaims: (pw: string, siteId: string) =>
    adminGet<LineClaimsData>(`/admin/sites/${enc(siteId)}/line-claims`, pw),
  discordMembers: (pw: string, siteId: string) =>
    adminGet<DiscordMembersData>(`/admin/sites/${enc(siteId)}/discord-members`, pw),
};

// ---------- Write endpoints (P3: ① 當次聚會) ----------
// Same requests as the Worker's /admin page. Roster actions go through the
// public signup API with reason "admin_action", exactly like /admin does.

// Whole bill: follow both ledgers' cursors (each page holds up to 50 of each;
// a ledger that has ended keeps returning page 1, so items are de-duplicated).
export async function loadPersonBill(
  pw: string,
  siteId: string,
  personId: string,
): Promise<PersonBill> {
  const guest = new Map<string, BillGuestItem>();
  const season = new Map<string, BillSeasonItem>();
  let guestCursor: string | null = null;
  let seasonCursor: string | null = null;
  let guestDone = false;
  let seasonDone = false;
  let total = 0;
  let refundItems: BillRefundItem[] = [];
  for (let page = 0; page < 10; page++) {
    const d: PersonBillPage = await adminApi.personBillPage(
      pw,
      siteId,
      personId,
      guestCursor,
      seasonCursor,
    );
    if (page === 0) {
      total = d.totals.totalAmountDue;
      refundItems = d.refundItems ?? [];
    }
    if (!guestDone) for (const i of d.guestLedger.items) guest.set(i.paymentId, i);
    if (!seasonDone) for (const i of d.seasonPaymentHistory.items) season.set(i.paymentId, i);
    guestDone = guestDone || !d.guestLedger.hasMore;
    seasonDone = seasonDone || !d.seasonPaymentHistory.hasMore;
    if (guestDone && seasonDone) break;
    if (!guestDone) guestCursor = d.guestLedger.nextCursor;
    if (!seasonDone) seasonCursor = d.seasonPaymentHistory.nextCursor;
  }
  return {
    totalAmountDue: total,
    guestItems: [...guest.values()],
    seasonItems: [...season.values()],
    refundItems,
    complete: guestDone && seasonDone,
  };
}

export const adminWriteApi = {
  tempPaymentStatus: (pw: string, paymentId: string, status: "paid" | "unpaid", amount: number) =>
    adminPost(`/admin/temp-payments/${enc(paymentId)}/status`, pw, { status, amount }),
  saveUsage: (pw: string, eventId: string, input: UsageInput) =>
    adminPost(`/admin/events/${enc(eventId)}/usage`, pw, input),
  closeEvent: (pw: string, eventId: string) => adminPost(`/admin/events/${enc(eventId)}/close`, pw),
  reopenEvent: (pw: string, eventId: string) =>
    adminPost(`/admin/events/${enc(eventId)}/reopen`, pw),
  pushLineRoster: (pw: string, eventId: string) =>
    adminPost(`/admin/events/${enc(eventId)}/line-roster-push`, pw),
  // T-40 (排場List2L): 正取 names only, one per line.
  pushLineRosterNames: (pw: string, eventId: string) =>
    adminPost(`/admin/events/${enc(eventId)}/line-roster-push`, pw, { format: "names" }),
  // T-29 (Worker V6-046): the same roster to the admin Discord channel.
  pushDiscordRoster: (pw: string, eventId: string) =>
    adminPost(`/admin/events/${enc(eventId)}/discord-roster-push`, pw),
  fixedLeave: (pw: string, siteId: string, eventId: string, signupId: string) =>
    adminPost(`/events/${enc(eventId)}/fixed-signups/${enc(signupId)}/leave`, pw, {
      siteId,
      reason: "admin_action",
    }),
  fixedReturn: (pw: string, siteId: string, eventId: string, signupId: string) =>
    adminPost(`/events/${enc(eventId)}/fixed-signups/${enc(signupId)}/return`, pw, {
      siteId,
      reason: "admin_action",
    }),
  cancelTemp: (pw: string, siteId: string, eventId: string, signupId: string) =>
    adminPost(`/events/${enc(eventId)}/temp-signups/${enc(signupId)}/cancel`, pw, {
      siteId,
      reason: "admin_action",
    }),

  // ② 聚會管理 (P4)
  createEvent: (pw: string, siteId: string, input: EventFormInput, syncFixed: boolean) =>
    adminPost<{ event: AdminEvent; addedFixedCount?: number }>(
      `/admin/sites/${enc(siteId)}/events`,
      pw,
      { ...input, syncFixed },
    ),
  updateEvent: (pw: string, eventId: string, input: EventFormInput) =>
    adminPost<{ event: AdminEvent }>(`/admin/events/${enc(eventId)}/update`, pw, input),
  syncFixed: (pw: string, eventId: string) =>
    adminPost<{ addedFixedCount?: number }>(`/admin/events/${enc(eventId)}/sync-fixed`, pw),
  // The Worker requires the literal confirmation "DELETE".
  deleteEvent: (pw: string, eventId: string) =>
    adminPost(`/admin/events/${enc(eventId)}/delete`, pw, { confirmation: "DELETE" }),

  // ④ 系統設定 (P6)
  updateSite: (pw: string, siteId: string, input: { name: string; status: string }) =>
    adminPost<{ site: AdminSite; sites: AdminSite[] }>(
      `/admin/sites/${enc(siteId)}/settings`,
      pw,
      input,
    ),
  changePassword: (pw: string, newPassword: string) =>
    adminPost<{ changed: boolean; passwordUpdatedAt?: string }>(`/admin/password`, pw, {
      newPassword,
    }),
  saveLineNotification: (pw: string, siteId: string, input: LineNotificationInput) =>
    adminPost(`/admin/sites/${enc(siteId)}/notification-settings`, pw, {
      channel: "line",
      ...input,
    }),
  saveDiscordNotification: (pw: string, siteId: string, input: DiscordNotificationInput) =>
    adminPost(`/admin/sites/${enc(siteId)}/notification-settings`, pw, {
      channel: "discord",
      ...input,
    }),
  // Both send a real test message.
  lineTest: (pw: string, siteId: string) =>
    adminPost<{ latestNotifications?: NotificationLog[] }>(
      `/admin/sites/${enc(siteId)}/line-test`,
      pw,
    ),
  discordTest: (pw: string, siteId: string) =>
    adminPost<{ discord?: { status?: string; errorMessage?: string } }>(
      `/admin/sites/${enc(siteId)}/discord-test`,
      pw,
    ),
  // T-38 (V6-048): one 收款確認 notice (LINE / Discord, admin + player) for
  // the payments just marked paid. Notification only; nothing is written.
  notifyPaymentReceipts: (
    pw: string,
    siteId: string,
    input: { personId?: string; tempPaymentIds?: string[]; seasonPaymentIds?: string[] },
  ) => adminPost(`/admin/sites/${enc(siteId)}/payment-receipts/notify`, pw, input),
  // ③ 賽季管理 (P5-a): same requests as the Worker's /admin page.
  seasonPaymentStatus: (pw: string, paymentId: string, status: "paid" | "unpaid") =>
    adminPost(`/admin/season-payments/${enc(paymentId)}/status`, pw, { status }),
  createRefundAdjustment: (
    pw: string,
    siteId: string,
    scope: RefundAdjustmentScope,
    eventId: string,
    adjustmentType: "include" | "exclude",
    reason: string,
  ) =>
    adminPost<RefundAdjustmentResult>(`/admin/sites/${enc(siteId)}/refund-adjustments`, pw, {
      ...scope,
      eventId,
      adjustmentType,
      reason,
    }),
  cancelRefundAdjustment: (pw: string, siteId: string, adjustmentId: string, reason: string) =>
    adminPost<RefundAdjustmentResult>(
      `/admin/sites/${enc(siteId)}/refund-adjustments/${enc(adjustmentId)}/cancel`,
      pw,
      { reason },
    ),
  // ③ 賽季管理 (P5-b): same requests as the Worker's /admin page.
  saveSeason: (
    pw: string,
    siteId: string,
    input: { seasonId?: string; name: string; startDate: string; endDate: string; status: string },
  ) => adminPost<{ season: AdminSeason }>(`/admin/sites/${enc(siteId)}/seasons`, pw, input),
  previewSeasonSetting: (pw: string, siteId: string, input: SeasonSettingInput) =>
    adminPost<{ setting: SeasonSetting; existing: SeasonSetting | null }>(
      `/admin/sites/${enc(siteId)}/season-settings/preview`,
      pw,
      input,
    ),
  saveSeasonSetting: (pw: string, siteId: string, input: SeasonSettingInput) =>
    adminPost<{ setting: SeasonSetting; revisionStatus?: string }>(
      `/admin/sites/${enc(siteId)}/season-settings`,
      pw,
      input,
    ),
  createGroup: (pw: string, siteId: string, name: string) =>
    adminPost<{ group: { id: string; name: string } }>(`/admin/sites/${enc(siteId)}/groups`, pw, {
      name,
    }),
  updateGroup: (
    pw: string,
    siteId: string,
    groupId: string,
    name: string,
    status: "active" | "disabled",
  ) => adminPost(`/admin/sites/${enc(siteId)}/groups/${enc(groupId)}`, pw, { name, status }),
  saveGroupMembers: (
    pw: string,
    siteId: string,
    groupId: string,
    seasonId: string,
    members: GroupMemberInput[],
  ) =>
    adminPost(`/admin/sites/${enc(siteId)}/groups/${enc(groupId)}/members`, pw, {
      seasonId,
      members,
    }),
  generateRefundCredits: (
    pw: string,
    siteId: string,
    input: { fromSeasonId: string; toSeasonId: string; groupId: string; refundUnit: number },
  ) =>
    adminPost<{ created: { memberName?: string; refundAmount?: number; paidLocked?: boolean }[] }>(
      `/admin/sites/${enc(siteId)}/refund-credits/generate`,
      pw,
      input,
    ),
  generateSeasonPayments: (pw: string, siteId: string, seasonId: string, groupId: string) =>
    adminPost<{ result: { memberName: string; status: string; locked?: boolean }[] }>(
      `/admin/sites/${enc(siteId)}/season-payments/generate`,
      pw,
      { seasonId, groupId },
    ),
  // ③ 「扣除請假退費」 toggle (T-07: the refund is the computed leave amount,
  // = the Worker's fixedLeaveIncome). 是: the Worker's default save already
  // stores the attendance-only figures, so only a note is added. 否: V6-031
  // deductLeaveRefund:false adds the leave income back.
  saveSeasonProfitLoss: (
    pw: string,
    siteId: string,
    seasonId: string,
    groupId: string,
    deduct: boolean,
    leaveRefund: number,
  ) =>
    adminPost(
      `/admin/sites/${enc(siteId)}/season-profit-loss/save`,
      pw,
      deduct
        ? {
            seasonId,
            groupId,
            note: `v10_leave_refund_deducted;leaveRefund=${leaveRefund}`,
          }
        : { seasonId, groupId, deductLeaveRefund: false },
    ),
  // V6-031 (P8): pay an unused leave credit back in cash, or undo that.
  cashRefund: (pw: string, creditId: string, action: "refund" | "undo") =>
    adminPost<{ creditId: string; status: "refunded" | "due"; refundedAt: string | null }>(
      `/admin/refund-credits/${enc(creditId)}/cash-refund`,
      pw,
      { action },
    ),
  // V6-033: link a 臨打 LINE identity to a 季打 member (billing only).
  linkLineMember: (pw: string, siteId: string, lineIdentityId: string, memberId: string) =>
    adminPost<{ memberName: string }>(
      `/admin/sites/${enc(siteId)}/line-claims/${enc(lineIdentityId)}/link-member`,
      pw,
      { memberId },
    ),
  // V9-043: memberId picks the claim when the account holds several here.
  unlinkLineClaim: (pw: string, siteId: string, lineIdentityId: string, memberId?: string) =>
    adminPost(
      `/admin/sites/${enc(siteId)}/line-claims/${enc(lineIdentityId)}/unlink`,
      pw,
      memberId ? { memberId } : {},
    ),
  // T-17: Discord 個人通知.
  saveDiscordMemberSettings: (
    pw: string,
    siteId: string,
    input: Partial<Record<DiscordNotifyKey, boolean>>,
  ) =>
    adminPost<{ settings: DiscordMemberSettings }>(
      `/admin/sites/${enc(siteId)}/discord-settings`,
      pw,
      input,
    ),
  discordMemberTest: (pw: string, siteId: string, lineIdentityId: string) =>
    adminPost<{ ok: boolean; error: string }>(
      `/admin/sites/${enc(siteId)}/discord-members/${enc(lineIdentityId)}/test`,
      pw,
    ),
  unlinkDiscordMember: (pw: string, siteId: string, lineIdentityId: string) =>
    adminPost(`/admin/sites/${enc(siteId)}/discord-members/${enc(lineIdentityId)}/unlink`, pw),
  // T-23 (b): what saving the roster will cancel for members marked 停用.
  groupMembersImpact: (
    pw: string,
    siteId: string,
    groupId: string,
    seasonId: string,
    members: GroupMemberInput[],
  ) =>
    adminPost<{ impact: MemberDisableImpact }>(
      `/admin/sites/${enc(siteId)}/groups/${enc(groupId)}/members`,
      pw,
      { seasonId, members, dryRun: true },
    ),
  // T-25 (P5-c): 季打確認 writes.
  saveSeasonConfirm: (pw: string, siteId: string, input: SeasonConfirmInput) =>
    adminPost<{ setting: SeasonConfirmSetting }>(
      `/admin/sites/${enc(siteId)}/season-confirm`,
      pw,
      input,
    ),
  proxySeasonIntent: (
    pw: string,
    siteId: string,
    settingId: string,
    memberId: string,
    intent: "renew" | "decline",
  ) =>
    adminPost(`/admin/sites/${enc(siteId)}/season-confirm/${enc(settingId)}/proxy`, pw, {
      memberId,
      intent,
    }),
  reviewSeasonApply: (
    pw: string,
    siteId: string,
    settingId: string,
    intentId: string,
    input:
      | { action: "reject" }
      | { action: "approve"; resolution: "new"; memberName: string }
      | { action: "approve"; resolution: "existing"; memberId: string },
  ) =>
    adminPost(
      `/admin/sites/${enc(siteId)}/season-confirm/${enc(settingId)}/intents/${enc(intentId)}/review`,
      pw,
      input,
    ),
  seasonRosterDraft: (pw: string, siteId: string, settingId: string) =>
    adminGet<SeasonRosterDraft>(
      `/admin/sites/${enc(siteId)}/season-confirm/${enc(settingId)}/roster-draft`,
      pw,
    ),
  finalizeSeasonConfirm: (pw: string, siteId: string, settingId: string) =>
    adminPost(`/admin/sites/${enc(siteId)}/season-confirm/${enc(settingId)}/finalize`, pw),
  // DRAW-V9 (Worker V6-050): 分組抽籤.
  drawPrepare: (pw: string, eventId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/prepare`, pw),
  drawGenders: (pw: string, eventId: string, items: { signupId: string; gender: "F" | "M" }[]) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/genders`, pw, { items }),
  drawOpen: (pw: string, eventId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/open`, pw),
  drawCaptains: (pw: string, eventId: string, captains: { dragon?: string; tiger?: string }) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/captains`, pw, captains),
  // V6-052: end the 選隊長 vote now (one team, or every team still voting).
  drawVoteClose: (pw: string, eventId: string, team?: AdminDrawTeamKey) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/vote-close`, pw, team ? { team } : {}),
  drawFor: (pw: string, eventId: string, signupId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/draw-for`, pw, { signupId }),
  drawLineupLock: (pw: string, eventId: string, team: AdminDrawTeamKey, locked: boolean) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/lineup-lock`, pw, { team, locked }),
  drawTarget: (pw: string, eventId: string, target: number) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/target`, pw, { target }),
  drawScore: (pw: string, eventId: string, team: AdminDrawTeamKey) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/score`, pw, { team }),
  drawScoreUndo: (pw: string, eventId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/score-undo`, pw),
  drawScoreClear: (pw: string, eventId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/score-clear`, pw, {
      confirm: "CLEAR",
    }),
  drawReset: (pw: string, eventId: string) =>
    adminPost<AdminDraw>(`/admin/events/${enc(eventId)}/draw/reset`, pw, { confirm: "RESET" }),
};

// DRAW-V9: what GET /admin/events/:id/draw returns (session null = not prepared).
export type AdminDrawTeamKey = "dragon" | "tiger";
export type AdminDrawTeam = {
  size: number;
  femaleSlots: number;
  femaleDrawn: number;
  members: {
    signupId: string;
    name: string;
    gender?: "F" | "M";
    drawnBy?: string;
    captain: boolean;
    leg: number | null;
  }[];
  captainSignupId: string | null;
  lineupSaved: boolean;
  lineupLocked: boolean;
  lineup: string[];
  extraPartnerSignupId: string | null;
  // V6-052 選隊長 vote (missing on an older Worker).
  vote?: {
    open: boolean;
    voters: number;
    voted: number;
    captainVotes: number | null;
    tie: boolean;
    counts?: { signupId: string; votes: number }[];
  };
};
export type AdminDraw = {
  event: { id: string; name: string; eventDate: string };
  session: {
    id: string;
    status: "draft" | "open";
    openedAt: string | null;
    resetCount: number;
  } | null;
  participants?: {
    signupId: string;
    name: string;
    gender: "F" | "M" | null;
    linked: boolean;
    team: AdminDrawTeamKey | null;
  }[];
  board?: {
    status: "draft" | "open";
    total: number;
    drawn: number;
    teams: Record<AdminDrawTeamKey, AdminDrawTeam>;
    score: V9RelayScore;
  };
};

export type MemberDisableImpact = {
  unpaid: { id: string; memberId: string; memberName: string; amount: number }[];
  paid: { id: string; memberId: string; memberName: string; amount: number }[];
  seats: { signupId: string; memberId: string; name: string; eventId: string; eventDate: string }[];
};

export type SeasonConfirmInput = {
  id?: string;
  targetSeasonId: string;
  sourceSeasonId: string;
  groupId: string;
  enabled: boolean;
  status: "draft" | "open" | "finalized";
  deadlineAt: string | null;
  // Not edited in V10 (T-25); passed back unchanged so a save keeps them.
  capacityLimit?: number | null;
  leaveRulesText?: string | null;
  publicNote?: string | null;
};

export type SeasonRosterDraft = {
  rows: {
    memberId: string;
    name: string;
    orderNo: number;
    currentStatus: string | null;
    suggestedStatus: "active" | "disabled";
    reason: "renew" | "decline" | "no-reply" | "apply-approved" | "manual";
  }[];
};

export type LineNotificationInput = {
  enabled: boolean;
  targetLabel: string;
  notifySignup: boolean;
  notifyCancel: boolean;
  notifyLeave: boolean;
  notifyReturn: boolean;
  rosterReminderEnabled: boolean;
  rosterReminderTime: string;
  // T-38: sent only when the Worker reports it (V6-048).
  notifyPayment?: boolean;
};

export type DiscordNotificationInput = {
  discordEnabled: boolean;
  discordNotifySignup: boolean;
  discordNotifyCancel: boolean;
  discordNotifyLeave: boolean;
  discordNotifyReturn: boolean;
  // T-28: sent only when the Worker reports them (V6-045).
  discordRosterReminderEnabled?: boolean;
  discordRosterReminderTime?: string;
  // T-30: sent only when the Worker reports them (V6-047).
  discordNotifyPromoted?: boolean;
  discordNotifyDemoted?: boolean;
  discordNotifyProxy?: boolean;
  // T-38: sent only when the Worker reports it (V6-048).
  discordNotifyPayment?: boolean;
};

// ---------- Display helpers ----------

export function money(value: number | null | undefined): string {
  const n = Math.round(Number(value || 0));
  return (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US");
}

export function taipeiToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Default event: the nearest official, not-cancelled event today or later;
// otherwise the most recent past one. Null when every event is cancelled
// (those stay selectable by hand).
export function pickDefaultEvent(events: AdminEventRow[]): AdminEventRow | null {
  const live = events.filter((e) => e.status !== "cancelled");
  const pool = live.filter((e) => (e.eventKind || "official") === "official");
  const list = pool.length ? pool : live;
  if (!list.length) return null;
  const today = taipeiToday();
  const upcoming = list
    .filter((e) => e.eventDate >= today)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  return upcoming[0] || [...list].sort((a, b) => b.eventDate.localeCompare(a.eventDate))[0] || null;
}

export function eventStatusLabel(status: string): string {
  if (status === "closed") return "已關閉";
  if (status === "cancelled") return "已取消";
  return "開放";
}

export function shortDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || "");
  if (!m) return date || "";
  const [, y, mo, d] = m.map(Number) as [number, number, number, number];
  const wd = "日一二三四五六"[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${mo}/${d}（${wd}）`;
}
