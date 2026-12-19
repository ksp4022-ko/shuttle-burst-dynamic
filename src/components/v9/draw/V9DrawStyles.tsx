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
.v9d-wait { display: grid; justify-items: center; gap: 10px; font-size: 16px; font-weight: 800; color: var(--d-muted); padding: 18px 0; }
.v9d-wait-go { font-size: 14px; }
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

/* demo bar controls */
.v9d-demo { flex-direction: column; align-items: stretch; }
.v9d-demo-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.v9d-seg { display: inline-flex; border: 2px solid var(--d-ink); border-radius: 10px; overflow: hidden; background: var(--d-white); }
.v9d-seg button { border: 0; background: transparent; padding: 4px 9px; font-size: 12.5px; font-weight: 900; }
.v9d-seg button[aria-pressed="true"] { background: var(--d-navy); color: var(--d-gold-soft); }
.v9d-mini {
  display: inline-flex; align-items: center; justify-content: center; border: 2px solid var(--d-ink); border-radius: 10px;
  background: var(--d-white); padding: 5px 10px; font-size: 13px; font-weight: 900; color: var(--d-ink); text-decoration: none;
}
.v9d-mini:disabled { opacity: .45; }
.v9d-mini.is-on { background: var(--d-navy); color: var(--d-gold-soft); }
.v9d-mini.is-danger { background: var(--d-red-2); color: #fff; }

/* before the draw: two face-down cards */
.v9d-pair { display: flex; gap: 14px; justify-content: center; }
.v9d-mini-card { position: relative; width: 112px; height: 148px; }
.v9d-mini-card:nth-child(1) { transform: rotate(-6deg); }
.v9d-mini-card:nth-child(2) { transform: rotate(6deg); }
.v9d-mini-card img { width: 34px; }
.v9d-mini-card span { font-size: 44px; }

/* B 龍虎對決翻牌: the overlay */
.v9d-cer {
  position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; overflow: hidden;
  background: radial-gradient(ellipse at 50% 40%, #1a2547, #080c1a 70%); color: #fff; animation: v9d-cer-in .3s ease both;
  -webkit-user-select: none; user-select: none;
}
@keyframes v9d-cer-in { from { opacity: 0; } to { opacity: 1; } }
.v9d-cer-spot {
  position: absolute; inset: -20%; pointer-events: none;
  background: radial-gradient(circle at 50% 46%, rgba(255, 236, 180, .32) 0 18%, rgba(255, 236, 180, .08) 30%, transparent 46%);
  animation: v9d-spot 2.4s ease-in-out infinite alternate;
}
@keyframes v9d-spot { from { transform: scale(.94); } to { transform: scale(1.06); } }
.v9d-cer-count {
  position: relative; font-size: 132px; font-weight: 900; color: var(--d-gold);
  text-shadow: 0 6px 0 var(--d-ink), 0 0 40px rgba(216, 169, 60, .6);
  animation: v9d-count .56s cubic-bezier(.2, .8, .2, 1) both;
}
@keyframes v9d-count { 0% { transform: scale(2.2); opacity: 0; } 35% { transform: scale(1); opacity: 1; } 100% { transform: scale(.85); opacity: .15; } }
.v9d-cer-table { position: relative; width: 300px; height: 260px; }
.v9d-cer-card {
  position: absolute; top: 20px; width: 140px; height: 190px; perspective: 900px;
  transition: left var(--swap-ms, 300ms) cubic-bezier(.6, 0, .4, 1), transform var(--swap-ms, 300ms) ease, opacity .4s ease;
}
.v9d-cer-card.is-a { left: 0; }
.v9d-cer-card.is-b { left: 160px; }
.v9d-cer-card.is-a.is-right { left: 160px; transform: translateY(-26px) rotate(8deg); }
.v9d-cer-card.is-b.is-left { left: 0; transform: translateY(18px) rotate(-8deg); }
.v9d-cer.is-shuffle .v9d-cer-card { filter: drop-shadow(0 10px 18px rgba(0,0,0,.5)); }
.v9d-cer-card.is-picked {
  left: 80px !important; transform: translateY(-6px) scale(1.32) !important; z-index: 2;
  transition: left .45s cubic-bezier(.2, .8, .2, 1), transform .45s cubic-bezier(.2, .8, .2, 1);
}
.v9d-cer-card.is-gone { opacity: 0; transform: translateY(60px) scale(.7) !important; }
.v9d-cer-inner { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.2, .8, .2, 1) .35s; }
.v9d-cer-card.is-picked .v9d-cer-inner { transform: rotateY(180deg); }
.v9d-cer-face {
  position: absolute; inset: 0; border: 3px solid var(--d-ink); border-radius: 18px; display: grid; place-items: center; align-content: center; gap: 4px;
  -webkit-backface-visibility: hidden; backface-visibility: hidden; box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-cer-face.is-back {
  background: repeating-linear-gradient(45deg, rgba(216, 169, 60, .25) 0 6px, transparent 6px 14px), linear-gradient(160deg, var(--d-navy-2), var(--d-navy));
  color: var(--d-gold);
}
.v9d-cer-face.is-back img { width: 40px; }
.v9d-cer-face.is-back span { font-size: 56px; font-weight: 900; text-shadow: 0 3px 0 var(--d-ink); }
.v9d-cer-face.is-front { transform: rotateY(180deg); background: #fff; }
.v9d-cer-face.is-front img { width: 104px; height: auto; animation: v9d-pop .7s cubic-bezier(.2, 1.6, .4, 1) 1.05s both; }
.v9d-cer-face.is-front strong { font-size: 26px; font-weight: 900; letter-spacing: .14em; }
.v9d-cer-face.is-front.is-dragon { border-color: var(--d-navy); }
.v9d-cer-face.is-front.is-dragon strong { color: var(--d-navy); text-shadow: 2px 2px 0 var(--d-gold-soft); }
.v9d-cer-face.is-front.is-tiger { border-color: var(--d-red); }
.v9d-cer-face.is-front.is-tiger strong { color: var(--d-red); text-shadow: 2px 2px 0 var(--d-gold-soft); }
@keyframes v9d-pop { 0% { transform: scale(.2) translateY(30px); opacity: 0; } 70% { transform: scale(1.15) translateY(-6px); opacity: 1; } 100% { transform: scale(1); } }
.v9d-cer-ink {
  position: absolute; left: 50%; top: 44%; width: 160px; height: 160px; margin: -80px 0 0 -80px; border-radius: 47% 53% 42% 58% / 55% 41% 59% 45%;
  pointer-events: none; opacity: 0; animation: v9d-ink 1.1s cubic-bezier(.2, .8, .2, 1) .8s both;
}
.v9d-cer.team-dragon .v9d-cer-ink { background: radial-gradient(circle, var(--d-navy-2) 0 40%, rgba(20, 37, 74, .55) 62%, transparent 72%); }
.v9d-cer.team-tiger .v9d-cer-ink { background: radial-gradient(circle, var(--d-red-2) 0 40%, rgba(184, 50, 42, .55) 62%, transparent 72%); }
@keyframes v9d-ink { 0% { transform: scale(.2) rotate(0deg); opacity: 0; } 30% { opacity: .95; } 100% { transform: scale(4.2) rotate(40deg); opacity: .5; } }
.v9d-cer-table { z-index: 1; }
.v9d-cer-confetti { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.v9d-cer-confetti i {
  position: absolute; top: -20px; left: var(--x); width: 8px; height: 16px; border-radius: 2px;
  background: var(--d-gold); opacity: 0; animation: v9d-fall 2.2s cubic-bezier(.3, .6, .4, 1) calc(1.1s + var(--i) * 35ms) both;
}
.v9d-cer-confetti i:nth-child(3n) { background: #fff3c4; width: 6px; height: 12px; }
.v9d-cer-confetti i:nth-child(4n) { background: #f2c75a; }
.v9d-cer.team-dragon .v9d-cer-confetti i:nth-child(5n) { background: #4f74c9; }
.v9d-cer.team-tiger .v9d-cer-confetti i:nth-child(5n) { background: var(--d-red-2); }
@keyframes v9d-fall {
  0% { transform: translateY(0) rotate(0deg); opacity: 1; }
  100% { transform: translateY(105vh) rotate(var(--r)); opacity: .9; }
}
.v9d-cer-title {
  position: absolute; left: 0; right: 0; bottom: 22%; z-index: 4; margin: 0; text-align: center; font-size: 30px; font-weight: 900;
  letter-spacing: .08em; color: var(--d-gold-soft); text-shadow: 0 3px 0 var(--d-ink); animation: v9d-title .5s ease 1.3s both;
}
@keyframes v9d-title { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
.v9d-cer-hint { position: absolute; bottom: 26%; margin: 0; font-size: 18px; font-weight: 800; color: var(--d-gold-soft); }
.v9d-cer-skip { position: absolute; bottom: max(22px, env(safe-area-inset-bottom)); margin: 0; font-size: 13px; color: rgba(255,255,255,.7); }
.v9d-cer.is-reduce .v9d-cer-card, .v9d-cer.is-reduce .v9d-cer-inner { transition: none; }
.v9d-cer.is-reduce .v9d-cer-ink, .v9d-cer.is-reduce .v9d-cer-confetti { display: none; }
.v9d-cer.is-reduce .v9d-cer-face.is-front img, .v9d-cer.is-reduce .v9d-cer-title { animation: none; }

/* A 竹籤筒＋搖手機 */
.v9d-shake { display: grid; justify-items: center; gap: 12px; width: 100%; }
.v9d-tube { position: relative; width: 110px; height: 220px; transform-origin: 50% 90%; transition: transform .08s linear; }
.v9d-tube-body {
  position: absolute; left: 0; right: 0; bottom: 0; height: 160px; border: 3px solid var(--d-ink); border-radius: 18px 18px 26px 26px;
  background: repeating-linear-gradient(90deg, #c98a3c 0 10px, #b8772f 10px 12px), #c98a3c; box-shadow: 0 5px 0 var(--d-ink);
  display: grid; place-items: center;
}
.v9d-tube-body::before, .v9d-tube-body::after { content: ""; position: absolute; left: -3px; right: -3px; height: 12px; background: var(--d-gold); border: 3px solid var(--d-ink); }
.v9d-tube-body::before { top: 22px; }
.v9d-tube-body::after { bottom: 26px; }
.v9d-tube-body span { position: relative; z-index: 1; font-size: 44px; font-weight: 900; color: var(--d-red); background: var(--d-paper); border: 2.5px solid var(--d-ink); border-radius: 8px; padding: 0 6px; }
.v9d-sticks { position: absolute; left: 12px; right: 12px; bottom: 140px; height: 90px; }
.v9d-sticks i, .v9d-stick-out {
  position: absolute; bottom: 0; width: 14px; height: var(--h); overflow: hidden;
  background: linear-gradient(90deg, #f8e7bd 0 35%, #e8c98e 65%, #d3ad6c);
  border: 2px solid var(--d-ink); border-radius: 7px 7px 2px 2px;
}
.v9d-sticks i::before, .v9d-stick-out::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 13px; background: var(--d-red); border-bottom: 2px solid var(--d-ink); }
.v9d-sticks i::after, .v9d-stick-out::after { content: ""; position: absolute; left: 0; right: 0; top: 19px; height: 3px; background: var(--d-gold); }
.v9d-sticks i {
  left: var(--x); z-index: calc(var(--i) % 2); transform-origin: 50% 100%;
  transform: translateY(var(--y)) rotate(var(--r));
}
.v9d-tube.is-live .v9d-sticks i { animation: v9d-rattle .16s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -23ms); }
@keyframes v9d-rattle {
  from { transform: translateY(var(--y)) rotate(calc(var(--r) - 4deg)); }
  to { transform: translateY(calc(var(--y) - 7px)) rotate(calc(var(--r) + 4deg)); }
}
.v9d-stick-out { left: 50%; bottom: 140px; width: 16px; --h: 86px; margin-left: -8px; opacity: 0; z-index: 2; }
.v9d-tube.is-flying .v9d-stick-out { animation: v9d-fly .9s cubic-bezier(.2, .8, .2, 1) both; }
@keyframes v9d-fly { 0% { opacity: 1; transform: translateY(0) rotate(0); } 100% { opacity: 1; transform: translateY(-120px) rotate(380deg); } }
.v9d-energy { width: min(240px, 100%); height: 12px; border: 2px solid var(--d-ink); border-radius: 999px; background: var(--d-white); overflow: hidden; }
.v9d-energy i { display: block; width: 100%; height: 100%; background: linear-gradient(90deg, var(--d-gold), var(--d-red-2)); transform-origin: 0 50%; will-change: transform; }
/* A: the full-screen stage and reveal */
.v9d-shake-full { touch-action: none; }
.v9d-shake-stage { position: relative; z-index: 1; display: grid; justify-items: center; gap: 16px; width: min(320px, calc(100% - 32px)); }
.v9d-shake-top { min-height: 58px; display: grid; place-items: center; }
.v9d-shake-full .v9d-hint { color: var(--d-gold-soft); text-shadow: 0 3px 0 var(--d-ink); font-size: 26px; }
.v9d-shake-full .v9d-miss { margin: 0; font-size: 80px; line-height: 1; letter-spacing: .06em; text-shadow: 0 5px 0 var(--d-ink), 0 0 28px rgba(232, 80, 60, .55); }
.v9d-shake-full .v9d-shake-tip, .v9d-shake-full .v9d-small { color: rgba(255, 255, 255, .86); text-align: center; }
.v9d-shake-full .v9d-tube { width: 130px; height: 260px; transition: transform .1s ease-out; }
.v9d-shake-full .v9d-shake-top { min-height: 92px; }
.v9d-shake-full .v9d-energy { width: 100%; height: 16px; border-color: var(--d-gold); background: rgba(255, 255, 255, .12); }
.v9d-page .v9d-shake-full .v9d-mini {
  min-height: 44px; padding: 8px 16px; font-size: 15px; color: var(--d-gold-soft); background: rgba(255, 255, 255, .08);
  border-color: var(--d-gold); -webkit-touch-callout: none;
}
.v9d-shake-full .v9d-hold-btn { width: 100%; min-height: 64px; font-size: 20px; -webkit-touch-callout: none; }
.v9d-shake-close {
  position: absolute; z-index: 2; top: max(14px, env(safe-area-inset-top)); right: 14px; width: 40px; height: 40px; border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, .5); background: rgba(0, 0, 0, .25); color: #fff; font-size: 18px; font-weight: 900;
}
.v9d-shake-reveal { position: relative; z-index: 2; transform: scale(1.25); animation: v9d-pop .7s cubic-bezier(.2, 1.6, .4, 1) .2s both; }
.v9d-shake-full.is-reveal .v9d-cer-title { bottom: 16%; }
.v9d-tube.is-miss .v9d-stick-out { animation: v9d-peek 1.2s cubic-bezier(.3, .7, .3, 1) both; }
@keyframes v9d-peek {
  0% { opacity: 1; transform: translateY(0); }
  35% { opacity: 1; transform: translateY(-46px) rotate(-6deg); }
  55% { transform: translateY(-40px) rotate(8deg); }
  100% { opacity: 1; transform: translateY(0) rotate(0); }
}
.v9d-tube.is-miss { animation: v9d-thud .3s ease .55s 2; }
@keyframes v9d-thud { 50% { transform: translateY(6px) scaleY(.96); } }
.v9d-miss {
  margin: -8px 0 0; font-size: 44px; font-weight: 900; letter-spacing: .08em; color: var(--d-red-2);
  text-shadow: 0 3px 0 var(--d-ink); animation: v9d-miss-pop .5s cubic-bezier(.2, 1.6, .4, 1) both;
}
@keyframes v9d-miss-pop { 0% { transform: scale(2.4) rotate(-12deg); opacity: 0; } 100% { transform: scale(1) rotate(-6deg); opacity: 1; } }
.v9d-hint {
  margin: 0; font-size: 22px; font-weight: 900; color: var(--d-navy); text-shadow: 2px 2px 0 var(--d-gold-soft);
  animation: v9d-hint-pop .45s cubic-bezier(.2, 1.5, .4, 1) both;
}
@keyframes v9d-hint-pop { 0% { transform: scale(.4); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
.v9d-shake-tip { margin: 0; font-size: 16px; font-weight: 900; color: var(--d-navy); }
.v9d-stick-card {
  position: relative; display: grid; justify-items: center; gap: 4px; width: 200px; padding: 18px 12px 14px;
  background: linear-gradient(180deg, #fbf3de, #f3e2b8); border: 3px solid var(--d-ink); border-radius: 14px; box-shadow: 0 5px 0 var(--d-ink);
  animation: v9d-title .5s ease both;
}
.v9d-brush { font-size: 96px; line-height: 1; font-weight: 900; font-family: "Noto Serif TC", "Noto Sans TC", serif; }
.v9d-stick-card.is-dragon .v9d-brush { color: var(--d-navy); }
.v9d-stick-card.is-tiger .v9d-brush { color: var(--d-red); }
.v9d-seal {
  position: absolute; right: 12px; top: 12px; font-style: normal; font-size: 13px; font-weight: 900; color: #fff; background: var(--d-red);
  border: 2px solid #7a1d16; border-radius: 6px; padding: 4px 4px; writing-mode: vertical-rl; letter-spacing: .1em;
  animation: v9d-stamp .45s cubic-bezier(.2, 1.4, .4, 1) .35s both;
}
@keyframes v9d-stamp { 0% { transform: scale(2.4) rotate(-20deg); opacity: 0; } 100% { transform: scale(1) rotate(-8deg); opacity: 1; } }
.v9d-stick-card p { margin: 0; font-size: 18px; font-weight: 900; color: var(--d-ink); }

/* 換棒提醒 版本 C 斜切對決 */
.v9d-swap {
  position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 14px;
  background: rgba(8, 12, 26, .72); animation: v9d-cer-in .25s ease both;
}
.v9d-swap-card {
  position: relative; width: min(380px, 100%); height: min(640px, calc(100dvh - 28px)); display: grid; grid-template-rows: 1fr 1fr;
  overflow: hidden; border: 3px solid var(--d-ink); border-radius: 22px; box-shadow: 0 6px 0 var(--d-ink);
  background: linear-gradient(150deg, var(--d-red-2), var(--d-red));
  animation: v9d-swap-pop .4s cubic-bezier(.2, 1.3, .4, 1) both;
}
@keyframes v9d-swap-pop { 0% { transform: scale(.6); opacity: 0; } 100% { transform: none; opacity: 1; } }
.v9d-swap-half { position: relative; display: grid; align-content: center; gap: 4px; padding: 16px 18px; color: #fff; min-height: 0; }
.v9d-swap-half.is-dragon {
  z-index: 1; background: linear-gradient(150deg, var(--d-navy-2), var(--d-navy)); clip-path: polygon(0 0, 100% 0, 100% 78%, 0 100%);
  padding-bottom: 54px; filter: drop-shadow(0 4px 0 var(--d-ink));
}
.v9d-swap-half.is-tiger {
  margin-top: -52px; padding-top: 64px; padding-bottom: 84px; justify-items: end; text-align: right;
}
.v9d-swap-mascot { position: absolute; width: 28%; max-width: 110px; filter: drop-shadow(0 4px 0 rgba(0, 0, 0, .25)); pointer-events: none; }
.v9d-swap-half.is-dragon .v9d-swap-mascot { right: 4%; top: 8%; }
.v9d-swap-half.is-tiger .v9d-swap-mascot { left: 4%; top: auto; bottom: 84px; width: 22%; }
.v9d-swap-team { font-size: 17px; font-weight: 900; letter-spacing: .14em; color: var(--d-gold-soft); }
.v9d-swap-thanks { font-size: 18px; font-weight: 800; color: rgba(255, 255, 255, .82); }
.v9d-swap-in { display: grid; gap: 2px; animation: v9d-swap-drop .55s cubic-bezier(.2, 1.5, .4, 1) 1s both; }
.v9d-swap-half.is-tiger .v9d-swap-in { justify-items: end; }
@keyframes v9d-swap-drop { 0% { transform: translateY(-24px) scale(.8); opacity: 0; } 100% { transform: none; opacity: 1; } }
.v9d-swap-up {
  flex: none; padding: 3px 11px; border: 2px solid var(--d-ink); border-radius: 999px; background: var(--d-gold); color: var(--d-ink);
  box-shadow: 0 3px 0 var(--d-ink); font-size: 16px; font-weight: 900; white-space: nowrap; transform: rotate(-6deg);
  animation: v9d-swap-tag .45s cubic-bezier(.2, 1.6, .4, 1) 1.45s both;
}
.v9d-swap-half.is-tiger .v9d-swap-up { transform: rotate(6deg); animation-name: v9d-swap-tag-r; }
@keyframes v9d-swap-tag { 0% { transform: scale(2) rotate(-6deg); opacity: 0; } 100% { transform: rotate(-6deg); opacity: 1; } }
@keyframes v9d-swap-tag-r { 0% { transform: scale(2) rotate(6deg); opacity: 0; } 100% { transform: rotate(6deg); opacity: 1; } }
.v9d-swap-person { display: flex; align-items: center; gap: 10px; min-width: 0; max-width: 100%; }
.v9d-swap-half.is-tiger .v9d-swap-person { flex-direction: row-reverse; }
.v9d-swap-person b {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 36px; font-weight: 900; line-height: 1.1;
  text-shadow: 0 3px 0 rgba(0, 0, 0, .3);
}
.v9d-swap-no {
  flex: none; display: grid; place-items: center; align-content: center; width: 60px; height: 60px; border-radius: 50%;
  background: var(--d-gold); color: var(--d-ink); border: 3px solid var(--d-ink); font-size: 34px; font-weight: 900; line-height: 1;
}
.v9d-swap-pair { font-size: 21px; font-weight: 900; color: rgba(255, 255, 255, .92); }
.v9d-swap-thanks, .v9d-swap-pair { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; }
.v9d-swap-half.is-tiger .v9d-swap-thanks, .v9d-swap-half.is-tiger .v9d-swap-pair { justify-content: flex-end; }
.v9d-swap-chip {
  flex: none; display: inline-grid; place-items: center; width: 1.45em; height: 1.45em; border-radius: 50%;
  font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums;
}
.v9d-swap-chip.is-gold { background: var(--d-gold); color: var(--d-ink); border: 2px solid var(--d-ink); }
.v9d-swap-chip.is-line { border: 2px solid rgba(255, 255, 255, .75); color: #fff; font-size: .9em; }
.v9d-swap-half.is-dragon .v9d-swap-name, .v9d-swap-half.is-dragon .v9d-swap-person b { color: #8fe3ff; }
.v9d-swap-half.is-tiger .v9d-swap-name, .v9d-swap-half.is-tiger .v9d-swap-person b { color: #ffe36e; }
.v9d-swap-name { font-weight: 900; }
.v9d-swap-stamp {
  position: absolute; left: 50%; top: 50%; z-index: 2; transform: translate(-50%, -62%) rotate(-8deg); white-space: nowrap;
  display: grid; justify-items: center; padding: 4px 20px 6px; border: 3px solid var(--d-ink); border-radius: 14px;
  background: var(--d-gold); color: var(--d-ink); box-shadow: 0 5px 0 var(--d-ink);
  font-size: 46px; line-height: 1.05; font-weight: 900; letter-spacing: .12em;
  animation: v9d-swap-stamp .5s cubic-bezier(.2, 1.6, .4, 1) .3s both;
}
.v9d-swap-stamp small { font-size: 20px; letter-spacing: .02em; font-variant-numeric: tabular-nums; }
@keyframes v9d-swap-stamp {
  0% { transform: translate(-50%, -62%) rotate(-8deg) scale(2.2); opacity: 0; }
  100% { transform: translate(-50%, -62%) rotate(-8deg); opacity: 1; }
}
.v9d-swap .v9d-btn.v9d-swap-ok { position: absolute; left: 16px; right: 16px; bottom: 14px; z-index: 3; width: auto; font-size: 24px; font-weight: 900; letter-spacing: .04em; }

/* 流程進度條 */
.v9d-steps { position: relative; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); margin: 0; padding: 2px 0 0; list-style: none; }
.v9d-steps::before, .v9d-steps-fill { content: ""; position: absolute; left: 10%; top: 17px; height: 4px; border-radius: 2px; }
.v9d-steps::before { right: 10%; background: #d9cdb6; }
.v9d-steps-fill { background: var(--d-gold); transition: width .5s ease; }
.v9d-steps li { position: relative; display: grid; justify-items: center; gap: 3px; font-size: 12px; font-weight: 900; color: var(--d-muted); }
.v9d-steps em {
  font-style: normal; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%;
  border: 2.5px solid var(--d-ink); background: var(--d-white); font-size: 14px; color: var(--d-ink);
}
.v9d-steps li.is-done em { background: var(--d-navy); color: var(--d-gold-soft); }
.v9d-steps li.is-now { color: var(--d-ink); }
.v9d-steps li.is-now em { background: var(--d-gold); transform: scale(1.12); box-shadow: 0 0 0 4px rgba(216, 169, 60, .35); }
.v9d-stage-card {
  display: grid; gap: 10px; background: var(--d-white); border: var(--d-line); border-radius: 20px; padding: 14px; box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-stage-card.is-dragon { border-color: var(--d-navy); box-shadow: 0 5px 0 var(--d-navy); }
.v9d-stage-card.is-tiger { border-color: var(--d-red); box-shadow: 0 5px 0 var(--d-red); }
.v9d-stage-card h2 { margin: 0; font-size: 20px; font-weight: 900; }
.v9d-progress-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; font-size: 14px; font-weight: 900; }
.v9d-vote-progress { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; font-size: 14px; font-weight: 900; }
.v9d-vote-bar { height: 12px; border: 2px solid var(--d-ink); border-radius: 99px; background: #f1eadb; overflow: hidden; }
.v9d-vote-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--d-gold), var(--d-red-2)); transition: width .4s ease; }
.v9d-vote-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.v9d-vote-list li {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 7px 8px;
  border: 2px solid #e0d4bd; border-radius: 12px; background: var(--d-white);
}
.v9d-vote-list li.is-mine { border-color: var(--d-navy); background: #eef3ff; }
.v9d-vote-av { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: #e8eefb; color: var(--d-navy); font-weight: 900; }
.v9d-vote-list b { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 17px; font-weight: 900; overflow: hidden; }
.v9d-page .v9d-vote-list button {
  min-height: 40px; min-width: 72px; padding: 0 12px; border: 2px solid var(--d-ink); border-radius: 10px; background: var(--d-white);
  font-size: 14px; font-weight: 900; color: var(--d-ink);
}
.v9d-page .v9d-vote-list button[aria-pressed="true"] { background: var(--d-navy); color: var(--d-gold-soft); }
.v9d-page .v9d-vote-list button:disabled { opacity: .55; }
.v9d-vote-winner { margin: 0; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.v9d-vote-winner b { font-size: 30px; font-weight: 900; }
.v9d-stage-card.is-dragon .v9d-vote-winner b { color: var(--d-navy); }
.v9d-stage-card.is-tiger .v9d-vote-winner b { color: var(--d-red); }
.v9d-vote-winner span { font-size: 15px; font-weight: 800; color: var(--d-muted); }
.v9d-stage-wait { justify-items: center; text-align: center; }
.v9d-dots { display: flex; gap: 6px; }
.v9d-dots i { width: 10px; height: 10px; border-radius: 50%; background: var(--d-gold); animation: v9d-blink 1s infinite alternate; }
.v9d-dots i:nth-child(2) { animation-delay: .2s; }
.v9d-dots i:nth-child(3) { animation-delay: .4s; }
@keyframes v9d-blink { from { opacity: .25; } to { opacity: 1; } }

/* 換階段彈窗 */
.v9d-stagepop {
  position: relative; width: min(380px, 100%); overflow: hidden; border: 3px solid var(--d-ink); border-radius: 22px; box-shadow: 0 6px 0 var(--d-ink);
  animation: v9d-swap-pop .4s cubic-bezier(.2, 1.3, .4, 1) both;
}
.v9d-stagepop.is-stage {
  display: grid; justify-items: center; gap: 12px; padding: 22px 16px 16px; text-align: center; color: #fff;
  background: linear-gradient(160deg, var(--d-navy-2), var(--d-navy));
}
.v9d-stagepop-stamp {
  background: var(--d-gold); color: var(--d-ink); border: 3px solid var(--d-ink); border-radius: 14px; box-shadow: 0 5px 0 var(--d-ink);
  padding: 2px 18px 4px; font-size: 34px; font-weight: 900; letter-spacing: .1em; transform: rotate(-6deg);
  animation: v9d-swap-tag .5s cubic-bezier(.2, 1.6, .4, 1) .25s both;
}
.v9d-stagepop-big { margin: 0; font-size: 26px; line-height: 1.3; font-weight: 900; }
.v9d-stagepop-sm { margin: 0; font-size: 15px; font-weight: 700; color: rgba(255, 255, 255, .85); }
.v9d-swap .v9d-btn.v9d-stagepop-ok { width: 100%; font-size: 20px; font-weight: 900; letter-spacing: .04em; }
.v9d-stagepop.is-result { display: grid; background: linear-gradient(150deg, var(--d-red-2), var(--d-red)); }
.v9d-stagepop-half { position: relative; display: grid; gap: 2px; padding: 18px 18px 16px; color: #fff; }
.v9d-stagepop-half.is-dragon {
  z-index: 1; background: linear-gradient(150deg, var(--d-navy-2), var(--d-navy)); clip-path: polygon(0 0, 100% 0, 100% 80%, 0 100%);
  padding-bottom: 40px;
}
.v9d-stagepop-half.is-tiger { margin-top: -20px; padding-top: 30px; justify-items: end; text-align: right; }
.v9d-stagepop-team { font-size: 16px; font-weight: 900; letter-spacing: .12em; color: var(--d-gold-soft); }
.v9d-stagepop-half b { font-size: 36px; line-height: 1.15; font-weight: 900; text-shadow: 0 3px 0 rgba(0, 0, 0, .3); }
.v9d-stagepop-half.is-dragon b { color: #8fe3ff; }
.v9d-stagepop-half.is-tiger b { color: #ffe36e; }
.v9d-stagepop-votes { font-size: 16px; font-weight: 800; color: rgba(255, 255, 255, .88); }
.v9d-stagepop.is-result .v9d-stagepop-stamp { position: absolute; z-index: 2; left: 50%; top: 44%; translate: -50% -50%; font-size: 28px; }
.v9d-stagepop.is-result .v9d-stagepop-ok { margin: 4px 16px 16px; width: auto; }

/* score */
.v9d-score {
  display: grid; gap: 10px; background: var(--d-white); border: var(--d-line); border-radius: 22px; padding: 14px; box-shadow: 0 5px 0 var(--d-ink);
}
.v9d-score h2 { margin: 0; font-size: 18px; font-weight: 900; }
.v9d-score-top { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.v9d-score-side { border: 3px solid var(--d-ink); border-radius: 16px; padding: 8px; text-align: center; color: #fff; }
.v9d-score-side.is-dragon { background: linear-gradient(160deg, var(--d-navy-2), var(--d-navy)); }
.v9d-score-side.is-tiger { background: linear-gradient(160deg, var(--d-red-2), var(--d-red)); }
.v9d-score-side.is-win { box-shadow: 0 0 0 4px var(--d-gold); }
.v9d-score-side span { display: block; font-size: 15px; font-weight: 900; color: var(--d-gold-soft); letter-spacing: .1em; }
.v9d-score-side strong { display: block; font-size: 56px; line-height: 1.05; font-weight: 900; font-variant-numeric: tabular-nums; }
.v9d-page .v9d-score-side.is-tap {
  position: relative; display: block; width: 100%; font: inherit; color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; user-select: none; -webkit-user-select: none;
  box-shadow: 0 5px 0 var(--d-ink); transition: transform .08s ease, box-shadow .08s ease;
}
.v9d-page .v9d-score-side.is-tap:active { transform: translateY(4px) scale(.98); box-shadow: 0 1px 0 var(--d-ink); }
.v9d-score-side.is-tap strong { font-size: 72px; }
.v9d-score-side.is-tap em { display: block; font-style: normal; font-size: 12px; font-weight: 800; color: rgba(255, 255, 255, .75); }
.v9d-pop {
  position: absolute; left: 50%; top: 38%; font-style: normal; font-size: 34px; font-weight: 900; color: var(--d-gold-soft);
  text-shadow: 0 3px 0 var(--d-ink); pointer-events: none; animation: v9d-pop-up .7s cubic-bezier(.2, .8, .2, 1) both;
}
@keyframes v9d-pop-up { 0% { transform: translate(-50%, 10px) scale(.6); opacity: 0; } 25% { opacity: 1; transform: translate(-50%, -14px) scale(1.15); } 100% { transform: translate(-50%, -60px) scale(1); opacity: 0; } }
.v9d-tap-row { display: flex; justify-content: center; }
.v9d-score-meta { margin: 0; text-align: center; font-size: 15px; font-weight: 900; }
.v9d-score.is-over .v9d-score-meta { color: var(--d-red); font-size: 18px; }
.v9d-oncourt { display: grid; gap: 4px; padding: 8px 10px 10px; border-radius: 14px; background: #faf6ec; }
.v9d-oncourt-label { margin: 0; text-align: center; font-size: 12px; font-weight: 900; color: var(--d-muted); letter-spacing: .08em; }
.v9d-oncourt-sides { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 6px; }
.v9d-oncourt-side {
  display: grid; justify-items: center; gap: 2px; min-width: 0; padding: 8px 6px 10px; border-radius: 12px;
  font-size: 23px; font-weight: 900; line-height: 1.25;
}
.v9d-oncourt-side.is-dragon { background: rgba(31, 51, 100, .1); color: var(--d-navy); border-top: 4px solid var(--d-navy); }
.v9d-oncourt-side.is-tiger { background: rgba(184, 50, 42, .1); color: var(--d-red); border-top: 4px solid var(--d-red); }
.v9d-oncourt-side b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v9d-oncourt-team {
  margin-bottom: 2px; padding: 1px 10px; border-radius: 999px; font-size: 12px; letter-spacing: .1em; color: #fff; background: var(--d-navy);
}
.v9d-oncourt-side.is-tiger .v9d-oncourt-team { background: var(--d-red); }
.v9d-vs { justify-self: center; font-size: 14px; font-weight: 900; letter-spacing: .12em; color: var(--d-gold); text-shadow: 1px 1px 0 var(--d-ink); }
.v9d-pa, .v9d-pb { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v9d-pa { text-align: right; }
.v9d-pb { text-align: left; }
.v9d-pplus { text-align: center; }
.v9d-legs { display: grid; font-size: 13px; font-weight: 700; letter-spacing: -.01em; }
.v9d-legs-row { display: grid; grid-template-columns: 16px minmax(0, 1fr) minmax(0, 1fr); gap: 5px; align-items: stretch; border-bottom: 1px solid #e6dcc8; }
.v9d-legs-row.is-head { border-bottom: 2px solid var(--d-ink); font-size: 11.5px; font-weight: 800; color: var(--d-muted); }
.v9d-legs-row > span:first-child { align-self: center; text-align: center; font-weight: 900; }
.v9d-legs-side {
  display: grid; grid-template-columns: minmax(0, 1fr) 16px minmax(0, 1fr) 21px; align-items: center;
  padding: 6px 3px 6px 2px; border-left: 3px solid transparent;
}
.v9d-legs-side.is-dragon { background: rgba(31, 51, 100, .06); border-left-color: var(--d-navy); }
.v9d-legs-side.is-tiger { background: rgba(184, 50, 42, .06); border-left-color: var(--d-red); }
.v9d-legs-row.is-head .v9d-legs-side { padding: 4px; }
.v9d-legs-title { grid-column: 1 / 4; text-align: center; }
.v9d-legs-num { text-align: right; font-weight: 900; font-variant-numeric: tabular-nums; }
.v9d-legs-row.is-head .v9d-legs-num { font-weight: 800; }
.v9d-legs-row.is-playing .v9d-legs-side, .v9d-legs-row.is-playing > span:first-child { background: var(--d-gold-soft); }
.v9d-legs-row.is-later { color: #aa9f8d; }
.v9d-rank h3 { margin: 4px 0 6px; font-size: 15px; font-weight: 900; }
.v9d-rank ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.v9d-rank li { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 10px; background: #faf6ec; font-size: 13px; font-weight: 700; }
.v9d-rank-team { flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; color: #fff; font-size: 12px; font-weight: 900; }
.v9d-rank li.is-dragon .v9d-rank-team { background: var(--d-navy); }
.v9d-rank li.is-tiger .v9d-rank-team { background: var(--d-red); }
.v9d-rank-num { flex: none; font-variant-numeric: tabular-nums; }
.v9d-score-link { text-align: center; text-decoration: none; color: var(--d-ink); }

/* captain: last-leg partner */
.v9d-extra { display: grid; gap: 4px; font-size: 14px; font-weight: 800; }
.v9d-extra select, .v9d-admin select {
  font: inherit; font-size: 15px; padding: 8px; border: 2px solid var(--d-ink); border-radius: 10px; background: var(--d-white);
}

/* 示範：管理員視角 */
.v9d-admin { display: grid; gap: 12px; background: var(--d-white); border: 3px dashed var(--d-navy); border-radius: 22px; padding: 14px; }
.v9d-admin h2 { margin: 0; font-size: 18px; font-weight: 900; color: var(--d-navy); }
.v9d-admin-block { display: grid; gap: 8px; padding-top: 8px; border-top: 1px dashed #d9cdb6; }
.v9d-admin-block h3 { margin: 0; font-size: 15px; font-weight: 900; }
.v9d-admin-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.v9d-admin-list li { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; }
.v9d-admin-list button { border: 2px solid var(--d-ink); border-radius: 8px; background: var(--d-gold); padding: 2px 10px; font-weight: 900; }
.v9d-admin-teams { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.v9d-admin-team { display: grid; gap: 6px; align-content: start; border: 2px solid var(--d-ink); border-radius: 14px; padding: 8px; min-width: 0; }
.v9d-admin-team.is-dragon { border-color: var(--d-navy); }
.v9d-admin-team.is-tiger { border-color: var(--d-red); }
.v9d-admin-team h4 { margin: 0; font-size: 15px; font-weight: 900; }
.v9d-admin-team label { display: grid; gap: 3px; font-size: 12px; font-weight: 800; }
.v9d-left { text-align: left; }
.v9d-admin-vote { display: grid; gap: 6px; justify-items: start; padding: 8px; border-radius: 12px; background: rgba(216, 169, 60, .16); }
.v9d-admin-tally { display: flex; flex-wrap: wrap; gap: 4px; font-size: 12px; font-weight: 800; }
.v9d-admin-tally b { width: 100%; font-size: 13px; }
.v9d-admin-tally span { background: #f1eadb; border-radius: 8px; padding: 1px 7px; }
.v9d-admin .v9d-btn.is-draw { width: 100%; font-size: 18px; letter-spacing: .04em; }
.v9d-gender-sum { margin: 0; font-size: 14px; font-weight: 900; }
.v9d-gender-sum b { color: var(--d-red-2); }
.v9d-gender-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.v9d-gender-list li { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 10px; }
.v9d-gender-list li.is-missing { background: #fdecea; }
.v9d-gender-list .v9d-name { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; font-size: 15px; font-weight: 800; }
.v9d-page .v9d-gender-btn { width: 44px; height: 34px; border: 2px solid var(--d-ink); border-radius: 9px; background: var(--d-white); font-weight: 900; color: var(--d-ink); }
.v9d-page .v9d-gender-btn.is-F[aria-pressed="true"] { background: #b3264a; border-color: #b3264a; color: #fff; }
.v9d-page .v9d-gender-btn.is-M[aria-pressed="true"] { background: var(--d-navy); color: var(--d-gold-soft); }
.v9d-admin-team h4 small { margin-left: 6px; font-size: 11px; font-weight: 800; color: var(--d-muted); }
.v9d-admin-members { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: 13px; font-weight: 700; }
.v9d-admin-members li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.v9d-tag { font-style: normal; font-size: 10.5px; font-weight: 900; border-radius: 6px; padding: 0 5px; border: 1.5px solid var(--d-ink); }
.v9d-tag.is-f { background: #fde3e7; color: #b3264a; border-color: #b3264a; }
.v9d-tag.is-cap { background: var(--d-gold); }
.v9d-admin-draft { display: grid; gap: 2px; padding: 6px; border-radius: 10px; background: rgba(216, 169, 60, .14); }
.v9d-admin-draft > span { font-size: 11.5px; font-weight: 900; color: var(--d-muted); }
.v9d-admin-order { margin: 0; padding-left: 18px; font-size: 13px; font-weight: 700; }
.v9d-admin-order .is-extra { list-style: none; margin-left: -18px; color: var(--d-muted); font-size: 12px; }
.v9d-admin-row { display: flex; flex-wrap: wrap; gap: 6px; }
.v9d-plus { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.v9d-plus button {
  border: 3px solid var(--d-ink); border-radius: 18px; padding: 18px 8px; font-size: 22px; font-weight: 900; color: #fff;
  box-shadow: 0 4px 0 var(--d-ink); touch-action: manipulation;
}
.v9d-plus button:active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 var(--d-ink); }
.v9d-plus button.is-dragon { background: linear-gradient(160deg, var(--d-navy-2), var(--d-navy)); }
.v9d-plus button.is-tiger { background: linear-gradient(160deg, var(--d-red-2), var(--d-red)); }
.v9d-plus button:disabled { opacity: .45; }

@media (max-width: 360px) {
  .v9d-team-head img { width: 36px; }
  .v9d-team-head h2 { font-size: 16px; }
  .v9d-members li { font-size: 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .v9d-tube, .v9d-tube.is-live .v9d-sticks i, .v9d-seal, .v9d-stick-card, .v9d-miss, .v9d-hint, .v9d-shake-reveal, .v9d-pop,
  .v9d-swap, .v9d-swap-card, .v9d-swap-in, .v9d-swap-stamp, .v9d-swap-up, .v9d-stagepop, .v9d-stagepop-stamp, .v9d-dots i { animation: none; transition: none; }
  .v9d-card { transition: none; }
  .v9d-card.is-shaking { animation: none; opacity: .7; }
}
`;

export function V9DrawStyles() {
  return <style>{V9_DRAW_CSS}</style>;
}
