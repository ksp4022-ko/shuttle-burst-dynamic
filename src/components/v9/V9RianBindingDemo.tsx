import { useMemo, useRef, useState } from "react";
import type { AlphaEvent } from "@/lib/database-alpha";
import type { V8ClaimOption } from "@/lib/v8-line-auth";
import type { V8LineClaim, V8LineIdentity } from "@/lib/v8-line-auth-storage";
import { getV9RianBinding, getV9RianOtherBinding, type V9RianBinding } from "@/lib/v9-rian-binding";
import { V9JoinContent, V9RepickContent, type V9ClaimApi } from "./V9IdentitySheet";
import { V9OtherSlotPrompt } from "./V9OtherSlotPrompt";
import { V9PlayerCard } from "./V9PlayerCard";
import { V9Sheet } from "./V9Sheet";
import { V9Styles } from "./V9Styles";

const STATES = {
  "signed-out": "尚未登入 LINE",
  unbound: "已登入，尚未綁定",
  monday: "只綁週一",
  thursday: "只綁週四",
  both: "週一、週四都已綁定",
  taken: "名字已被認領",
  pending: "申請季打待確認（示意）",
};
type DemoState = keyof typeof STATES;
type DemoClaim = V8LineClaim & { groupId: string };
const MEMBERS: Array<V8ClaimOption & { claimedByOther?: boolean; claimedByMe?: boolean }> = [
  { memberId: "demo-mon", name: "示範球友", groupId: "rian__D01", orderNo: 1 },
  { memberId: "demo-thu", name: "示範球友", groupId: "rian__D04", orderNo: 1 },
];
const EVENTS: AlphaEvent[] = MEMBERS.map((member, index) => ({
  id: "demo-event-" + index,
  siteId: "rian",
  groupId: member.groupId,
  eventDate: index === 0 ? "2027-01-04" : "2027-01-07",
  name: (index === 0 ? "日安週一" : "日安週四") + "｜1000-1200",
  status: "open",
  maxPeople: 14,
  tempFee: 200,
  confirmedCount: 9,
  waitingCount: 0,
  remainCount: 5,
}));
function initialIdentity(state: DemoState): V8LineIdentity {
  const selected =
    state === "both"
      ? MEMBERS
      : state === "monday"
        ? [MEMBERS[0]!]
        : state === "thursday"
          ? [MEMBERS[1]!]
          : [];
  const claims: DemoClaim[] = selected.map((member) => ({
    memberId: member.memberId,
    memberName: member.name,
    siteId: "rian",
    groupId: member.groupId,
  }));
  return {
    id: "demo-identity",
    lineUserId: "demo-user",
    lineDisplayName: "示範球友",
    displayName: "示範球友",
    role: "member",
    identityType: claims.length ? "fixed" : null,
    claimedMemberId: claims[0]?.memberId || null,
    confirmedName: claims.length ? "示範球友" : null,
    nameConfirmedAt: claims.length ? "2027-01-01T00:00:00Z" : null,
    profileComplete: claims.length > 0,
    claims,
  };
}
function initialState(search: string): DemoState {
  const state = new URLSearchParams(search).get("state");
  return state && Object.hasOwn(STATES, state) ? (state as DemoState) : "unbound";
}

// No auth hook, API client, storage access, login redirect or real token is
// created here. Only injected in-memory functions reach the interactive forms.
export default function V9RianBindingDemo({ search }: { search: string }) {
  const [scenario, setScenario] = useState(() => initialState(search));
  const [identity, setIdentity] = useState(() => initialIdentity(scenario));
  const identityRef = useRef(identity);
  const scenarioRef = useRef(scenario);
  const [signedIn, setSignedIn] = useState(scenario !== "signed-out");
  const [slot, setSlot] = useState(0);
  const [sheet, setSheet] = useState<"join" | "claim" | "card" | null>(null);
  const [message, setMessage] = useState("");
  const [joinedEvents, setJoinedEvents] = useState<string[]>([]);
  const [offer, setOffer] = useState<{ bound: V9RianBinding; other: V9RianBinding } | null>(null);
  const [revision, setRevision] = useState(0);
  const event = EVENTS[slot]!;
  const context = getV9RianBinding("rian", event.groupId, identity)!;
  const updateIdentity = (next: V8LineIdentity) => {
    identityRef.current = next;
    setIdentity(next);
  };
  const reset = (state: DemoState) => {
    scenarioRef.current = state;
    setScenario(state);
    updateIdentity(initialIdentity(state));
    setSignedIn(state !== "signed-out");
    setSlot(0);
    setSheet(null);
    setOffer(null);
    setMessage("");
    setJoinedEvents([]);
    setRevision((value) => value + 1);
  };
  const api = useMemo<V9ClaimApi>(
    () => ({
      list: async (_token, _site, eventId) => {
        const groupId = EVENTS.find((item) => item.id === eventId)?.groupId;
        return MEMBERS.filter((member) => member.groupId === groupId).map((member) => ({
          ...member,
          claimedByOther: scenarioRef.current === "taken",
          claimedByMe: Boolean(
            identityRef.current.claims?.some((claim) => claim.memberId === member.memberId),
          ),
        }));
      },
      confirm: async (_token, input) => {
        const current = identityRef.current;
        if (input.identityType !== "fixed")
          throw new Error("展示模式只模擬綁定，不會更動正式帳號。");
        const member = MEMBERS.find((item) => item.memberId === input.memberId);
        if (!member || scenarioRef.current === "taken")
          throw new Error("這個名字已被認領，請聯絡管理員。");
        const claims: DemoClaim[] = [
          ...((current.claims || []) as DemoClaim[]).filter(
            (claim) => claim.groupId !== member.groupId,
          ),
          {
            memberId: member.memberId,
            memberName: member.name,
            siteId: "rian",
            groupId: member.groupId,
          },
        ];
        return {
          ...current,
          claims,
          identityType: "fixed",
          profileComplete: true,
          claimedMemberId: claims.some((claim) => claim.memberId === current.claimedMemberId)
            ? current.claimedMemberId
            : claims[0]!.memberId,
          confirmedName: current.confirmedName || input.displayName,
          nameConfirmedAt: "2027-01-01T00:00:00Z",
        };
      },
    }),
    [],
  );
  const confirmed = (next: V8LineIdentity) => {
    const bound = getV9RianBinding("rian", event.groupId, next)!;
    const other = getV9RianOtherBinding("rian", event.groupId, next);
    setOffer(!context.currentMemberId && bound.currentMemberId && other ? { bound, other } : null);
    updateIdentity(next);
    setSheet("card");
    setMessage("展示：綁定完成，沒有送出正式資料。");
  };
  const switchSlot = (index: number) => {
    setSlot(index);
    setSheet(null);
    setOffer(null);
  };
  const mockLogin = () => {
    setSignedIn(true);
    setSheet("join");
    setMessage("展示：已模擬登入，不會開啟 LINE。");
  };
  return (
    <div className="v9-app">
      <V9Styles />
      <main className="v9-binding-demo">
        <header className="v9-demo-banner">
          <strong>安全展示｜全部是假資料</strong>
          <p>不會讀取你的 LINE 帳號，不會送出認領、報名、申請或通知。重新整理就會重設。</p>
          <label htmlFor="v9-demo-state">展示狀態</label>
          <select
            id="v9-demo-state"
            value={scenario}
            onChange={(e) => reset(e.target.value as DemoState)}
          >
            {Object.entries(STATES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button type="button" className="v9-id-switch" onClick={() => reset(scenario)}>
            重設展示
          </button>
        </header>
        <div className="v9-demo-slots" aria-label="展示聚會時段">
          {["週一", "週四"].map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={slot === index}
              onClick={() => switchSlot(index)}
            >
              {label} 10–12
            </button>
          ))}
        </div>
        <section className="v9-demo-event">
          <h1>{context.title}</h1>
          <p>{event.eventDate} 10:00–12:00（展示聚會）</p>
          <p>
            週一：
            {getV9RianBinding("rian", "rian__D01", identity)?.currentMemberId ? "已綁定" : "未綁定"}
            <br />
            週四：
            {getV9RianBinding("rian", "rian__D04", identity)?.currentMemberId ? "已綁定" : "未綁定"}
          </p>
          {scenario === "pending" && (
            <p role="status">
              展示：申請季打待管理員確認。這是申請狀態示意，正式申請仍以管理員開放為準。
            </p>
          )}
          {!signedIn ? (
            <button type="button" className="v9-cta is-green" onClick={mockLogin}>
              用 LINE 登入（模擬）
            </button>
          ) : (
            <>
              <button
                type="button"
                className="v9-cta is-blue"
                onClick={() => setSheet(identity.profileComplete ? "card" : "join")}
              >
                {identity.profileComplete ? "我的球員卡" : "先確認身分"}
              </button>
              {identity.profileComplete && !context.currentMemberId && (
                <button
                  type="button"
                  className="v9-cta is-orange"
                  onClick={() => {
                    const cancelling = joinedEvents.includes(event.id);
                    setJoinedEvents((ids) =>
                      cancelling ? ids.filter((id) => id !== event.id) : [...ids, event.id],
                    );
                    setMessage(
                      cancelling
                        ? "展示：已取消本場報名。"
                        : "展示：已報名本場，正取第 2 位。沒有送出正式資料。",
                    );
                  }}
                >
                  {joinedEvents.includes(event.id) ? "取消報名" : "我要報名"}
                </button>
              )}
              <button type="button" className="v9-id-switch" onClick={() => setSheet("claim")}>
                {context.currentMemberId ? "更正綁定名字" : context.bindLabel}
              </button>
            </>
          )}
        </section>
        {message && <p role="status">{message}</p>}
        <a href={`${import.meta.env.BASE_URL}v9/rian`}>離開展示，前往正式日安</a>
      </main>
      <V9Sheet
        open={sheet !== null}
        title={
          sheet === "claim"
            ? context.bindLabel
            : sheet === "join"
              ? "日安・" + context.slotLabel
              : "我的球員卡"
        }
        onClose={() => {
          setSheet(null);
          setOffer(null);
        }}
      >
        <p className="v9-id-hint">安全展示：下方操作不會送出正式資料。</p>
        {sheet === "join" ? (
          <V9JoinContent
            key={`${revision}-${slot}`}
            token="demo-only"
            siteId="rian"
            eventId={event.id}
            lineIdentity={identity}
            fee={200}
            busy={false}
            claimContext={context}
            claimApi={api}
            onClaimed={confirmed}
            onLogin={mockLogin}
            onJoinTemp={async () => false}
            onConfirmTemp={async (name) => {
              updateIdentity({
                ...identityRef.current,
                confirmedName: name,
                displayName: name,
                profileComplete: true,
                identityType: identityRef.current.claims?.length ? "fixed" : "temp",
              });
              setSheet(null);
              setMessage("展示：身分已確認。請選日期，再按「我要報名」。");
              return true;
            }}
          />
        ) : sheet === "claim" ? (
          <V9RepickContent
            key={`${revision}-${slot}`}
            token="demo-only"
            siteId="rian"
            eventId={event.id}
            lineIdentity={identity}
            replaceMemberId={context.currentMemberId}
            claimContext={context}
            claimApi={api}
            onConfirmed={confirmed}
            onCancel={() => setSheet("card")}
          />
        ) : sheet === "card" ? (
          <>
            {offer && (
              <V9OtherSlotPrompt
                {...offer}
                onSkip={() => setOffer(null)}
                onBind={() => {
                  setSlot(EVENTS.findIndex((item) => item.groupId === offer.other.groupId));
                  setOffer(null);
                  setSheet("claim");
                }}
              />
            )}
            <V9PlayerCard
              identity={{
                signupId: "demo-signup",
                name: identity.confirmedName || "示範球友",
                signupType: context.currentMemberId ? "fixed" : "temp",
                status:
                  context.currentMemberId || joinedEvents.includes(event.id)
                    ? "confirmed"
                    : "unregistered",
              }}
              rank={context.currentMemberId ? 1 : joinedEvents.includes(event.id) ? 2 : null}
              event={event}
              progress={null}
              onBill={() => setMessage("展示帳單，沒有讀取正式帳務。")}
              onRename={async (name) => {
                updateIdentity({ ...identityRef.current, confirmedName: name, displayName: name });
                return true;
              }}
              onRepick={() => setSheet("claim")}
              onClaimHere={context.currentMemberId ? undefined : () => setSheet("claim")}
              claimHereLabel={context.bindLabel}
              repickLabel="更正綁定名字"
              onLogout={() => reset("signed-out")}
            />
          </>
        ) : null}
      </V9Sheet>
    </div>
  );
}
