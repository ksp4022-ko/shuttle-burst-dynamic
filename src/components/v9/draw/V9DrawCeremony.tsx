// DRAW-V9 抽籤儀式 B「龍虎對決翻牌」: the screen dims under a spotlight, 3-2-1,
// two face-down cards swap places faster and faster, then one comes to the
// centre, grows and turns over: the team's ink splashes out, the mascot
// jumps out and gold streamers fall. The team always comes from the Worker
// (the request starts on the tap); the show only waits for it. A tap skips
// to the end; reduced motion gets a short fade.
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { V9_DRAW_TEAM_NAME, type V9DrawTeamKey } from "@/lib/v9-draw";

const ART = `${import.meta.env.BASE_URL}v9/mascot/`;
const COUNT_MS = 560;
// Swap gaps: slow -> fast -> settle.
const SWAPS = [360, 300, 240, 190, 150, 130, 120, 140, 190, 260];

export type V9CeremonyPhase = "count" | "shuffle" | "wait" | "reveal" | "done";

export function V9DrawCeremony({
  team,
  onClose,
}: {
  // null until the Worker answered.
  team: V9DrawTeamKey | null;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<V9CeremonyPhase>(reduce ? "wait" : "count");
  const [count, setCount] = useState(3);
  const [swapped, setSwapped] = useState(false);
  const [swapMs, setSwapMs] = useState(SWAPS[0] ?? 300);
  const timers = useRef<number[]>([]);
  const later = (ms: number, task: () => void) => {
    timers.current.push(window.setTimeout(task, ms));
  };

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
    },
    [],
  );

  // 3-2-1, then the swaps.
  useEffect(() => {
    if (reduce) return;
    later(COUNT_MS, () => setCount(2));
    later(COUNT_MS * 2, () => setCount(1));
    later(COUNT_MS * 3, () => {
      setPhase("shuffle");
      let at = 0;
      SWAPS.forEach((gap, i) => {
        at += gap;
        later(at, () => {
          setSwapMs(gap);
          setSwapped((s) => !s);
          if (i === SWAPS.length - 1) later(gap, () => setPhase("wait"));
        });
      });
    });
  }, [reduce]);

  // Reveal as soon as both the swaps are over and the team is known.
  useEffect(() => {
    if (phase !== "wait" || !team) return;
    setPhase("reveal");
    later(reduce ? 250 : 2600, () => setPhase("done"));
  }, [phase, team, reduce]);

  const skip = () => {
    if (!team) return;
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
    setPhase("done");
  };

  const revealing = phase === "reveal" || phase === "done";
  return (
    <div
      className={`v9d-cer is-${phase}${team ? ` team-${team}` : ""}${reduce ? " is-reduce" : ""}`}
      onClick={phase === "done" ? onClose : skip}
      role="dialog"
      aria-modal="true"
      aria-label="抽籤中"
    >
      <div className="v9d-cer-spot" aria-hidden="true" />
      {phase === "count" ? (
        <div className="v9d-cer-count" key={count} aria-live="assertive">
          {count}
        </div>
      ) : null}
      {phase === "shuffle" || phase === "wait" || revealing ? (
        <div
          className="v9d-cer-table"
          style={{ "--swap-ms": `${swapMs}ms` } as React.CSSProperties}
        >
          <div
            className={`v9d-cer-card is-a${swapped ? " is-right" : ""}${revealing ? " is-picked" : ""}`}
          >
            <div className="v9d-cer-inner">
              <div className="v9d-cer-face is-back">
                <img src={`${ART}shuttle.webp`} alt="" />
                <span>籤</span>
              </div>
              <div className={`v9d-cer-face is-front${team ? ` is-${team}` : ""}`}>
                {team ? (
                  <>
                    <img src={`${ART}rally-${team}.webp`} alt="" />
                    <strong>{V9_DRAW_TEAM_NAME[team]}</strong>
                  </>
                ) : null}
              </div>
            </div>
          </div>
          <div
            className={`v9d-cer-card is-b${swapped ? " is-left" : ""}${revealing ? " is-gone" : ""}`}
          >
            <div className="v9d-cer-inner">
              <div className="v9d-cer-face is-back">
                <img src={`${ART}shuttle.webp`} alt="" />
                <span>籤</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {revealing && team ? (
        <>
          <div className="v9d-cer-ink" aria-hidden="true" />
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
          <p className="v9d-cer-title">你被分到 {V9_DRAW_TEAM_NAME[team]}！</p>
        </>
      ) : null}
      {phase === "wait" && !team ? <p className="v9d-cer-hint">揭曉中…</p> : null}
      <p className="v9d-cer-skip">{phase === "done" ? "點一下關閉" : team ? "點一下跳過" : ""}</p>
    </div>
  );
}
