// DRAW-V9 抽籤儀式 A 試做「竹籤筒＋搖手機」(示範頁 only, beside B). 「開始搖籤」
// opens a full-screen stage: shake the phone and the tube shakes with it,
// the sticks rattle. Filling the gauge takes about 5-6s of steady shaking
// (harder shakes fill faster, it stops the moment you stop and drains after
// a pause); the first one or two full gauges are a MISS (the stick peeks
// out and drops back) with a cheeky hint, so it takes 2-3 rounds; on the
// last one a stick flies out and the full-screen reveal (ink, streamers,
// the brush stroke 龍 / 虎 stick card with its red seal) plays like the
// 翻牌版. iPhone asks for motion access once; if it is refused or there is
// no motion sensor, holding the button shakes instead (same timing and
// misses). The team comes from the draw call, made when the stick flies;
// the shaking is only the rite.
import { useCallback, useEffect, useRef, useState } from "react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";

// Steady shaking for this long fills the gauge (at intensity 1).
const FILL_MS = 5500;
// A shake keeps the gauge filling only this long after it, so the gauge
// stops as soon as the hand does.
const ACTIVE_MS = 180;
// After this long without shaking the gauge drains (% per second).
const IDLE_MS = 450;
const DRAIN_PER_S = 24;
// Change in acceleration that counts as a shake; harder shakes (up to
// STRONG_DELTA) fill faster, from MIN_RATE to MAX_RATE times.
const SHAKE_DELTA = 10;
const STRONG_DELTA = 34;
const MIN_RATE = 0.8;
const MAX_RATE = 1.45;
const MISS_MS = 1300;
const FLY_MS = 900;
const STOP_HINTS = ["搖起來！", "不要停！", "繼續搖！"];
const MISS_HINTS = ["大力搖久一點！", "跳著搖！", "差一點！再搖一次", "籤卡住了，再用力搖！"];

// The sticks in the tube: left (%), height, lean, sink. Staggered on purpose.
const STICKS: Array<[number, number, number, number]> = [
  [0, 58, -11, 6],
  [13, 76, -5, 0],
  [25, 52, -8, 10],
  [38, 84, 1, 2],
  [51, 64, 6, 8],
  [63, 78, 3, 0],
  [77, 56, 10, 5],
];
// Tube swing: lean per m/s² of sideways gravity, extra kick per shake, cap.
const TILT_PER_G = 3.6;
const KICK_MAX = 20;
const TILT_MAX = 38;

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };
type Mode = "idle" | "motion" | "hold" | "miss" | "flying" | "reveal" | "shown";

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)] as T;
}

function StickCard({ team }: { team: V9DrawTeamKey }) {
  return (
    <div className={`v9d-stick-card is-${team}`}>
      <b className="v9d-brush">{team === "dragon" ? "龍" : "虎"}</b>
      <em className="v9d-seal">{V9_DRAW_TEAM_NAME[team]}</em>
      <p>{V9_DRAW_TEAM_NAME[team]}</p>
    </div>
  );
}

function Tube({ className, tilt }: { className: string; tilt: number }) {
  return (
    <div
      className={`v9d-tube${className}`}
      style={{ transform: `rotate(${tilt}deg)` }}
      aria-hidden="true"
    >
      <div className="v9d-sticks">
        {STICKS.map(([x, h, r, y], i) => (
          <i
            key={i}
            style={
              {
                "--i": i,
                "--x": `${x}%`,
                "--h": `${h}px`,
                "--r": `${r}deg`,
                "--y": `${y}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="v9d-tube-body">
        <span>籤</span>
      </div>
      <i className="v9d-stick-out" />
    </div>
  );
}

export function V9ShakeDraw({
  team,
  disabled,
  onDraw,
  onBusy,
}: {
  team: V9DrawTeamKey | null;
  disabled: boolean;
  onDraw: () => Promise<V9DrawTeamKey | null>;
  // True while the full-screen stage or reveal is open, so the page keeps
  // this mounted (and holds its own pop-ups) until the reveal is closed.
  onBusy?: (busy: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(team ? "shown" : "idle");
  const busy = mode !== "idle" && mode !== "shown";
  useEffect(() => {
    onBusy?.(busy);
  }, [busy, onBusy]);
  const [energy, setEnergy] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [note, setNote] = useState("");
  const [hint, setHint] = useState<{ text: string; key: number } | null>(null);
  const [result, setResult] = useState<V9DrawTeamKey | null>(team);
  const energyRef = useRef(0);
  const lastShake = useRef(0);
  const rate = useRef(1);
  const holding = useRef(false);
  // 1 or 2 misses before the stick comes out: 2-3 rounds in all.
  const missesLeft = useRef(1 + Math.floor(Math.random() * 2));
  const inputMode = useRef<"motion" | "hold">("motion");
  const last = useRef<{ x: number; y: number; z: number } | null>(null);
  const firing = useRef(false);
  const hintKey = useRef(0);
  const stopHinted = useRef(false);

  // Drawn elsewhere (another tab, the admin) while this page sits idle.
  useEffect(() => {
    if (team && mode === "idle") {
      setResult(team);
      setMode("shown");
    }
  }, [team, mode]);

  const say = (text: string) => {
    hintKey.current += 1;
    setHint({ text, key: hintKey.current });
  };

  const fire = useCallback(async () => {
    if (firing.current) return;
    firing.current = true;
    setMode("flying");
    const started = Date.now();
    const got = await onDraw();
    window.setTimeout(
      () => {
        setResult(got);
        setMode(got ? "reveal" : "idle");
        firing.current = false;
      },
      Math.max(0, FLY_MS - (Date.now() - started)),
    );
  }, [onDraw]);

  const full = useCallback(() => {
    if (missesLeft.current > 0) {
      missesLeft.current -= 1;
      setMode("miss");
      say(pick(MISS_HINTS));
      window.setTimeout(() => {
        energyRef.current = 0;
        setEnergy(0);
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
      if (holding.current) {
        lastShake.current = now;
        rate.current = 1;
      }
      const since = now - lastShake.current;
      let next = energyRef.current;
      if (lastShake.current && since < ACTIVE_MS) {
        next += (dt / FILL_MS) * 100 * rate.current;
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
      if (!prevA) return;
      const delta =
        Math.abs(now.x - prevA.x) + Math.abs(now.y - prevA.y) + Math.abs(now.z - prevA.z);
      // Lean with the phone, plus a kick to either side on each shake.
      const kick =
        delta > SHAKE_DELTA ? (Math.random() < 0.5 ? -1 : 1) * Math.min(KICK_MAX, delta * 0.7) : 0;
      setTilt(Math.max(-TILT_MAX, Math.min(TILT_MAX, now.x * TILT_PER_G + kick)));
      if (delta > SHAKE_DELTA) {
        lastShake.current = performance.now();
        const strength = Math.min(1, (delta - SHAKE_DELTA) / (STRONG_DELTA - SHAKE_DELTA));
        // Smooth it a little so one big jolt does not jump the gauge.
        rate.current = rate.current * 0.6 + (MIN_RATE + (MAX_RATE - MIN_RATE) * strength) * 0.4;
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [mode]);

  // Holding: the tube rocks on its own.
  useEffect(() => {
    if (mode !== "hold" && mode !== "motion") return;
    const timer = window.setInterval(() => {
      if (holding.current) setTilt((t) => (t > 0 ? -28 : 28));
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

  const leave = () => {
    holding.current = false;
    energyRef.current = 0;
    setEnergy(0);
    setTilt(0);
    setMode("idle");
  };

  const holdStart = () => {
    holding.current = true;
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

  // Inline: the start button, or the stick card once drawn.
  const inline =
    mode === "shown" && showTeam ? (
      <div className="v9d-shake">
        <StickCard team={showTeam} />
        <p className="v9d-shake-tip">你被分到 {V9_DRAW_TEAM_NAME[showTeam]}！</p>
      </div>
    ) : (
      <div className="v9d-shake">
        <Tube className="" tilt={0} />
        <button type="button" className="v9d-btn is-draw" disabled={disabled} onClick={start}>
          開始搖籤
        </button>
      </div>
    );

  if (mode === "idle" || mode === "shown") return inline;

  // The full-screen reveal, like the 翻牌版 ending.
  if (mode === "reveal" && showTeam) {
    return (
      <>
        {inline}
        <div
          className={`v9d-cer v9d-shake-full is-reveal team-${showTeam}`}
          onClick={() => setMode("shown")}
          role="dialog"
          aria-modal="true"
          aria-label="抽籤結果"
        >
          <div className="v9d-cer-spot" aria-hidden="true" />
          <div className="v9d-cer-ink" aria-hidden="true" />
          <div className="v9d-shake-reveal">
            <StickCard team={showTeam} />
          </div>
          <div className="v9d-cer-confetti" aria-hidden="true">
            {Array.from({ length: 28 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    "--i": i,
                    "--x": `${(i * 37) % 100}%`,
                    "--r": `${(i * 47) % 360}deg`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <p className="v9d-cer-title">你被分到 {V9_DRAW_TEAM_NAME[showTeam]}！</p>
          <p className="v9d-cer-skip">點一下關閉</p>
        </div>
      </>
    );
  }

  // The full-screen shaking stage.
  const live = (mode === "motion" || mode === "hold") && energy > 0;
  return (
    <>
      {inline}
      <div className="v9d-cer v9d-shake-full" role="dialog" aria-modal="true" aria-label="搖籤中">
        <div className="v9d-cer-spot" aria-hidden="true" />
        {mode !== "flying" ? (
          <button type="button" className="v9d-shake-close" onClick={leave} aria-label="離開搖籤">
            ✕
          </button>
        ) : null}
        <div className="v9d-shake-stage">
          <div className="v9d-shake-top">
            {mode === "miss" ? (
              <div className="v9d-miss">MISS！</div>
            ) : hint && mode !== "flying" ? (
              <p className="v9d-hint" key={hint.key} aria-live="assertive">
                {hint.text}
              </p>
            ) : null}
          </div>
          <Tube
            className={`${mode === "flying" ? " is-flying" : ""}${mode === "miss" ? " is-miss" : ""}${
              live ? " is-live" : ""
            }`}
            tilt={tilt}
          />
          <div className="v9d-energy" aria-label={`搖籤力道 ${Math.round(energy)}%`}>
            <i style={{ transform: `scaleX(${energy / 100})` }} />
          </div>
          {mode === "flying" ? (
            <p className="v9d-shake-tip">籤掉出來了…</p>
          ) : inputMode.current === "motion" ? (
            <>
              <p className="v9d-shake-tip">用力搖手機，要搖滿才會掉出籤！</p>
              <button type="button" className="v9d-mini" {...holdProps}>
                搖不動？按住這裡搖籤
              </button>
            </>
          ) : (
            <button type="button" className="v9d-btn is-draw v9d-hold-btn" {...holdProps}>
              按住搖籤
            </button>
          )}
          {note ? <p className="v9d-small">{note}</p> : null}
        </div>
      </div>
    </>
  );
}
