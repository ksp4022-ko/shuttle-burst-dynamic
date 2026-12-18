// DRAW-V9 抽籤儀式 A 試做「竹籤筒＋搖手機」(示範頁 only, beside B): shake
// the phone and the tube shakes with it, the sticks rattle. Filling the
// gauge takes about 5-6s of steady shaking (it drains when you stop); the
// first one or two full gauges are a MISS (the stick peeks out and drops
// back) with a cheeky hint, so it takes 2-3 rounds; on the last one a stick
// flies out and the brush stroke 龍 / 虎 with its red seal appears. iPhone
// asks for motion access once; if it is refused or there is no motion
// sensor, holding the button shakes instead (same timing and misses). The
// team comes from the draw call, made when the stick flies; the shaking is
// only the rite.
import { useCallback, useEffect, useRef, useState } from "react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";

// Steady shaking for this long fills the gauge.
const FILL_MS = 5500;
// A shake keeps the gauge filling for this long after it.
const ACTIVE_MS = 350;
// After this long without shaking the gauge drains (% per second).
const IDLE_MS = 700;
const DRAIN_PER_S = 22;
// Change in acceleration that counts as a shake / a big (jumping) one.
const SHAKE_DELTA = 11;
const BIG_DELTA = 26;
const BIG_BOOST = 1.5;
const MISS_MS = 1300;
const STOP_HINTS = ["搖起來！", "不要停！", "繼續搖！"];
const MISS_HINTS = ["大力搖久一點！", "跳著搖！", "差一點！再搖一次", "籤卡住了，再用力搖！"];

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };
type Mode = "idle" | "motion" | "hold" | "miss" | "flying" | "shown";

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T;
}

export function V9ShakeDraw({
  team,
  disabled,
  onDraw,
}: {
  team: V9DrawTeamKey | null;
  disabled: boolean;
  onDraw: () => Promise<V9DrawTeamKey | null>;
}) {
  const [mode, setMode] = useState<Mode>(team ? "shown" : "idle");
  const [energy, setEnergy] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [note, setNote] = useState("");
  const [hint, setHint] = useState<{ text: string; key: number } | null>(null);
  const [round, setRound] = useState(1);
  const [result, setResult] = useState<V9DrawTeamKey | null>(team);
  const energyRef = useRef(0);
  const lastShake = useRef(0);
  const boost = useRef(1);
  const holding = useRef(false);
  // 1 or 2 misses before the stick comes out: 2-3 rounds in all.
  const missesLeft = useRef(1 + Math.floor(Math.random() * 2));
  const inputMode = useRef<"motion" | "hold">("motion");
  const last = useRef<{ x: number; y: number; z: number } | null>(null);
  const firing = useRef(false);
  const hintKey = useRef(0);
  const stopHinted = useRef(false);

  const say = (text: string) => {
    hintKey.current += 1;
    setHint({ text, key: hintKey.current });
  };

  const fire = useCallback(async () => {
    if (firing.current) return;
    firing.current = true;
    setMode("flying");
    const got = await onDraw();
    window.setTimeout(() => {
      setResult(got);
      setMode(got ? "shown" : "idle");
      firing.current = false;
    }, 900);
  }, [onDraw]);

  const full = useCallback(() => {
    if (missesLeft.current > 0) {
      missesLeft.current -= 1;
      setMode("miss");
      say(pick(MISS_HINTS));
      window.setTimeout(() => {
        energyRef.current = 0;
        setEnergy(0);
        setRound((r) => r + 1);
        lastShake.current = 0;
        setMode(inputMode.current);
      }, MISS_MS);
      return;
    }
    void fire();
  }, [fire]);

  // The gauge: fills while shaking (or holding), drains after a pause.
  useEffect(() => {
    if (mode !== "motion" && mode !== "hold") return;
    let frame = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(64, now - prev);
      prev = now;
      if (holding.current) lastShake.current = now;
      const since = now - lastShake.current;
      let next = energyRef.current;
      if (lastShake.current && since < ACTIVE_MS) {
        next += (dt / FILL_MS) * 100 * boost.current;
        stopHinted.current = false;
      } else if (since > IDLE_MS && next > 0) {
        next -= (dt / 1000) * DRAIN_PER_S;
        if (!stopHinted.current && next > 8) {
          stopHinted.current = true;
          say(pick(STOP_HINTS));
        }
      }
      next = Math.max(0, Math.min(100, next));
      energyRef.current = next;
      setEnergy(next);
      if (next >= 100) {
        full();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [mode, full]);

  useEffect(() => {
    if (mode !== "motion") return;
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const now = { x: a.x, y: a.y, z: a.z };
      const prevA = last.current;
      last.current = now;
      setTilt(Math.max(-22, Math.min(22, now.x * 2.4)));
      if (!prevA) return;
      const delta =
        Math.abs(now.x - prevA.x) + Math.abs(now.y - prevA.y) + Math.abs(now.z - prevA.z);
      if (delta > SHAKE_DELTA) {
        lastShake.current = performance.now();
        boost.current = delta > BIG_DELTA ? BIG_BOOST : 1;
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [mode]);

  // Holding: the tube rocks on its own.
  useEffect(() => {
    if (mode !== "hold" && mode !== "motion") return;
    const timer = window.setInterval(() => {
      if (holding.current) setTilt((t) => (t > 0 ? -16 : 16));
    }, 110);
    return () => window.clearInterval(timer);
  }, [mode]);

  const start = async () => {
    setNote("");
    say("搖起來！");
    const Motion = (window as unknown as { DeviceMotionEvent?: MotionPermission })
      .DeviceMotionEvent;
    const goHold = (text: string) => {
      inputMode.current = "hold";
      setMode("hold");
      setNote(text);
    };
    if (!Motion) return goHold("這支手機沒有動作感應，改用「按住搖籤」。");
    if (typeof Motion.requestPermission === "function") {
      try {
        const answer = await Motion.requestPermission();
        if (answer !== "granted") return goHold("沒有允許動作感應，改用「按住搖籤」。");
      } catch {
        return goHold("無法使用動作感應，改用「按住搖籤」。");
      }
    }
    inputMode.current = "motion";
    setMode("motion");
  };

  const holdStart = () => {
    holding.current = true;
    boost.current = 1;
  };
  const holdEnd = () => {
    holding.current = false;
    setTilt(0);
  };
  const holdProps = {
    onPointerDown: holdStart,
    onPointerUp: holdEnd,
    onPointerLeave: holdEnd,
    onPointerCancel: holdEnd,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const showTeam = result || team;
  const shown = mode === "shown" && showTeam;
  const live = (mode === "motion" || mode === "hold") && energy > 0;
  return (
    <div className="v9d-shake">
      <div
        className={`v9d-tube${mode === "flying" ? " is-flying" : ""}${mode === "miss" ? " is-miss" : ""}${
          live ? " is-live" : ""
        }`}
        style={{ transform: `rotate(${shown ? 0 : tilt}deg)` }}
        aria-hidden="true"
      >
        <div className="v9d-sticks">
          {Array.from({ length: 7 }, (_, i) => (
            <i
              key={i}
              style={{ "--i": i, "--h": `${46 + ((i * 13) % 24)}px` } as React.CSSProperties}
            />
          ))}
        </div>
        <div className="v9d-tube-body">
          <span>籤</span>
        </div>
        <i className="v9d-stick-out" />
      </div>
      {mode === "miss" ? <div className="v9d-miss">MISS！</div> : null}
      {shown && showTeam ? (
        <div className={`v9d-stick-card is-${showTeam}`}>
          <b className="v9d-brush">{showTeam === "dragon" ? "龍" : "虎"}</b>
          <em className="v9d-seal">{V9_DRAW_TEAM_NAME[showTeam]}</em>
          <p>你被分到 {V9_DRAW_TEAM_NAME[showTeam]}！</p>
        </div>
      ) : (
        <>
          {mode !== "idle" && hint ? (
            <p className="v9d-hint" key={hint.key} aria-live="assertive">
              {hint.text}
            </p>
          ) : null}
          <div className="v9d-energy" aria-label={`搖籤力道 ${Math.round(energy)}%`}>
            <i style={{ width: `${energy}%` }} />
          </div>
          {mode !== "idle" && mode !== "flying" ? (
            <p className="v9d-small">第 {round} 次搖籤</p>
          ) : null}
          {mode === "idle" ? (
            <button type="button" className="v9d-btn is-draw" disabled={disabled} onClick={start}>
              開始搖籤
            </button>
          ) : mode === "motion" || (mode === "miss" && inputMode.current === "motion") ? (
            <>
              <p className="v9d-shake-tip">用力搖手機，要搖滿才會掉出籤！</p>
              <button type="button" className="v9d-mini" {...holdProps}>
                搖不動？按住這裡搖籤
              </button>
            </>
          ) : mode === "hold" || mode === "miss" ? (
            <button type="button" className="v9d-btn is-draw" {...holdProps}>
              按住搖籤
            </button>
          ) : (
            <p className="v9d-shake-tip">籤掉出來了…</p>
          )}
          {note ? <p className="v9d-small">{note}</p> : null}
        </>
      )}
    </div>
  );
}
