// DRAW-V9 抽籤儀式 A 試做「竹籤筒＋搖手機」(示範頁 only, beside B): shake
// the phone and the tube shakes with it, the sticks rattle; once shaken hard
// enough one stick flies out and the brush stroke 龍 / 虎 with its red seal
// appears. iPhone asks for motion access once; if it is refused or there is
// no motion sensor, holding the button shakes instead. The team comes from
// the draw call, made when the stick flies; the shaking is only the rite.
import { useCallback, useEffect, useRef, useState } from "react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";

const FULL = 100;
// One hard shake (change in acceleration) adds about this much.
const SHAKE_GAIN = 14;
const SHAKE_DELTA = 11;
const HOLD_GAIN = 6;
const HOLD_TICK_MS = 110;

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

export function V9ShakeDraw({
  team,
  disabled,
  onDraw,
}: {
  team: V9DrawTeamKey | null;
  disabled: boolean;
  onDraw: () => Promise<V9DrawTeamKey | null>;
}) {
  const [mode, setMode] = useState<"idle" | "motion" | "hold" | "flying" | "shown">(
    team ? "shown" : "idle",
  );
  const [energy, setEnergy] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<V9DrawTeamKey | null>(team);
  const energyRef = useRef(0);
  const last = useRef<{ x: number; y: number; z: number } | null>(null);
  const holdTimer = useRef<number | null>(null);
  const firing = useRef(false);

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

  const add = useCallback(
    (gain: number) => {
      energyRef.current = Math.min(FULL, energyRef.current + gain);
      setEnergy(energyRef.current);
      if (energyRef.current >= FULL) void fire();
    },
    [fire],
  );

  useEffect(() => {
    if (mode !== "motion") return;
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const now = { x: a.x, y: a.y, z: a.z };
      const prev = last.current;
      last.current = now;
      setTilt(Math.max(-22, Math.min(22, now.x * 2.4)));
      if (!prev) return;
      const delta = Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y) + Math.abs(now.z - prev.z);
      if (delta > SHAKE_DELTA) add(Math.min(SHAKE_GAIN, delta * 0.6));
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [mode, add]);

  useEffect(
    () => () => {
      if (holdTimer.current) window.clearInterval(holdTimer.current);
    },
    [],
  );

  const start = async () => {
    setNote("");
    const Motion = (window as unknown as { DeviceMotionEvent?: MotionPermission })
      .DeviceMotionEvent;
    if (!Motion) {
      setMode("hold");
      setNote("這支手機沒有動作感應，改用「按住搖籤」。");
      return;
    }
    if (typeof Motion.requestPermission === "function") {
      try {
        const answer = await Motion.requestPermission();
        if (answer !== "granted") {
          setMode("hold");
          setNote("沒有允許動作感應，改用「按住搖籤」。");
          return;
        }
      } catch {
        setMode("hold");
        setNote("無法使用動作感應，改用「按住搖籤」。");
        return;
      }
    }
    setMode("motion");
  };

  const holdStart = () => {
    if (holdTimer.current || mode === "flying") return;
    holdTimer.current = window.setInterval(() => {
      setTilt((t) => (t > 0 ? -16 : 16));
      add(HOLD_GAIN);
    }, HOLD_TICK_MS);
  };
  const holdEnd = () => {
    if (holdTimer.current) window.clearInterval(holdTimer.current);
    holdTimer.current = null;
    setTilt(0);
  };

  const shown = mode === "shown" && (result || team);
  const showTeam = result || team;
  return (
    <div className="v9d-shake">
      <div
        className={`v9d-tube${mode === "flying" ? " is-flying" : ""}${energy > 0 && !shown ? " is-live" : ""}`}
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
      {shown && showTeam ? (
        <div className={`v9d-stick-card is-${showTeam}`}>
          <b className="v9d-brush">{showTeam === "dragon" ? "龍" : "虎"}</b>
          <em className="v9d-seal">{V9_DRAW_TEAM_NAME[showTeam]}</em>
          <p>你被分到 {V9_DRAW_TEAM_NAME[showTeam]}！</p>
        </div>
      ) : (
        <>
          <div className="v9d-energy" aria-label={`搖籤力道 ${Math.round(energy)}%`}>
            <i style={{ width: `${energy}%` }} />
          </div>
          {mode === "idle" ? (
            <button type="button" className="v9d-btn is-draw" disabled={disabled} onClick={start}>
              開始搖籤
            </button>
          ) : mode === "motion" ? (
            <>
              <p className="v9d-shake-tip">用力搖手機！搖滿就會掉出一支籤</p>
              <button
                type="button"
                className="v9d-mini"
                onPointerDown={holdStart}
                onPointerUp={holdEnd}
                onPointerLeave={holdEnd}
                onPointerCancel={holdEnd}
                onContextMenu={(e) => e.preventDefault()}
              >
                搖不動？按住這裡搖籤
              </button>
            </>
          ) : mode === "hold" ? (
            <button
              type="button"
              className="v9d-btn is-draw"
              onPointerDown={holdStart}
              onPointerUp={holdEnd}
              onPointerLeave={holdEnd}
              onPointerCancel={holdEnd}
              onContextMenu={(e) => e.preventDefault()}
            >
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
