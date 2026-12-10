// DRAW-V9 page styles: V9 ink-wash 龍虎 look on rice paper -- deep navy,
// white, gold and red; 龍隊 navy + gold, 虎隊 red + gold. Phone first.
// Scoped under .v9d-page.
const V9_DRAW_CSS = `
.v9d-page {
  --d-ink: #16120f;
  --d-navy: #14254a;
  --d-navy-2: #23396b;
  --d-red: #b8322a;
  --d-red-2: #d9473b;
  --d-gold: #d8a93c;
  --d-gold-soft: #f6e3b0;
  --d-paper: #f8f3e7;
  --d-white: #ffffff;
  --d-muted: #6b6256;
  --d-line: 2.5px solid var(--d-ink);
  min-height: 100dvh;
  color: var(--d-ink);
  font-family: "Noto Sans TC", system-ui, -apple-system, sans-serif;
  background:
    radial-gradient(ellipse 60% 28% at 8% 0%, rgba(20, 37, 74, .16), transparent 70%),
    radial-gradient(ellipse 55% 26% at 100% 18%, rgba(184, 50, 42, .14), transparent 70%),
    radial-gradient(ellipse 80% 30% at 50% 100%, rgba(216, 169, 60, .14), transparent 70%),
    var(--d-paper);
  padding: max(12px, env(safe-area-inset-top)) 16px max(28px, env(safe-area-inset-bottom));
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none; user-select: none;
}
.v9d-page *, .v9d-page *::before, .v9d-page *::after { box-sizing: border-box; }
.v9d-page img { -webkit-user-drag: none; -webkit-touch-callout: none; }
.v9d-page button { font: inherit; color: inherit; cursor: pointer; }
.v9d-page { position: relative; }
.v9d-main { max-width: 520px; margin: 0 auto; display: grid; gap: 16px; }
/* /v9test: room for the PREVIEW tag above the logo */
.v9d-page:has(.v9-preview-badge) .v9d-main { padding-top: 26px; }
.v9d-page .v9-preview-badge {
  position: absolute; top: max(8px, env(safe-area-inset-top)); left: 12px; z-index: 5;
  background: var(--d-ink); color: #fff; font-size: 11px; font-weight: 900; letter-spacing: .06em;
  border-radius: 999px; padding: 3px 9px;
}

.v9d-title { display: block; width: 168px; height: auto; margin: 0 auto; }
.v9d-head { text-align: center; padding-top: 8px; }
.v9d-head h1, .v9d-message h1 {
  margin: 6px 0 0; font-size: 28px; font-weight: 900; letter-spacing: .14em;
  color: var(--d-navy); text-shadow: 2px 2px 0 var(--d-gold-soft);
}
.v9d-event { margin: 4px 0 0; color: var(--d-muted); font-size: 14px; font-weight: 700; }
.v9d-hi { margin: 2px 0 0; font-size: 15px; font-weight: 800; }
.v9d-demo {
  display: flex; align-items: center; gap: 8px; margin: 10px auto 0; max-width: 360px;
  background: var(--d-gold-soft); border: 2px dashed var(--d-ink); border-radius: 12px; padding: 6px 8px 6px 12px;
  font-size: 12.5px; font-weight: 700; text-align: left; line-height: 1.4;
}
.v9d-demo button {
  flex: none; border: 2px solid var(--d-ink); border-radius: 10px; background: var(--d-white);
  padding: 4px 10px; font-size: 13px; font-weight: 900;
}

.v9d-message {
  margin-top: 18vh; text-align: center; display: grid; gap: 12px; justify-items: center;
  background: var(--d-white); border: var(--d-line); border-radius: 22px; padding: 22px 18px;
  box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-message p { margin: 0; color: var(--d-muted); font-size: 15px; line-height: 1.6; }

.v9d-btn {
  border: var(--d-line); border-radius: 16px; padding: 12px 22px; font-size: 18px; font-weight: 900;
  letter-spacing: .08em; background: var(--d-gold); box-shadow: 0 4px 0 var(--d-ink);
  transition: transform .12s ease, box-shadow .12s ease;
}
.v9d-btn:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 var(--d-ink); }
.v9d-btn:disabled { opacity: .5; cursor: default; }
.v9d-btn.is-line { background: #06c755; color: #fff; }
.v9d-btn.is-ghost { background: var(--d-white); font-size: 15px; padding: 8px 16px; }
.v9d-btn.is-draw {
  width: min(260px, 100%); font-size: 24px; letter-spacing: .3em; padding: 14px 22px;
  background: linear-gradient(180deg, #f2c75a, var(--d-gold)); color: var(--d-ink);
}
.v9d-btn.is-send { width: 100%; background: var(--d-gold); }
.v9d-btn.is-send.is-confirm { background: var(--d-red-2); color: #fff; }

.v9d-draw {
  display: grid; justify-items: center; gap: 12px;
  background: var(--d-white); border: var(--d-line); border-radius: 22px; padding: 18px 16px 16px;
  box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-wait { font-size: 16px; font-weight: 800; color: var(--d-muted); padding: 18px 0; }
.v9d-notice { background: #ffe1dd; color: var(--d-red); border-radius: 12px; padding: 8px 12px; font-size: 14px; font-weight: 700; }
.v9d-small { margin: 0; color: var(--d-muted); font-size: 13px; line-height: 1.5; text-align: center; }
.v9d-result { margin: 0; font-size: 22px; font-weight: 900; letter-spacing: .06em; }
.v9d-result.is-dragon { color: var(--d-navy); }
.v9d-result.is-tiger { color: var(--d-red); }

/* the card: face down (籤) -> shakes while the Worker draws -> flips */
.v9d-card-wrap { display: grid; justify-items: center; gap: 12px; width: 100%; }
.v9d-card {
  position: relative; width: 168px; height: 216px; transform-style: preserve-3d;
  transition: transform .8s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.v9d-card.is-up { transform: rotateY(180deg); }
.v9d-card.is-instant { transition: none; }
.v9d-card.is-shaking { animation: v9d-shake .35s ease-in-out infinite; }
.v9d-face {
  position: absolute; inset: 0; border: 3px solid var(--d-ink); border-radius: 20px;
  -webkit-backface-visibility: hidden; backface-visibility: hidden;
  display: grid; place-items: center; align-content: center; gap: 6px; box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-front {
  background:
    repeating-linear-gradient(45deg, rgba(216, 169, 60, .22) 0 6px, transparent 6px 14px),
    linear-gradient(160deg, var(--d-navy-2), var(--d-navy));
  color: var(--d-gold);
}
.v9d-front img { width: 46px; height: auto; filter: drop-shadow(0 2px 0 rgba(0,0,0,.35)); }
.v9d-front span { font-size: 64px; font-weight: 900; line-height: 1; text-shadow: 0 3px 0 var(--d-ink); }
.v9d-back { transform: rotateY(180deg); background: var(--d-white); }
.v9d-back img { width: 128px; height: auto; }
.v9d-back strong { font-size: 30px; font-weight: 900; letter-spacing: .14em; }
.v9d-back.is-dragon { background: linear-gradient(180deg, #fff, #e8edf7); border-color: var(--d-navy); }
.v9d-back.is-dragon strong { color: var(--d-navy); text-shadow: 2px 2px 0 var(--d-gold-soft); }
.v9d-back.is-tiger { background: linear-gradient(180deg, #fff, #fbe7e3); border-color: var(--d-red); }
.v9d-back.is-tiger strong { color: var(--d-red); text-shadow: 2px 2px 0 var(--d-gold-soft); }
@keyframes v9d-shake {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-4deg) translateY(-2px); }
  75% { transform: rotate(4deg) translateY(-2px); }
}

/* board */
.v9d-board { display: grid; gap: 10px; }
.v9d-progress {
  display: grid; grid-template-columns: auto auto 1fr; align-items: center; gap: 8px;
  font-size: 14px; font-weight: 800; color: var(--d-muted);
}
.v9d-progress strong { font-size: 20px; color: var(--d-ink); font-variant-numeric: tabular-nums; }
.v9d-bar { height: 10px; border: 2px solid var(--d-ink); border-radius: 999px; background: var(--d-white); overflow: hidden; }
.v9d-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--d-navy), var(--d-gold), var(--d-red)); transition: width .4s ease; }
.v9d-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.v9d-team { border: 3px solid var(--d-ink); border-radius: 18px; overflow: hidden; background: var(--d-white); box-shadow: 0 4px 0 var(--d-ink); min-width: 0; }
.v9d-team-head { display: flex; align-items: center; gap: 6px; padding: 8px 8px 6px; color: #fff; }
.v9d-team.is-dragon .v9d-team-head { background: linear-gradient(160deg, var(--d-navy-2), var(--d-navy)); border-bottom: 3px solid var(--d-gold); }
.v9d-team.is-tiger .v9d-team-head { background: linear-gradient(160deg, var(--d-red-2), var(--d-red)); border-bottom: 3px solid var(--d-gold); }
.v9d-team-head img { width: 46px; height: auto; flex: none; background: rgba(255,255,255,.92); border-radius: 12px; padding: 2px; }
.v9d-team-head h2 { margin: 0; font-size: 18px; font-weight: 900; letter-spacing: .1em; color: var(--d-gold-soft); }
.v9d-team-head p { margin: 0; font-size: 11.5px; font-weight: 700; opacity: .92; white-space: nowrap; }
.v9d-members { list-style: none; margin: 0; padding: 6px; display: grid; gap: 4px; }
.v9d-members li {
  display: flex; align-items: center; gap: 4px; min-height: 30px; padding: 3px 6px; border-radius: 10px;
  background: #faf6ec; font-size: 14px; font-weight: 800;
}
.v9d-members li.is-me { background: var(--d-gold-soft); }
.v9d-members li.is-empty { background: transparent; border: 1.5px dashed #c9bfae; color: #aa9f8d; font-weight: 600; }
.v9d-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v9d-cap { flex: none; font-style: normal; font-size: 11px; font-weight: 900; color: var(--d-ink); background: var(--d-gold); border-radius: 999px; padding: 1px 6px; }
.v9d-leg {
  flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%;
  background: var(--d-ink); color: var(--d-gold-soft); font-size: 12px; font-weight: 900;
}
.v9d-locked { margin: 0; padding: 0 8px 8px; font-size: 12px; font-weight: 800; color: var(--d-muted); }

/* captain: batting order */
.v9d-lineup {
  display: grid; gap: 10px; background: var(--d-white); border: var(--d-line); border-radius: 22px;
  padding: 14px; box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-lineup.is-dragon { border-color: var(--d-navy); }
.v9d-lineup.is-tiger { border-color: var(--d-red); }
.v9d-lineup h2 { margin: 0; font-size: 18px; font-weight: 900; letter-spacing: .08em; }
.v9d-order { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.v9d-order-row {
  display: flex; align-items: center; gap: 6px; padding: 6px 8px; border: 2px solid var(--d-ink);
  border-radius: 12px; background: #faf6ec; font-weight: 800; font-size: 15px;
}
.v9d-order-row button {
  flex: none; width: 34px; height: 30px; border: 2px solid var(--d-ink); border-radius: 8px; background: var(--d-white);
  font-size: 12px; line-height: 1;
}
.v9d-order-row button:disabled { opacity: .3; cursor: default; }
.v9d-grip { flex: none; width: 30px; text-align: center; font-size: 22px; line-height: 1; color: var(--d-muted); touch-action: none; cursor: grab; }

@media (max-width: 360px) {
  .v9d-team-head img { width: 36px; }
  .v9d-team-head h2 { font-size: 16px; }
  .v9d-members li { font-size: 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .v9d-card { transition: none; }
  .v9d-card.is-shaking { animation: none; opacity: .7; }
}
`;

export function V9DrawStyles() {
  return <style>{V9_DRAW_CSS}</style>;
}
