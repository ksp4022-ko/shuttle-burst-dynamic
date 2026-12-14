import { useEffect, useMemo, useRef, useState } from "react";
import { confirmV8LineProfile, fetchV8ClaimOptions, type V8ClaimOption } from "@/lib/v8-line-auth";
import type { V8LineIdentity } from "@/lib/v8-line-auth-storage";
import type { V9RianBinding } from "@/lib/v9-rian-binding";

export type V9ClaimApi = {
  list: typeof fetchV8ClaimOptions;
  confirm: typeof confirmV8LineProfile;
};
const LIVE_CLAIM_API: V9ClaimApi = { list: fetchV8ClaimOptions, confirm: confirmV8LineProfile };

// LINE identity in V9 (V9-006, temp-first). Same requests as V8 ACTIVE's
// profile step -- 季打 claim a name from the season list, 臨打 give the name
// to show; the Worker decides everything (V9 adds no rules).
//  - V9JoinContent: a viewer with no identity yet, opened by 我要報名.
//    臨打報名 is the main path; 季打 binding is the small link below.
//  - V9RepickContent: 選錯名字了 on the player card. Nothing changes until a
//    new identity is confirmed.

function errorText(reason: unknown, fallback: string) {
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

// Names still open to claim: the Worker flags names a LINE account already
// holds (claimedByOther / claimedByMe); both are left out.
function V9ClaimPicker({
  token,
  siteId,
  eventId,
  picked,
  disabled,
  onPick,
  emptyCard = false,
  onEmpty,
  claimContext,
  claimApi = LIVE_CLAIM_API,
}: {
  token: string;
  siteId: string;
  eventId: string;
  picked: V8ClaimOption | null;
  disabled: boolean;
  onPick: (member: V8ClaimOption) => void;
  // V9-015: an empty list shows the 都已認領 card instead of the plain line.
  emptyCard?: boolean;
  onEmpty?: (empty: boolean) => void;
  claimContext?: V9RianBinding | null | undefined;
  claimApi?: V9ClaimApi;
}) {
  const [claims, setClaims] = useState<V8ClaimOption[] | null>(null);
  const [claimError, setClaimError] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setClaims(null);
    setClaimError("");
    claimApi
      .list(token, siteId, eventId || undefined)
      .then((members) => {
        if (!cancelled) setClaims(members);
      })
      .catch((reason) => {
        if (cancelled) return;
        setClaims([]);
        setClaimError(errorText(reason, "季打名單讀取失敗"));
      });
    return () => {
      cancelled = true;
    };
  }, [token, siteId, eventId, round, claimApi]);

  const shown = useMemo(
    () =>
      (claims || []).filter((member) => {
        const flags = member as V8ClaimOption & {
          claimedByOther?: boolean;
          claimedByMe?: boolean;
        };
        if (claimContext && member.groupId !== claimContext.groupId) return false;
        return !flags.claimedByOther && (!flags.claimedByMe || Boolean(claimContext));
      }),
    [claims, claimContext],
  );
  const empty = claims !== null && !claimError && shown.length === 0;
  useEffect(() => {
    onEmpty?.(empty);
  }, [empty, onEmpty]);

  if (empty && emptyCard) {
    return (
      <div className="v9-id-empty" role="status">
        <img src={`${import.meta.env.BASE_URL}v9/state/empty.webp`} alt="" width={88} height={45} />
        <div>
          <strong>
            {claimContext ? claimContext.title + "目前沒有可綁定的名字" : "本季季打名字都已認領"}
          </strong>
          <p>如果你是季打、但名字被別人領走了，請聯絡管理員。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="v9-id-claims" role="listbox" aria-label="尚未認領的季打名單">
      {claims === null ? (
        <p className="v9-muted">讀取季打名單中…</p>
      ) : claimError ? (
        <div className="v9-id-note">
          <p className="v9-muted">季打名單讀取失敗：{claimError}</p>
          <button
            type="button"
            className="v9-badge is-paper"
            onClick={() => setRound((value) => value + 1)}
          >
            重新讀取
          </button>
        </div>
      ) : shown.length ? (
        shown.map((member) => (
          <button
            key={member.memberId}
            type="button"
            role="option"
            aria-selected={picked?.memberId === member.memberId}
            className={`v9-id-claim${picked?.memberId === member.memberId ? " is-picked" : ""}`}
            disabled={disabled}
            onClick={() => onPick(member)}
          >
            <span className="v9-id-claim-no">{member.orderNo || "-"}</span>
            {member.name}
          </button>
        ))
      ) : (
        <p className="v9-muted">
          目前沒有可認領的季打名字。名字已被認領但確定是你本人，請聯繫管理員。
        </p>
      )}
    </div>
  );
}

// 季打 binding: pick a name, then confirm (the name shown defaults to it).
function V9ClaimForm({
  token,
  siteId,
  eventId,
  submitLabel,
  onConfirmed,
  tempAction,
  tempOnlyWhenEmpty = false,
  replaceMemberId,
  claimContext,
  claimApi = LIVE_CLAIM_API,
}: {
  token: string;
  siteId: string;
  eventId: string;
  submitLabel: string;
  claimContext?: V9RianBinding | null | undefined;
  claimApi?: V9ClaimApi;
  // V9-043: the claim this pick corrects (選錯名字了); others stay.
  replaceMemberId?: string | null | undefined;
  onConfirmed: (identity: V8LineIdentity) => Promise<void> | void;
  // 「我是臨打」: a small link under the list; the main button when the
  // list is empty (V9-015).
  tempAction?: { label: string; onClick: () => void } | undefined;
  tempOnlyWhenEmpty?: boolean;
}) {
  const [empty, setEmpty] = useState(false);
  const [picked, setPicked] = useState<V8ClaimOption | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    setPicked(null);
    setError("");
  }, [siteId, eventId]);

  const submit = async () => {
    if (
      !picked ||
      submittingRef.current ||
      (claimContext && picked.groupId !== claimContext.groupId)
    )
      return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      const identity = await claimApi.confirm(token, {
        siteId,
        identityType: "fixed",
        memberId: picked.memberId,
        displayName: picked.name,
        ...(replaceMemberId ? { replaceMemberId } : {}),
      });
      await onConfirmed(identity);
    } catch (reason) {
      setError(errorText(reason, "身份確認失敗，請再試一次"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      {claimContext ? (
        <>
          <p className="v9-id-lead">
            {(claimContext.currentMemberId ? "更正" : "綁定") + claimContext.title}
          </p>
          <p className="v9-id-hint">請選自己的名字。週一、週四都有參加，請各綁定一次。</p>
          {claimContext.currentMemberName && (
            <p className="v9-id-hint">目前綁定：{claimContext.currentMemberName}</p>
          )}
          {claimContext.otherSlots.length > 0 && (
            <p className="v9-id-hint">{claimContext.otherSlots.join("、")}已綁定，完成後會保留。</p>
          )}
        </>
      ) : (
        !empty && <p className="v9-id-lead">選取你的名字</p>
      )}
      <V9ClaimPicker
        token={token}
        siteId={siteId}
        eventId={eventId}
        picked={picked}
        disabled={submitting}
        onPick={(member) => {
          setPicked(member);
          setError("");
        }}
        emptyCard
        claimContext={claimContext}
        claimApi={claimApi}
        onEmpty={setEmpty}
      />
      {error && <p className="v9-id-error">{error}</p>}
      {!empty && (
        <button
          type="button"
          className="v9-cta is-blue"
          disabled={!picked || submitting}
          aria-busy={submitting}
          onClick={() => void submit()}
        >
          {submitting
            ? "確認中…"
            : picked
              ? `${claimContext ? "確認綁定" : submitLabel}：${picked.name}`
              : "先選取你的名字"}
        </button>
      )}
      {tempAction &&
        (empty ? (
          <button type="button" className="v9-cta is-orange" onClick={tempAction.onClick}>
            {tempAction.label}
          </button>
        ) : tempOnlyWhenEmpty ? null : (
          <button type="button" className="v9-id-switch" onClick={tempAction.onClick}>
            {tempAction.label}
          </button>
        ))}
    </>
  );
}

function V9NameField({
  placeholder = "你的名字",
  value,
  onChange,
  onEnter,
  disabled,
}: {
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
  disabled: boolean;
}) {
  return (
    <>
      <label className="v9-label" htmlFor="v9-id-name">
        名字
      </label>
      <input
        id="v9-id-name"
        className="v9-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter();
        }}
        disabled={disabled}
        maxLength={24}
        placeholder={placeholder}
      />
    </>
  );
}

function lineNameOf(identity: V8LineIdentity) {
  return identity.lineDisplayName || identity.displayName || "";
}

export function V9JoinContent({
  token,
  siteId,
  eventId,
  lineIdentity,
  fee,
  busy,
  onJoinTemp,
  onConfirmTemp,
  onClaimed,
  onLogin,
  claimContext,
  claimApi = LIVE_CLAIM_API,
}: {
  token: string | null;
  siteId: string;
  eventId: string;
  lineIdentity: V8LineIdentity;
  fee: number | null;
  busy: boolean;
  // Confirms the 臨打 identity and signs up for this meetup in one go.
  onJoinTemp: (name: string) => Promise<boolean>;
  // Optional identity-only setup. Other callers retain their existing signup flow.
  onConfirmTemp?: ((name: string) => Promise<boolean>) | undefined;
  onClaimed: (identity: V8LineIdentity) => Promise<void> | void;
  onLogin: () => void;
  claimContext?: V9RianBinding | null | undefined;
  claimApi?: V9ClaimApi;
}) {
  const [mode, setMode] = useState<"temp" | "claim">("temp");
  const [name, setName] = useState(() => (claimContext ? "" : lineNameOf(lineIdentity)));
  const [submitting, setSubmitting] = useState(false);
  const confirmOnly = Boolean(onConfirmTemp);

  if (!token) {
    return (
      <div className="v9-sheet-empty">
        <p className="v9-muted">登入狀態已過期，請重新用 LINE 登入。</p>
        <button type="button" className="v9-cta is-green" onClick={onLogin}>
          重新用 LINE 登入
        </button>
      </div>
    );
  }

  if (mode === "claim") {
    return (
      <div className="v9-id">
        <button type="button" className="v9-id-back" onClick={() => setMode("temp")}>
          {confirmOnly ? "‹ 返回臨打身分" : "‹ 返回臨打報名"}
        </button>
        <V9ClaimForm
          token={token}
          siteId={siteId}
          eventId={eventId}
          submitLabel="我是"
          claimContext={claimContext}
          claimApi={claimApi}
          onConfirmed={onClaimed}
          tempAction={{ label: "我是臨打", onClick: () => setMode("temp") }}
          tempOnlyWhenEmpty
        />
      </div>
    );
  }

  const locked = busy || submitting;
  const submit = async () => {
    if (!name.trim() || locked) return;
    setSubmitting(true);
    try {
      await (onConfirmTemp ? onConfirmTemp(name.trim()) : onJoinTemp(name.trim()));
    } finally {
      setSubmitting(false);
    }
  };

  if (claimContext) {
    return (
      <div className="v9-id v9-join-cards">
        <section className="v9-join-card is-fixed" aria-label="季打綁定">
          <h3>季打綁定</h3>
          <button
            type="button"
            className="v9-cta is-blue"
            onClick={() => setMode("claim")}
            disabled={locked}
          >
            {claimContext.bindLabel}
          </button>
        </section>
        <section
          className="v9-join-card is-temp"
          aria-label={confirmOnly ? "臨打身分" : "臨打報名"}
        >
          <h3>{confirmOnly ? "臨打身分" : "臨打報名"}</h3>
          <V9NameField
            value={name}
            onChange={setName}
            onEnter={() => void submit()}
            disabled={locked}
            placeholder="點此填暱稱"
          />
          {confirmOnly ? (
            <p className="v9-id-hint">完成後再選日期報名</p>
          ) : (
            <dl className="v9-id-fee">
              <dt>本場費用</dt>
              <dd>{typeof fee === "number" ? `$${fee}` : "依聚會公告"}</dd>
            </dl>
          )}
          <button
            type="button"
            className="v9-cta is-orange"
            disabled={!name.trim() || locked}
            aria-busy={locked}
            onClick={() => void submit()}
          >
            {locked
              ? confirmOnly
                ? "確認中…"
                : "報名中…"
              : confirmOnly
                ? "確認身分"
                : "確認臨打報名"}
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="v9-id">
      <V9NameField
        value={name}
        onChange={setName}
        onEnter={() => void submit()}
        disabled={locked}
      />
      <p className="v9-id-hint">名單上會顯示這個名字，之後可以在球員卡修改。</p>
      {!confirmOnly && (
        <dl className="v9-id-fee">
          <dt>本場臨打費用</dt>
          <dd>{typeof fee === "number" ? `$${fee}` : "依聚會公告"}</dd>
        </dl>
      )}
      <button
        type="button"
        className="v9-cta is-orange"
        disabled={!name.trim() || locked}
        aria-busy={locked}
        onClick={() => void submit()}
      >
        {locked ? (confirmOnly ? "確認中…" : "報名中…") : confirmOnly ? "確認身分" : "確認報名"}
      </button>
      {!claimContext && (
        <button type="button" className="v9-id-switch" onClick={() => setMode("claim")}>
          我是本季季打，還沒綁定 →
        </button>
      )}
    </div>
  );
}

export function V9RepickContent({
  token,
  siteId,
  eventId,
  lineIdentity,
  replaceMemberId,
  onConfirmed,
  onCancel,
  claimContext,
  claimApi = LIVE_CLAIM_API,
}: {
  token: string;
  siteId: string;
  eventId: string;
  lineIdentity: V8LineIdentity;
  // V9-043: my 季打 member on this meetup, if any (the claim to correct).
  replaceMemberId?: string | null | undefined;
  onConfirmed: (identity: V8LineIdentity) => Promise<void> | void;
  // Absent when there is no identity to go back to.
  onCancel?: (() => void) | undefined;
  claimContext?: V9RianBinding | null | undefined;
  claimApi?: V9ClaimApi;
}) {
  const wasFixed = lineIdentity.identityType === "fixed";
  const [mode, setMode] = useState<"fixed" | "temp">("fixed");
  const [name, setName] = useState(
    () => lineIdentity.confirmedName || lineIdentity.displayName || lineNameOf(lineIdentity),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submitTemp = async () => {
    const displayName = name.trim();
    if (!displayName || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const identity = await claimApi.confirm(token, {
        siteId,
        identityType: "temp",
        displayName,
      });
      await onConfirmed(identity);
    } catch (reason) {
      setError(errorText(reason, "身份確認失敗，請再試一次"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="v9-id">
      {mode === "fixed" ? (
        <>
          <V9ClaimForm
            token={token}
            siteId={siteId}
            eventId={eventId}
            submitLabel={replaceMemberId ? "改成" : "我是"}
            claimContext={claimContext}
            claimApi={claimApi}
            replaceMemberId={replaceMemberId}
            onConfirmed={onConfirmed}
            tempAction={
              claimContext
                ? undefined
                : {
                    label: "我是臨打",
                    onClick: () => setMode("temp"),
                  }
            }
          />
        </>
      ) : (
        <>
          <button type="button" className="v9-id-back" onClick={() => setMode("fixed")}>
            ‹ 返回季打名單
          </button>
          {wasFixed && (
            <p className="v9-id-warn">
              改成臨打後，本季季打名額的請假與出席紀錄不會再顯示在這裡，報名會以臨打計費。
            </p>
          )}
          <V9NameField
            value={name}
            onChange={setName}
            onEnter={() => void submitTemp()}
            disabled={submitting}
          />
          {error && <p className="v9-id-error">{error}</p>}
          <button
            type="button"
            className="v9-cta is-orange"
            disabled={!name.trim() || submitting}
            aria-busy={submitting}
            onClick={() => void submitTemp()}
          >
            {submitting ? "確認中…" : "改成臨打"}
          </button>
        </>
      )}
      {onCancel && (
        <button type="button" className="v9-id-switch" onClick={onCancel}>
          取消，維持目前身份
        </button>
      )}
    </div>
  );
}
