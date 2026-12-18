// DRAW-V9 captain's batting order: drag or ▲▼, save as often as needed;
// others see it only once the admin locks it. A team one player short of
// the legs also picks who plays the last leg with player 1.
import { useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import type { V9DrawMe, V9DrawMember, V9DrawTeam, V9DrawTeamKey } from "@/lib/v9-draw";

function errorText(reason: unknown) {
  return (reason as { message?: string } | null)?.message || "儲存失敗，請稍後再試。";
}

export function V9DrawLineup({
  team,
  board,
  myLineup,
  legCount,
  onSave,
}: {
  team: V9DrawTeamKey;
  board: V9DrawTeam;
  myLineup: V9DrawMe["myLineup"];
  legCount: number;
  onSave: (order: string[], extraPartner: string | null) => Promise<void>;
}) {
  const saved = myLineup?.order?.length ? myLineup.order : null;
  const byId = new Map(board.members.map((m) => [m.signupId, m]));
  const initial = saved
    ? saved.map((id) => byId.get(id)).filter((m): m is V9DrawMember => Boolean(m))
    : board.members;
  const [order, setOrder] = useState<V9DrawMember[]>(
    initial.length === board.members.length ? initial : board.members,
  );
  const [extra, setExtra] = useState<string>(myLineup?.extraPartnerSignupId || "");
  const [dirty, setDirty] = useState(!saved);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const complete = board.members.length >= board.size;
  const short = order.length < legCount;

  if (board.lineupLocked) return null;
  if (!complete) {
    return (
      <section className={`v9d-lineup is-${team}`}>
        <h2>排棒次（隊長）</h2>
        <p className="v9d-small">
          隊員還沒全部抽完（{board.members.length}/{board.size}），抽完就能排棒次。
        </p>
      </section>
    );
  }
  const changed = (next: V9DrawMember[]) => {
    setOrder(next);
    setDirty(true);
  };
  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    changed(next);
  };
  const first = order[0]?.signupId || "";
  const extraOk = !short || (extra && extra !== first);
  const save = async () => {
    setSending(true);
    setError("");
    try {
      await onSave(
        order.map((member) => member.signupId),
        short ? extra || null : null,
      );
      setDirty(false);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setSending(false);
    }
  };
  return (
    <section className={`v9d-lineup is-${team}`}>
      <h2>排棒次（隊長）</h2>
      <p className="v9d-small">
        按住右邊的把手拖拉，或用 ▲▼ 調整，可以重複儲存。管理員鎖定前，其他人看不到順序。
      </p>
      <Reorder.Group axis="y" values={order} onReorder={changed} className="v9d-order">
        {order.map((member, index) => (
          <LineupRow
            key={member.signupId}
            member={member}
            index={index}
            last={index === order.length - 1}
            onMove={move}
          />
        ))}
      </Reorder.Group>
      <p className="v9d-small">
        搭檔輪轉：第 1 棒 1＋2 號、第 2 棒 2＋3 號…第 {Math.min(order.length, legCount)} 棒{" "}
        {order.length}＋1 號
        {short ? `；本隊少一人，第 ${legCount} 棒由 1 號搭配下面選的隊員。` : "。"}
      </p>
      {short ? (
        <label className="v9d-extra">
          第 {legCount} 棒 1 號（{order[0]?.name}）的搭檔
          <select
            value={extra}
            onChange={(e) => {
              setExtra(e.target.value);
              setDirty(true);
            }}
          >
            <option value="">請選擇</option>
            {order.slice(1).map((m) => (
              <option key={m.signupId} value={m.signupId}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {error ? <div className="v9d-notice">{error}</div> : null}
      <button
        type="button"
        className="v9d-btn is-send"
        onClick={save}
        disabled={sending || !extraOk || !dirty}
      >
        {sending ? "儲存中…" : dirty ? "儲存棒次" : "已儲存，等管理員鎖定"}
      </button>
    </section>
  );
}

function LineupRow({
  member,
  index,
  last,
  onMove,
}: {
  member: V9DrawMember;
  index: number;
  last: boolean;
  onMove: (index: number, delta: number) => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={member}
      dragListener={false}
      dragControls={controls}
      className="v9d-order-row"
    >
      <b className="v9d-leg">{index + 1}</b>
      <span className="v9d-name">{member.name}</span>
      <button
        type="button"
        aria-label="往前"
        disabled={index === 0}
        onClick={() => onMove(index, -1)}
      >
        ▲
      </button>
      <button type="button" aria-label="往後" disabled={last} onClick={() => onMove(index, 1)}>
        ▼
      </button>
      <span
        className="v9d-grip"
        aria-hidden="true"
        onPointerDown={(event) => controls.start(event)}
      >
        ≡
      </span>
    </Reorder.Item>
  );
}
