import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  configuredSiteId,
  listAlphaEvents,
  type AlphaEvent,
  type AlphaSignup,
} from "@/lib/database-alpha";
import { useHomepageFlow, type PendingAction } from "@/hooks/use-homepage-flow";
import {
  findFixedIdentity,
  useCurrentIdentity,
  type CurrentIdentity,
} from "@/hooks/use-current-identity";
import { useV8LineAuth } from "@/hooks/use-v8-line-auth";
import { useV8SeasonProgress } from "@/hooks/use-v8-season-progress";
import { meetupTimeLabel, parseMeetupName } from "@/lib/meetup-name";
import { isV9TestRoute, v9StorageKey } from "@/lib/v9-route";
import { loadV9InitialRoster, startV9RosterPrefetch } from "@/lib/v9-roster-prefetch";
import { isV9Standalone } from "@/lib/v9-touch";
import { V9Intro, type V9IntroStage } from "./V9Intro";
import { V9PullRefresh } from "./V9PullRefresh";
import { v9NewVersionOnline } from "@/lib/v9-version";
import { useV9PageLock } from "./useV9PageLock";
import { V9ErrorBoundary } from "./V9ErrorBoundary";
import { V9Styles } from "./V9Styles";
import { V9CourtRules, V9Dock, V9Hero, type V9Cta, type V9DockKey } from "./V9Deck";
import { v9IdentityName, v9ShortDate, v9Weekday } from "@/lib/v9-display";
import { V9Sheet } from "./V9Sheet";
import { V9RosterContent, type V9RosterTab } from "./V9RosterSheet";
import { V9BillingContent } from "./V9BillingSheet";
import { V9ProxyContent, type V9ProxyTab } from "./V9ProxySheet";
import { V9Icon } from "./V9Icons";
import { V9Toast } from "./V9Toast";
import { V9Celebrate } from "./V9Celebrate";
import { V9PlayerCard } from "./V9PlayerCard";
import { V9JoinContent, V9RepickContent } from "./V9IdentitySheet";
import { V9OtherSlotPrompt } from "./V9OtherSlotPrompt";
import { getV9RianBinding, getV9RianOtherBinding, type V9RianBinding } from "@/lib/v9-rian-binding";
import { V9_COURT_RULES } from "@/lib/v9-court-rules";
import { confirmV8LineProfile } from "@/lib/v8-line-auth";
import {
  clearV8LineAuthStorage,
  v8ClaimedMemberIds,
  type V8LineIdentity,
} from "@/lib/v8-line-auth-storage";
import { v9PreloadArt, v9PreloadRestArt } from "./V9Mascot";
import { V9ViewAsBar, V9ViewAsPicker } from "./V9ViewAs";
import { useV9BillDue } from "./useV9BillDue";
import { v9EventPhase, type V9EventPhase } from "@/lib/v9-event-time";
import { chooseV9InitialEvent, loadV9Events } from "@/lib/v9-events";

// OnCourt (V9) -- Control Deck UX over the V8 API (docs/V9_BASELINE.md).
// Data and actions come from the same shared hooks V8 ACTIVE uses
// (useHomepageFlow / useCurrentIdentity / useV8LineAuth /
// useV8PersonalBillingTest); V9 only renders. The home shows the summary;
// details live in bottom sheets.

const SITE_NAMES: Record<string, string> = { kangxuan: "康軒", rian: "日安" };

type SheetKind = "roster" | "bill" | "proxy" | "meetup" | "me" | "join" | "viewas" | "courtRules";

function selectedEventKey(siteId: string) {
  return v9StorageKey(`${siteId}:selected-event`);
}

function readSelectedEventId(siteId: string) {
  try {
    return window.sessionStorage.getItem(selectedEventKey(siteId));
  } catch {
    return null;
  }
}

function saveSelectedEventId(siteId: string, eventId: string) {
  try {
    window.sessionStorage.setItem(selectedEventKey(siteId), eventId);
  } catch {
    // Session storage can be unavailable in private/locked contexts.
  }
}

// 尚缺 N (open seats) / 備取 N (full, people waiting) / 額滿 (full, nobody
// waiting). Counts come straight from the API; nothing is calculated here.
function V9SeatTag({ remain, waiting }: { remain: number; waiting: number }) {
  if (!Number.isFinite(remain) || !Number.isFinite(waiting)) return null;
  if (remain > 0) return <span className="v9-seat-tag is-open">尚缺 {remain}</span>;
  if (waiting > 0) return <span className="v9-seat-tag is-waiting">備取 {waiting}</span>;
  return <span className="v9-seat-tag is-full">額滿</span>;
}

// V9 wording for the shared flow's pending label (取消請假 instead of 消假).
function busyLabelFor(pending: PendingAction | null) {
  if (!pending) return "送出中…";
  if (pending.type === "fixed-leave") return "請假中…";
  if (pending.type === "fixed-return") return "取消請假中…";
  if (pending.type === "cancel-temp") return "取消中…";
  return `${pending.label}…`;
}

// Same mapping as V8 ACTIVE's main CTA (only the wording is V9's).
function ctaFor(identity: CurrentIdentity): { label: string; tone: string } {
  if (identity.signupType === "fixed") {
    return identity.status === "leave"
      ? { label: "取消請假", tone: "is-green" }
      : // 備取 too: the status line says 請假會退出備取.
        { label: "我要請假", tone: "is-red" };
  }
  return identity.status === "unregistered"
    ? { label: "我要報名", tone: "is-orange" }
    : { label: "取消報名", tone: "is-red" };
}

// 排位 = the row's place in the API-ordered list (same as V8's 備取第 N 位).
function rankOf(
  identity: CurrentIdentity | null,
  confirmed: AlphaSignup[],
  waiting: AlphaSignup[],
) {
  if (!identity) return null;
  const list =
    identity.status === "confirmed" ? confirmed : identity.status === "waiting" ? waiting : null;
  if (!list) return null;
  const index = list.findIndex((person) => person.id === identity.signupId);
  return index >= 0 ? index + 1 : null;
}

export function V9App() {
  const [siteId] = useState(() => configuredSiteId());
  // 日安 gets its own colours (晴空藍) so it is not mistaken for 康軒; for now
  // on /v9test only, until it is accepted for /v9. Set after mount so the
  // prerendered page and the first render agree.
  const [sky, setSky] = useState(false);
  useEffect(() => {
    const on = siteId === "rian" && isV9TestRoute();
    setSky(on);
    document.documentElement.classList.toggle("v9-sky", on);
    return () => document.documentElement.classList.remove("v9-sky");
  }, [siteId]);
  const auth = useV8LineAuth();
  // V9-040/041: opening screen over the app, then the shot in.
  const [introStage, setIntroStage] = useState<V9IntroStage | "done">("cover");
  const introDone = useCallback(() => setIntroStage("done"), []);
  // The deck's rise outlives the intro itself; drop the class once it ends.
  const [introEntering, setIntroEntering] = useState(false);
  useEffect(() => {
    if (introStage === "entering") setIntroEntering(true);
  }, [introStage]);
  useEffect(() => {
    if (!introEntering) return;
    const id = window.setTimeout(() => setIntroEntering(false), 2200);
    return () => window.clearTimeout(id);
  }, [introEntering]);
  const flow = useHomepageFlow({
    preHoldMs: 0,
    realFadeMs: 0,
    skipIntro: true,
    preferredEventId: () => readSelectedEventId(siteId),
    // V9-067: the first roster is fetched alongside the meetup list.
    loadEvents: (signal) => {
      startV9RosterPrefetch(siteId);
      return loadV9Events(signal);
    },
    chooseInitialEvent: chooseV9InitialEvent,
    loadInitialRoster: (eventId, signal) => loadV9InitialRoster(siteId, eventId, signal),
  });
  const {
    phase,
    roster,
    selectedEvent,
    selectedEventId,
    events,
    pendingAction,
    confirmed,
    waiting,
  } = flow;
  const { enterActive, setNotice } = flow;
  const lineToken = auth.token;
  const lineIdentity = auth.identity;
  // New V9 features stay on /v9test until accepted (V9-043: 我也是這裡的季打).
  const { identity, cancellableTempSignups, cancellableLoading, refreshCancellableTempSignups } =
    useCurrentIdentity({
      roster,
      lineIdentity,
      lineAuthToken: lineToken,
      eventId: selectedEventId,
    });

  // V9-043: the claimed member behind my 季打 row on this meetup (選錯名字了
  // corrects exactly that claim; other 場地 / 時段 claims stay).
  const myMemberId = useMemo(() => {
    if (!roster || identity?.signupType !== "fixed") return null;
    const rows = [...roster.fixedConfirmed, ...roster.fixedWaiting, ...roster.fixedLeave];
    return rows.find((person) => person.id === identity.signupId)?.memberId || null;
  }, [roster, identity]);
  const rianBinding = getV9RianBinding(siteId, selectedEvent?.groupId, lineIdentity, myMemberId);

  // V9-021: the admin can look at someone else's page, read-only.
  // Their 本場 status comes from the same roster (季打) or from the admin's
  // view of this meetup's temp signups (臨打); nothing is ever submitted.
  const isAdmin = lineIdentity?.role === "admin" && Boolean(lineToken);
  const [viewAs, setViewAs] = useState<V8LineIdentity | null>(null);
  const viewing = isAdmin && viewAs !== null;
  const viewIdentity = useMemo<CurrentIdentity | null>(() => {
    if (!viewAs) return null;
    const name = v9IdentityName(viewAs);
    const fixed = viewAs.identityType === "fixed" ? findFixedIdentity(roster, viewAs) : null;
    if (fixed) return fixed;
    const own = cancellableTempSignups.find(
      (signup) =>
        signup.participantLineIdentityId === viewAs.id ||
        (!signup.participantLineIdentityId &&
          signup.createdByLineIdentityId === viewAs.id &&
          signup.name === name),
    );
    if (own && (own.status === "confirmed" || own.status === "waiting")) {
      return { signupId: own.id, name: own.name, signupType: "temp", status: own.status };
    }
    return { signupId: "", name, signupType: "temp", status: "unregistered" };
  }, [cancellableTempSignups, roster, viewAs]);

  // 本季出席 (same fail-soft shared hook as V8 ACTIVE): 季打 only.
  const { progress: seasonProgress, refresh: refreshSeasonProgress } = useV8SeasonProgress({
    token: lineToken,
    eventId: selectedEventId,
    seasonId: flow.selectedEvent?.seasonId,
    groupId: flow.selectedEvent?.groupId,
    // V9-043 phase 3: 季打 on THIS meetup, by its 時段 roster -- not the
    // account-wide identity type.
    isFixed: identity?.signupType === "fixed",
  });

  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [rosterTab, setRosterTab] = useState<V9RosterTab>("confirmed");
  const [proxyTab, setProxyTab] = useState<V9ProxyTab>("signup");
  // 操作成功 celebration: bumped only when the viewer lands in 正取.
  const [party, setParty] = useState({ key: 0, dismissible: true });
  const celebrate = useCallback(
    () => setParty((last) => ({ key: last.key + 1, dismissible: true })),
    [],
  );
  // Logo easter egg: same party, but a tap doesn't cut it short.
  const logoParty = useCallback(
    () => setParty((last) => ({ key: last.key + 1, dismissible: false })),
    [],
  );
  const actionLockRef = useRef(false);
  const returnFeedbackRef = useRef<{ signupId: string; name: string } | null>(null);

  useEffect(() => {
    v9PreloadArt();
  }, []);

  // V9 has no intro: go straight to the flow's "active" phase so its roster
  // polling runs.
  useEffect(() => {
    if (phase === "meetup-preview") enterActive();
  }, [phase, enterActive]);

  useEffect(() => {
    if (selectedEventId) saveSelectedEventId(siteId, selectedEventId);
  }, [siteId, selectedEventId]);

  // A different meetup closes any open sheet (no stale bill / roster).
  useEffect(() => {
    setSheet(null);
  }, [selectedEventId]);

  useEffect(() => {
    if (auth.diagnostic.status === "handoff-browser") setNotice(auth.diagnostic.message);
  }, [auth.diagnostic.status, auth.diagnostic.message, setNotice]);

  // 消假 result (back to 正取, or 備取第 N 位) is only known after the roster
  // refresh -- same feedback as V8 ACTIVE, position read from the API order.
  useEffect(() => {
    const pending = returnFeedbackRef.current;
    if (
      !pending ||
      !identity ||
      identity.signupId !== pending.signupId ||
      identity.status === "leave"
    )
      return;
    returnFeedbackRef.current = null;
    if (identity.status === "waiting") {
      const index = waiting.findIndex((person) => person.id === pending.signupId);
      setNotice(
        index >= 0
          ? `${pending.name} 已取消請假，備取第 ${index + 1} 位`
          : `${pending.name} 已取消請假，排入備取`,
      );
    } else if (identity.status === "confirmed") {
      setNotice(`${pending.name} 已取消請假，回到正取`);
      celebrate();
    }
  }, [identity, waiting, setNotice, celebrate]);

  // Design preview: /v9/...?celebrate=1 plays the celebration once the page
  // has loaded, without signing up for real.
  const pageReady = Boolean(roster);
  useEffect(() => {
    if (!pageReady) return;
    if (new URLSearchParams(window.location.search).has("celebrate")) celebrate();
  }, [pageReady, celebrate]);

  // One submit at a time, so a result can only land on the meetup it was
  // sent for.
  const withActionLock = async (work: () => Promise<boolean>) => {
    if (actionLockRef.current) return false;
    actionLockRef.current = true;
    try {
      return await work();
    } finally {
      actionLockRef.current = false;
    }
  };

  // V9-023: once a meetup has started, no 請假／取消請假／取消報名
  // (代退 too); once it has ended, no 報名／代報 either. Taipei time from the
  // event name's time; checked again at the moment of each action.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  // V9-024: a meetup closed in the admin counts as ended.
  const eventPhase: V9EventPhase = v9EventPhase(selectedEvent, nowMs, { closedEnds: true });
  const blockedBy = (kind: "leave" | "signup") => {
    const phase = v9EventPhase(selectedEvent, Date.now(), { closedEnds: true });
    setNowMs(Date.now());
    if (phase === "ended") {
      setNotice("聚會已結束，不能再報名或請假");
      return true;
    }
    if (phase === "started" && kind === "leave") {
      setNotice("已開打，不能在系統上請假或取消");
      return true;
    }
    return false;
  };

  // Same mapping as V8 ACTIVE's main CTA.
  const handlePrimaryAction = () =>
    withActionLock(async () => {
      if (!identity || !lineToken || !lineIdentity?.profileComplete) return false;
      const signingUp = identity.signupType === "temp" && identity.status === "unregistered";
      if (blockedBy(signingUp ? "signup" : "leave")) return false;
      if (identity.signupType === "temp" && identity.status === "unregistered") {
        const submittedName =
          lineIdentity.confirmedName || lineIdentity.displayName || lineIdentity.lineDisplayName;
        // V9-043 phase 3 (Worker V6-043): not 季打 on this meetup = 臨打, and
        // every account signs itself up, so the signup is its own (cancel).
        const result = await flow.submitSignup(submittedName, lineToken, { selfSignup: true });
        if (result.ok) {
          // Celebrate a 正取 seat only; landing on 備取 just gets the toast.
          if (result.status === "confirmed") celebrate();
          await refreshCancellableTempSignups();
        }
        return result.ok;
      }
      const action =
        identity.signupType === "fixed"
          ? identity.status === "leave"
            ? "fixed-return"
            : "fixed-leave"
          : "cancel-temp";
      const { signupId, name, status } = identity;
      if (action === "fixed-return") returnFeedbackRef.current = { signupId, name };
      const ok = await flow.runIdentityAction(action, { id: signupId, name }, lineToken);
      if (!ok) {
        returnFeedbackRef.current = null;
        return false;
      }
      // A waitlisted 季打 held no 正取 slot, so nothing was released.
      if (action === "fixed-leave") {
        setNotice(status === "waiting" ? `${name} 已請假，退出備取` : `${name} 已請假，名額已釋出`);
      }
      // Replaces the shared flow's 已消假 / 已取消 wording; the 取消請假
      // effect above refines it with the position once the roster lands.
      if (action === "fixed-return" && returnFeedbackRef.current) setNotice(`${name} 已取消請假`);
      if (action === "cancel-temp") setNotice(`${name} 已取消報名`);
      else refreshSeasonProgress();
      await refreshCancellableTempSignups();
      return true;
    });

  const submitHelperSignup = (name: string) =>
    withActionLock(async () => {
      if (!lineToken) return false;
      if (blockedBy("signup")) return false;
      const trimmed = name.trim();
      const result = await flow.submitSignup(trimmed, lineToken);
      if (!result.ok) return false;
      // 正取／備取第 N 位 straight from the API response.
      if (result.position) {
        setNotice(
          `${trimmed} 已代報，${result.status === "confirmed" ? "正取" : "備取"}第 ${result.position} 位`,
        );
      }
      await refreshCancellableTempSignups();
      return true;
    });

  const submitHelperCancel = (person: AlphaSignup) =>
    withActionLock(async () => {
      if (!lineToken) return false;
      if (blockedBy("leave")) return false;
      const ok = await flow.runIdentityAction(
        "cancel-temp",
        { id: person.id, name: person.name },
        lineToken,
      );
      if (!ok) return false;
      setNotice(`${person.name} 已代退`);
      await refreshCancellableTempSignups();
      return true;
    });

  // Meetup switching: the hero shows the target meetup at once (date and
  // rail come from the event list) while its roster loads; quick repeated
  // flips just move the target, and the flow follows one switch at a time.
  const [targetEventId, setTargetEventId] = useState<string | null>(null);
  const [switchRound, setSwitchRound] = useState(0);
  const switchingRef = useRef(false);
  const switchingMeetup = pendingAction?.label === "切換聚會中";
  const { switchMeetup } = flow;
  useEffect(() => {
    if (!targetEventId || targetEventId === selectedEventId || switchingRef.current) return;
    if (pendingAction || actionLockRef.current) return;
    switchingRef.current = true;
    void switchMeetup(targetEventId, { enterActiveOnSuccess: false }).then((ok) => {
      switchingRef.current = false;
      if (!ok) setTargetEventId(null);
      setSwitchRound((round) => round + 1);
    });
  }, [targetEventId, selectedEventId, pendingAction, switchMeetup, switchRound]);

  const selectEvent = (eventId: string) => {
    if ((pendingAction && !switchingMeetup) || actionLockRef.current) return;
    setSheet(null);
    setTargetEventId(eventId);
  };

  // A 季打 row shows the member's confirmed LINE name (same as V8 ACTIVE).
  // Temp signups have no memberId, hence the truthy claimedMemberId check.
  // V9-025: every 季打 row shows its own custom name (Worker
  // V6-029 roster claimedName), not just the viewer's own row.
  const displayName = (person: AlphaSignup) => {
    const claimedName = (person as AlphaSignup & { claimedName?: string | null }).claimedName;
    if (person.signupType === "fixed" && claimedName) return claimedName;
    // V9-043: any member this account claimed.
    if (!lineIdentity || !person.memberId || !v8ClaimedMemberIds(lineIdentity).has(person.memberId))
      return person.name;
    return (
      lineIdentity.confirmedName ||
      lineIdentity.displayName ||
      lineIdentity.lineDisplayName ||
      person.name
    );
  };

  const closeSheet = useCallback(() => setSheet(null), []);

  // V9-056: the page behind the app is the site's dark theme, so an iPhone
  // rubber-band pull showed a black band; paint it paper instead.
  useEffect(() => {
    document.documentElement.classList.add("v9-page-bg");
    return () => document.documentElement.classList.remove("v9-page-bg");
  }, []);

  useV9PageLock(true);

  // V9-055: pull-to-refresh (home-screen app and, V9-056, web), and a fresh read
  // whenever the app comes back to the foreground (iOS stops the roster poll
  // while it's in the background).
  const { refresh: refreshRoster } = flow;
  const refreshNow = useCallback(async () => {
    await refreshRoster();
    await refreshCancellableRef.current();
  }, [refreshRoster]);
  // V9-058: the pull also loads a newer version when one is out; otherwise
  // it is the same data refresh.
  const pullRefresh = useCallback(async () => {
    // V9-063: the version check and the data refresh run side by side, so
    // a slow check no longer delays the roster.
    const data = refreshNow();
    if (await v9NewVersionOnline()) {
      window.location.reload();
      // Keep the shuttle spinning until the page goes.
      await new Promise(() => undefined);
    }
    await data;
  }, [refreshNow]);
  useEffect(() => {
    if (!isV9Standalone()) return;
    const onShow = () => {
      if (document.visibilityState === "visible") void refreshNow();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refreshNow]);

  // 切換聚會 shows 尚缺 / 備取 per meetup. The list the flow loaded at start
  // can be stale, so opening the sheet re-reads it (same request as the
  // flow); the meetup on screen uses its live roster instead.
  const [meetupCounts, setMeetupCounts] = useState<Record<string, AlphaEvent>>({});
  useEffect(() => {
    if (sheet !== "meetup") return;
    const controller = new AbortController();
    listAlphaEvents(new Date().toISOString().slice(0, 10), 20, controller.signal)
      .then((list) => setMeetupCounts(Object.fromEntries(list.map((item) => [item.id, item]))))
      .catch(() => {
        // Keep the counts the flow already has.
      });
    return () => controller.abort();
  }, [sheet]);
  const seatsOf = (item: AlphaEvent) => {
    if (item.id === selectedEventId && roster) {
      return { remain: roster.summary.remainCount, waiting: waiting.length };
    }
    const fresh = meetupCounts[item.id] ?? item;
    return { remain: fresh.remainCount, waiting: fresh.waitingCount };
  };
  // Stable, so a re-render (roster poll) doesn't restart the toast timer.
  const clearNotice = useCallback(() => setNotice(""), [setNotice]);
  // The hero itself changing is the feedback for a switch; no toast.
  useEffect(() => {
    if (flow.notice === "已切換聚會") clearNotice();
  }, [flow.notice, clearNotice]);

  const openRoster = (tab: V9RosterTab) => {
    setRosterTab(tab);
    setSheet("roster");
  };
  const onDock = (key: V9DockKey) => {
    if (sheet === key) {
      setSheet(null);
      return;
    }
    if (key === "roster") setRosterTab("confirmed");
    setSheet(key);
  };

  // Identity (V9-006, temp-first). Nothing pops up after login: 季打 claimed
  // their name at season start, and the same LINE brings it back on any
  // device. A viewer with no identity yet gets the 臨打報名 card the first
  // time they tap 我要報名.
  const storeIdentity = async (next: V8LineIdentity) => {
    auth.updateIdentity(next);
    await auth.refreshIdentity();
  };
  // 季打 binding / 選錯名字了 done: the sheet turns into the player card.
  const [repicking, setRepicking] = useState(false);
  const [otherOffer, setOtherOffer] = useState<{
    bound: V9RianBinding;
    other: V9RianBinding;
    eventId: string;
  } | null>(null);
  const [bindingTarget, setBindingTarget] = useState<{ eventId: string; groupId: string } | null>(
    null,
  );
  useEffect(() => {
    if (sheet !== "me" || viewing) setOtherOffer(null);
  }, [sheet, viewing]);
  // Wait for the target roster too: the event rail changes before it arrives.
  useEffect(() => {
    if (!bindingTarget || pendingAction || switchingRef.current) return;
    if (!targetEventId || targetEventId !== bindingTarget.eventId) {
      setBindingTarget(null);
      return;
    }
    if (selectedEventId !== bindingTarget.eventId || roster?.event.id !== bindingTarget.eventId)
      return;
    setBindingTarget(null);
    if (
      selectedEvent?.groupId !== bindingTarget.groupId ||
      selectedEvent.status !== "open" ||
      v9EventPhase(selectedEvent, Date.now()) === "ended"
    )
      return;
    setRepicking(true);
    setSheet("me");
  }, [
    bindingTarget,
    pendingAction,
    targetEventId,
    selectedEventId,
    roster,
    selectedEvent,
    switchRound,
  ]);
  useEffect(() => {
    if (sheet !== "me") setRepicking(false);
  }, [sheet]);
  const confirmIdentity = async (next: V8LineIdentity) => {
    setRepicking(false);
    await storeIdentity(next);
    setSheet("me");
    const bound = getV9RianBinding(siteId, selectedEvent?.groupId, next);
    const other = getV9RianOtherBinding(siteId, selectedEvent?.groupId, next);
    const nextEvent =
      other &&
      events.find(
        (event) =>
          event.groupId === other.groupId &&
          event.status === "open" &&
          v9EventPhase(event, Date.now()) !== "ended",
      );
    setOtherOffer(
      !rianBinding?.currentMemberId && bound?.currentMemberId && other && nextEvent
        ? { bound, other, eventId: nextEvent.id }
        : null,
    );
    setNotice(
      bound?.currentMemberId && next.identityType === "fixed"
        ? "已綁定" +
            bound.title +
            (bound.otherSlots.length ? "；" + bound.otherSlots.join("、") + "綁定也已保留。" : "")
        : `身份確認完成：${next.confirmedName || next.displayName}`,
    );
  };
  // 臨打報名: confirm the temp identity, then the same self signup as the
  // main CTA -- the two existing requests, one tap.
  // The refresh captured before the identity existed is a no-op, so the
  // join reads the latest one.
  const refreshCancellableRef = useRef(refreshCancellableTempSignups);
  useEffect(() => {
    refreshCancellableRef.current = refreshCancellableTempSignups;
  }, [refreshCancellableTempSignups]);
  // Rian's first-login profile step saves only the identity. Signup remains
  // the explicit homepage action, after the player chooses a meetup.
  const confirmTempIdentity = (name: string) =>
    withActionLock(async () => {
      if (!lineToken || !name.trim()) return false;
      try {
        const next = await confirmV8LineProfile(lineToken, {
          siteId,
          identityType: "temp",
          displayName: name.trim(),
        });
        auth.updateIdentity(next);
        setSheet(null);
        setNotice("身分已確認，請選日期後按「我要報名」。");
        void auth.refreshIdentity();
        return true;
      } catch (reason) {
        setNotice(reason instanceof Error ? reason.message : "身分確認失敗，請再試一次");
        return false;
      }
    });
  const joinAsTemp = (name: string) =>
    withActionLock(async () => {
      if (!lineToken) return false;
      if (blockedBy("signup")) return false;
      let next: V8LineIdentity;
      try {
        next = await confirmV8LineProfile(lineToken, {
          siteId,
          identityType: "temp",
          displayName: name,
        });
      } catch (reason) {
        setNotice(
          reason instanceof Error && reason.message ? reason.message : "報名失敗，請再試一次",
        );
        return false;
      }
      auth.updateIdentity(next);
      const result = await flow.submitSignup(name, lineToken, { selfSignup: true });
      void auth.refreshIdentity();
      if (!result.ok) return false;
      setSheet(null);
      if (result.status === "confirmed") celebrate();
      await refreshCancellableRef.current();
      return true;
    });
  // ✎ 改名字: same identity (type and claimed member), new name shown.
  // V9-043: the claim sent is this meetup's own (or one on this site, else
  // the first one with its own site) -- re-sending a claim keeps it as is.
  const renameIdentity = async (name: string) => {
    if (!lineToken || !lineIdentity?.identityType) return false;
    const claims = lineIdentity.claims || [];
    const keep =
      claims.find((claim) => claim.memberId === myMemberId) ||
      claims.find((claim) => claim.siteId === siteId) ||
      claims[0] ||
      (lineIdentity.claimedMemberId ? { memberId: lineIdentity.claimedMemberId, siteId } : null);
    try {
      const next = await confirmV8LineProfile(lineToken, {
        siteId: lineIdentity.identityType === "fixed" && keep ? keep.siteId : siteId,
        identityType: lineIdentity.identityType,
        ...(lineIdentity.identityType === "fixed" && keep ? { memberId: keep.memberId } : {}),
        displayName: name,
      });
      await storeIdentity(next);
      setNotice(`名字已改成 ${next.confirmedName || next.displayName || name}`);
      return true;
    } catch (reason) {
      setNotice(
        reason instanceof Error && reason.message ? reason.message : "名字修改失敗，請再試一次",
      );
      return false;
    }
  };
  // 登出 LINE: this device only; the claim on the server stays.
  const logout = () => {
    clearV8LineAuthStorage();
    window.location.reload();
  };

  const userName = lineIdentity?.confirmedName || lineIdentity?.displayName || "";
  const busy = Boolean(pendingAction);
  const loading = phase === "loading-particles";
  const signedIn = Boolean(lineIdentity && lineToken);
  const profileComplete = Boolean(lineIdentity?.profileComplete);
  const ready = signedIn && profileComplete && Boolean(identity);
  const shownIdentity = viewing ? viewIdentity : identity;
  // V9-022: 本次應繳 on the player card, fetched when it opens.
  const billDue = useV9BillDue({
    enabled: sheet === "me" && signedIn && profileComplete,
    token: lineToken,
    siteId,
    eventId: selectedEventId,
    asIdentityId: viewing && viewAs ? viewAs.id : undefined,
  });
  const shownName = viewing && viewAs ? v9IdentityName(viewAs) : userName;
  const shownReady = viewing ? Boolean(viewIdentity) : ready;
  const rank = rankOf(shownIdentity, confirmed, waiting);
  const cta: V9Cta = auth.loading
    ? { kind: "loading" }
    : !signedIn
      ? { kind: "login" }
      : !profileComplete
        ? {
            kind: "action",
            label: siteId === "rian" ? "先確認身分" : "我要報名",
            tone: "is-orange",
          }
        : !identity
          ? { kind: "identify" }
          : { kind: "action", ...ctaFor(identity) };
  const shownCta: V9Cta =
    viewing || cta.kind === "loading" || (siteId === "rian" && signedIn && !profileComplete)
      ? cta
      : eventPhase === "ended"
        ? { kind: "closed", label: "聚會已結束" }
        : eventPhase === "started" && cta.kind === "action" && cta.label !== "我要報名"
          ? { kind: "closed", label: "已開打，不能請假" }
          : cta;
  const siteName = SITE_NAMES[siteId] ?? siteId;
  const shownEventId = targetEventId ?? selectedEventId;
  const shownIndex = Math.max(
    0,
    events.findIndex((item) => item.id === shownEventId),
  );
  const shownEvent = events[shownIndex] ?? selectedEvent;
  const switching = Boolean(shownEvent && shownEvent.id !== selectedEventId);
  const dockActive: V9DockKey | null =
    sheet === "meetup" || sheet === "roster" || sheet === "proxy" || sheet === "me" ? sheet : null;

  const intro = introStage !== "done";
  // V9-070: the other mascot strips once the loading screen is gone.
  useEffect(() => {
    if (!intro) v9PreloadRestArt();
  }, [intro]);
  // V9-048: once the deck is in, and on every
  // meetup switch, back to the top (logo + date in view); if the CTA would
  // still sit under the Dock, scroll just enough to show it above the Dock.
  useEffect(() => {
    if (intro) return;
    const id = window.requestAnimationFrame(() => {
      const cta = document.querySelector<HTMLElement>(".v9-main > .v9-hero > .v9-cta");
      const dock = document.querySelector<HTMLElement>(".v9-dock");
      let top = 0;
      if (cta && dock) {
        const ctaBottom = cta.getBoundingClientRect().bottom + window.scrollY;
        top = Math.max(0, Math.ceil(ctaBottom - (dock.getBoundingClientRect().top - 8)));
      }
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [intro, shownEventId]);
  const dataSettled =
    phase === "load-error" || Boolean(selectedEvent && roster) || (!loading && events.length === 0);

  return (
    <div
      className={`v9-app${sky ? " is-sky" : ""}${intro && introStage === "cover" ? " is-intro" : ""}${introEntering || (intro && introStage === "entering") ? " is-entering" : ""} is-fit`}
    >
      <V9Styles />

      <V9PullRefresh
        enabled
        blocked={intro || sheet !== null || Boolean(pendingAction)}
        onRefresh={pullRefresh}
      />

      {intro && (
        // The intro is decoration: if it ever throws, skip straight to the app.
        <V9ErrorBoundary onError={introDone}>
          <V9Intro
            ready={dataSettled}
            onStage={setIntroStage}
            onDone={introDone}
            siteLabel={siteName}
          />
        </V9ErrorBoundary>
      )}

      {phase === "load-error" && (
        <main className="v9-main">
          <section className="v9-hero v9-hero-message">
            <img
              className="v9-state-art"
              src={`${import.meta.env.BASE_URL}v9/state/error.webp`}
              alt=""
              width={200}
              height={134}
            />
            <h2>讀取聚會失敗</h2>
            <p className="v9-muted">{flow.error}</p>
            <button
              type="button"
              className="v9-cta is-paper"
              onClick={() => window.location.reload()}
            >
              重新整理
            </button>
          </section>
        </main>
      )}

      {!loading && phase !== "load-error" && events.length === 0 && (
        <main className="v9-main">
          <section className="v9-hero v9-hero-message">
            <img
              className="v9-state-art"
              src={`${import.meta.env.BASE_URL}v9/state/empty.webp`}
              alt=""
              width={200}
              height={102}
            />
            <h2>目前沒有開放中的聚會</h2>
            <p className="v9-muted">龍虎先坐著等，開放報名後就會出現在這裡。</p>
          </section>
        </main>
      )}

      {selectedEvent && roster && (
        <>
          {viewing && viewAs && (
            <V9ViewAsBar name={v9IdentityName(viewAs)} onExit={() => setViewAs(null)} />
          )}
          <main
            className={`v9-main has-dock${switching ? " is-switching" : ""}${viewing ? " is-viewas" : ""}`}
          >
            <V9Hero
              siteName={siteName}
              event={shownEvent ?? selectedEvent}
              events={events}
              index={shownIndex}
              switching={switching}
              onGo={(next) => {
                const item = events[next];
                if (item) selectEvent(item.id);
              }}
              userName={shownName}
              authLoading={auth.loading}
              signedIn={signedIn}
              identity={shownReady ? shownIdentity : null}
              rank={shownReady ? rank : null}
              cta={viewing ? { kind: "action", label: "唯讀檢視中", tone: "is-paper" } : shownCta}
              busy={busy}
              busyLabel={busyLabelFor(pendingAction)}
              onLogin={auth.startLogin}
              onCta={() =>
                viewing
                  ? undefined
                  : profileComplete
                    ? void handlePrimaryAction()
                    : setSheet("join")
              }
              onMeetup={() => setSheet("meetup")}
              onMe={() => setSheet("me")}
              counts={{
                confirmed: roster.summary.confirmedCount,
                max: selectedEvent.maxPeople,
                remain: roster.summary.remainCount,
                waiting: waiting.length,
                leave: (roster.fixedLeave || []).length,
              }}
              onRoster={openRoster}
              tired={!switching && eventPhase === "ended"}
              onLogoParty={logoParty}
              hintPaused={sheet !== null}
              ctaShuttle={introStage === "done" ? "shown" : "hidden"}
              courtRules={V9_COURT_RULES[siteId]}
              onCourtRules={() => setSheet("courtRules")}
            />
          </main>
          <V9Dock active={dockActive} onSelect={onDock} />

          <V9Sheet
            open={sheet === "roster"}
            title="名單"
            subtitle={`${v9ShortDate(selectedEvent.eventDate)} ${v9Weekday(selectedEvent.eventDate)}`}
            onClose={closeSheet}
          >
            <V9RosterContent
              tab={rosterTab}
              onTab={setRosterTab}
              confirmed={confirmed}
              waiting={waiting}
              leave={roster.fixedLeave || []}
              mySignupId={shownReady ? shownIdentity?.signupId || "" : ""}
              displayName={displayName}
            />
          </V9Sheet>

          {V9_COURT_RULES[siteId] && (
            <V9Sheet
              open={sheet === "courtRules"}
              title="加場規則"
              subtitle={siteName}
              onClose={closeSheet}
            >
              <V9CourtRules
                rules={V9_COURT_RULES[siteId]}
                confirmed={roster.summary.confirmedCount}
              />
            </V9Sheet>
          )}

          <V9Sheet
            open={sheet === "bill"}
            title={viewing ? "帳單（唯讀）" : "我的帳單"}
            subtitle={shownName || undefined}
            onClose={closeSheet}
          >
            {signedIn && profileComplete ? (
              <V9BillingContent
                key={viewing && viewAs ? viewAs.id : "me"}
                token={lineToken}
                siteId={siteId}
                eventId={selectedEventId}
                seasonId={flow.selectedEvent?.seasonId}
                asIdentityId={viewing && viewAs ? viewAs.id : undefined}
                sites={Object.entries(SITE_NAMES).map(([id, name]) => ({ id, name }))}
              />
            ) : (
              <div className="v9-sheet-empty">
                <p className="v9-muted">LINE 登入並完成身份確認後即可查看個人帳單。</p>
                {!signedIn && (
                  <button type="button" className="v9-cta is-green" onClick={auth.startLogin}>
                    LINE 登入
                  </button>
                )}
              </div>
            )}
          </V9Sheet>

          <V9Sheet
            open={sheet === "proxy"}
            title="代報 · 代退"
            subtitle="幫朋友報名或取消臨打"
            onClose={closeSheet}
          >
            <V9ProxyContent
              key={selectedEventId}
              tab={proxyTab}
              onTab={setProxyTab}
              enabled={signedIn && profileComplete && !viewing}
              busy={busy}
              candidates={cancellableTempSignups}
              candidatesLoading={cancellableLoading}
              phase={eventPhase}
              onSignup={submitHelperSignup}
              onCancel={submitHelperCancel}
              onDone={closeSheet}
            />
          </V9Sheet>

          <V9Sheet
            open={sheet === "meetup"}
            title="切換聚會"
            subtitle={`共 ${events.length} 場`}
            onClose={closeSheet}
          >
            <ul className="v9-meetup-list">
              {events.map((item) => {
                // V9-057 (on /v9 since 10/18-4 was accepted): lenient name parse.
                const parsedItem = parseMeetupName(item.name);
                const itemDisplay = {
                  displayName: parsedItem.name,
                  timeLabel: meetupTimeLabel(parsedItem),
                };
                const current = item.id === selectedEventId;
                // V9-029: a meetup past its end time or closed in the admin
                // shows 已結束 instead of its seat count.
                const ended = v9EventPhase(item, nowMs, { closedEnds: true }) === "ended";
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`v9-meetup-row${current ? " is-current" : ""}${ended ? " is-ended" : ""}`}
                      aria-current={current}
                      disabled={busy}
                      onClick={() => selectEvent(item.id)}
                    >
                      <span className="v9-meetup-date">
                        {v9ShortDate(item.eventDate)}
                        <small>{v9Weekday(item.eventDate)}</small>
                      </span>
                      <span className="v9-meetup-info">
                        <strong>
                          {itemDisplay.displayName || item.name}
                          {ended ? (
                            <span className="v9-seat-tag is-ended">已結束</span>
                          ) : (
                            <V9SeatTag {...seatsOf(item)} />
                          )}
                        </strong>
                        <small>
                          {[
                            itemDisplay.timeLabel,
                            item.ballType,
                            typeof item.tempFee === "number" ? `$${item.tempFee}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      {current ? (
                        <span className="v9-badge is-orange">目前</span>
                      ) : (
                        <V9Icon name="chevron" size={18} />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </V9Sheet>

          <V9Sheet
            open={sheet === "join" && signedIn && !profileComplete}
            title={rianBinding ? "日安・" + rianBinding.slotLabel : "臨打報名"}
            subtitle={`${v9ShortDate(selectedEvent.eventDate)} ${v9Weekday(selectedEvent.eventDate)}`}
            onClose={closeSheet}
          >
            {lineIdentity && (
              <V9JoinContent
                key={selectedEventId}
                token={lineToken}
                siteId={siteId}
                eventId={selectedEventId}
                lineIdentity={lineIdentity}
                fee={typeof selectedEvent.tempFee === "number" ? selectedEvent.tempFee : null}
                busy={busy}
                onJoinTemp={joinAsTemp}
                onConfirmTemp={siteId === "rian" ? confirmTempIdentity : undefined}
                onClaimed={confirmIdentity}
                claimContext={rianBinding}
                onLogin={auth.startLogin}
              />
            )}
          </V9Sheet>

          <V9Sheet
            open={sheet === "me"}
            title={
              viewing
                ? "球員卡（唯讀）"
                : repicking && rianBinding
                  ? (rianBinding.currentMemberId ? "更正" : "綁定") + rianBinding.title
                  : repicking || (signedIn && profileComplete && !identity)
                    ? "重新選擇身份"
                    : "我的球員卡"
            }
            onClose={closeSheet}
          >
            {viewing && viewIdentity ? (
              <V9PlayerCard
                identity={viewIdentity}
                rank={rank}
                event={selectedEvent}
                progress={null}
                onBill={() => setSheet("bill")}
                onRename={async () => false}
                onRepick={() => undefined}
                onLogout={() => undefined}
                readOnly
                due={billDue}
              />
            ) : auth.loading ? (
              <p className="v9-muted">確認 LINE 登入中…</p>
            ) : !signedIn ? (
              <div className="v9-sheet-empty">
                <p className="v9-muted">使用 LINE 登入後即可報名、請假與查看帳單。</p>
                <button type="button" className="v9-cta is-green" onClick={auth.startLogin}>
                  LINE 登入
                </button>
              </div>
            ) : !profileComplete ? (
              <div className="v9-sheet-empty">
                <p className="v9-muted">
                  {rianBinding
                    ? "請先綁定自己的季打名字，或填寫名字報名臨打。完成後就會顯示你的球員卡。"
                    : "還沒有報名紀錄。第一次報名時填好名字，這裡就會出現你的球員卡。"}
                </p>
                <button type="button" className="v9-cta is-orange" onClick={() => setSheet("join")}>
                  {siteId === "rian" ? "先確認身分" : "我要報名"}
                </button>
              </div>
            ) : repicking && lineIdentity && lineToken ? (
              <V9RepickContent
                token={lineToken}
                siteId={siteId}
                eventId={selectedEventId}
                lineIdentity={lineIdentity}
                replaceMemberId={rianBinding?.currentMemberId ?? myMemberId}
                claimContext={rianBinding}
                onConfirmed={confirmIdentity}
                onCancel={() => setRepicking(false)}
              />
            ) : !ready || !identity ? (
              // Signed in and marked complete, but no 季打/臨打 came back
              // (old or partial data): pick again right here.
              lineIdentity && lineToken ? (
                <V9RepickContent
                  token={lineToken}
                  siteId={siteId}
                  eventId={selectedEventId}
                  lineIdentity={lineIdentity}
                  claimContext={rianBinding}
                  onConfirmed={confirmIdentity}
                />
              ) : null
            ) : (
              <>
                {otherOffer && (
                  <V9OtherSlotPrompt
                    bound={otherOffer.bound}
                    other={otherOffer.other}
                    onSkip={() => setOtherOffer(null)}
                    onBind={() => {
                      if (pendingAction || actionLockRef.current) return;
                      setBindingTarget({
                        eventId: otherOffer.eventId,
                        groupId: otherOffer.other.groupId,
                      });
                      setOtherOffer(null);
                      selectEvent(otherOffer.eventId);
                    }}
                  />
                )}
                <V9PlayerCard
                  // The card shows the profile name (✎ edits it); a temp
                  // identity's own name is the one on this meetup's signup.
                  identity={{ ...identity, name: userName || identity.name }}
                  rank={rank}
                  event={selectedEvent}
                  progress={seasonProgress}
                  onBill={() => setSheet("bill")}
                  onRename={renameIdentity}
                  onRepick={() => setRepicking(true)}
                  // Rian checks this group, so a Monday claim does not hide Thursday.
                  // Other sites keep the existing cross-site binding entry.
                  onClaimHere={
                    rianBinding
                      ? !rianBinding.currentMemberId
                        ? () => setRepicking(true)
                        : undefined
                      : lineIdentity?.identityType === "fixed" &&
                          identity.signupType === "temp" &&
                          lineIdentity.claims &&
                          !lineIdentity.claims.some((claim) => claim.siteId === siteId)
                        ? () => setRepicking(true)
                        : undefined
                  }
                  claimHereLabel={rianBinding?.bindLabel}
                  repickLabel={rianBinding ? "更正綁定名字" : undefined}
                  onLogout={logout}
                  onViewAs={isAdmin ? () => setSheet("viewas") : undefined}
                  due={billDue}
                  discordToken={lineToken}
                  discordMoreKinds
                  discordAllKinds
                />
              </>
            )}
          </V9Sheet>

          {isAdmin && lineToken && lineIdentity && (
            <V9Sheet
              open={sheet === "viewas"}
              title="以成員身分檢視"
              subtitle="唯讀：看得到他的頁面，不能替他操作"
              onClose={closeSheet}
            >
              <V9ViewAsPicker
                token={lineToken}
                siteId={siteId}
                selfId={lineIdentity.id}
                onPick={(person) => {
                  setViewAs(person);
                  setSheet(null);
                }}
              />
            </V9Sheet>
          )}
        </>
      )}

      <V9Toast
        message={flow.notice === "已切換聚會" ? "" : flow.notice}
        onDone={clearNotice}
        atTop={sheet !== null}
      />
      <V9Celebrate playKey={party.key} dismissible={party.dismissible} />
    </div>
  );
}
