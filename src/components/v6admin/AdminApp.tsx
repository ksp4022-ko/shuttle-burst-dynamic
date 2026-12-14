import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { AdminStyles } from "./AdminStyles";
import { EventTab } from "./EventTab";
import { ManageTab } from "./ManageTab";
import { CollectTab } from "./CollectTab";
import { SeasonTab } from "./SeasonTab";
import { SystemTab } from "./SystemTab";
import type { WriteLock } from "@/lib/v6admin-write";
import {
  cachedDashboard,
  clearAdminCache,
  loadOverview,
  readLastEvent,
  rememberDashboard,
  writeLastEvent,
} from "@/lib/v6admin-cache";
import {
  adminApi,
  AdminApiError,
  pickDefaultEvent,
  type AdminSite,
  type DashboardData,
} from "@/lib/v6admin-api";

// /v10CtlPanel: V6 admin panel running in parallel with the Worker's /admin.
// See docs/V6_ADMIN_BASELINE.md. The password lives only in React state.

type TabKey = "event" | "collect" | "manage" | "season" | "system";

const SITE_KEY = "v10CtlPanel:site";

// Keep the current meetup if it's still listed, else the default pick.
function keepOrDefault(events: DashboardData["events"], auto = pickDefaultEvent(events)?.id || "") {
  return (cur: string) => (cur && events.some((e) => e.id === cur) ? cur : auto);
}

function readSitePref(): string {
  try {
    return window.localStorage.getItem(SITE_KEY) || "";
  } catch {
    return "";
  }
}
function writeSitePref(siteId: string) {
  try {
    window.localStorage.setItem(SITE_KEY, siteId);
  } catch {
    /* storage unavailable: preference just isn't remembered */
  }
}

export function AdminApp() {
  const [password, setPassword] = useState("");
  const [sites, setSites] = useState<AdminSite[]>([]);

  const logout = useCallback(() => {
    clearAdminCache();
    setPassword("");
    setSites([]);
  }, []);

  // Lock the page horizontally while the panel is open (no sideways scroll,
  // swipe or bounce on iPhone). Scoped to this route via a class on <html>.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("ctl-lock-x");
    // iOS keeps a zoomed-in page across reloads and auto-zooms on input
    // focus; with sideways panning locked that leaves the page stuck cropped.
    // maximum-scale=1 snaps the zoom back to 100% (restored on leave, so other
    // routes keep the shared viewport tag as is).
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const original = meta?.getAttribute("content") ?? null;
    if (meta && original !== null && !/maximum-scale/.test(original)) {
      meta.setAttribute("content", `${original}, maximum-scale=1`);
    }
    return () => {
      root.classList.remove("ctl-lock-x");
      if (meta && original !== null) meta.setAttribute("content", original);
    };
  }, []);

  return (
    <div className="ctl">
      <AdminStyles />
      {password ? (
        <Panel
          password={password}
          sites={sites}
          onLogout={logout}
          onPasswordChanged={setPassword}
          onSitesChanged={setSites}
        />
      ) : (
        <Login
          onSuccess={(pw, list) => {
            setSites(list);
            setPassword(pw);
          }}
        />
      )}
    </div>
  );
}

function Login({ onSuccess }: { onSuccess: (pw: string, sites: AdminSite[]) => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const pw = value.trim();
    if (!pw || busy) return;
    setBusy(true);
    setError("");
    try {
      // GET /admin/sites verifies the password without writing an audit row.
      const data = await adminApi.sites(pw);
      setValue("");
      onSuccess(pw, data.sites || []);
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "登入失敗。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ctl-login">
      <form className="ctl-login-card" onSubmit={submit}>
        <div>
          <h1>V10 控制台</h1>
          <span className="ctl-readonly-tag">羽球報名管理後台</span>
        </div>
        <input
          className="ctl-input"
          type="password"
          autoComplete="current-password"
          placeholder="管理密碼"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="管理密碼"
        />
        {error ? <div className="ctl-error">{error}</div> : null}
        <button className="ctl-btn" type="submit" disabled={busy || !value.trim()}>
          {busy ? "驗證中…" : "登入"}
        </button>
      </form>
    </div>
  );
}

function Panel({
  password,
  sites,
  onLogout,
  onPasswordChanged,
  onSitesChanged,
}: {
  password: string;
  sites: AdminSite[];
  onLogout: () => void;
  // ④ 系統設定 (P6): new admin password / renamed or disabled site.
  onPasswordChanged: (pw: string) => void;
  onSitesChanged: (sites: AdminSite[]) => void;
}) {
  // The dashboard is read with the latest password without reloading the
  // whole panel when the password changes (P6 改管理密碼).
  const passwordRef = useRef(password);
  passwordRef.current = password;
  const [siteId, setSiteId] = useState(() => {
    const pref = readSitePref();
    return sites.some((s) => s.id === pref) ? pref : sites[0]?.id || "";
  });
  const [tab, setTab] = useState<TabKey>("event");
  // Tabs mount on first visit and then stay mounted (hidden) — see below.
  const [visited, setVisited] = useState<Record<TabKey, boolean>>({
    event: true,
    collect: false,
    manage: false,
    season: false,
    system: false,
  });
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [eventId, setEventId] = useState("");
  // Only the newest dashboard request may update state (full load or silent refresh).
  const dashSeq = useRef(0);

  // One write at a time for the whole panel. Lives here (not in a tab) so
  // switching dock tabs cannot drop the lock while a request is in flight.
  const lockRef = useRef(false);
  const [writing, setWriting] = useState(false);
  const writeLock = useMemo<WriteLock>(
    () => ({
      acquire: () => {
        if (lockRef.current) return false;
        lockRef.current = true;
        setWriting(true);
        return true;
      },
      release: () => {
        lockRef.current = false;
        setWriting(false);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!siteId) return;
    const counter = dashSeq;
    const seq = ++dashSeq.current;
    // T-35 B: a site seen before shows at once; the fresh copy replaces it.
    const cached = cachedDashboard(siteId);
    setDashboard(cached);
    if (cached) {
      setEventId(keepOrDefault(cached.events));
    } else {
      // T-35 C: start the overview of the meetup shown last time alongside
      // the dashboard (usually the one the dashboard picks again).
      const last = readLastEvent(siteId);
      if (last) loadOverview(passwordRef.current, last).catch(() => {});
    }
    setError("");
    adminApi
      .dashboard(passwordRef.current, siteId)
      .then((data) => {
        if (seq !== dashSeq.current) return;
        rememberDashboard(siteId, data);
        setDashboard(data);
        const auto = pickDefaultEvent(data.events)?.id || "";
        setEventId(keepOrDefault(data.events, auto));
        // T-35 C: next login starts this meetup's overview early -- the one
        // the dashboard picks by default, not merely the last one browsed.
        if (auto) writeLastEvent(siteId, auto);
      })
      .catch((err) => {
        if (seq !== dashSeq.current) return;
        const message = err instanceof AdminApiError ? err.message : "讀取失敗。";
        // With a cached copy on screen it stays, under the error.
        setError(cached ? `更新失敗，顯示的是先前的資料：${message}` : message);
      });
    return () => {
      counter.current++; // invalidate this request
    };
  }, [siteId, reloadKey]);

  // Silent re-read after a write (event status / counts in the picker).
  // Returns a promise so the write lock can wait for it; rejects on failure.
  const refreshDashboard = useCallback(async () => {
    const seq = ++dashSeq.current;
    const data = await adminApi.dashboard(passwordRef.current, siteId);
    if (seq !== dashSeq.current) return;
    rememberDashboard(siteId, data);
    setDashboard(data);
    // The current event may have been deleted: fall back to the default one.
    setEventId((cur) => keepOrDefault(data.events)(cur));
  }, [siteId]);

  // Switch the in-memory password right away so the re-read that follows the
  // change already uses it; the parent state updates on the next render.
  const changePassword = useCallback(
    (pw: string) => {
      passwordRef.current = pw;
      onPasswordChanged(pw);
    },
    [onPasswordChanged],
  );

  // Bumped after every write so tabs that cache derived data (賽季管理)
  // re-read instead of showing pre-write numbers.
  const [dataVersion, setDataVersion] = useState(0);
  const markDataChanged = useCallback(() => setDataVersion((v) => v + 1), []);

  function chooseSite(id: string) {
    if (id === siteId || writing) return;
    setEventId("");
    setSiteId(id);
    writeSitePref(id);
  }

  function chooseTab(next: TabKey) {
    setVisited((v) => (v[next] ? v : { ...v, [next]: true }));
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  let body: ReactNode;
  // T-08: the header's height, so a bar can stick right under it.
  const headerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const set = () =>
      document.documentElement.style.setProperty("--ctl-head-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!siteId) body = <div className="ctl-card ctl-empty">這個管理員沒有可管理的場地。</div>;
  else if (error)
    body = (
      <div className="ctl-error">
        {error}{" "}
        <button className="ctl-btn-ghost" type="button" onClick={() => setReloadKey((k) => k + 1)}>
          重試
        </button>
      </div>
    );
  // T-35 D: a skeleton of ① instead of a bare 讀取中….
  else if (!dashboard) body = <PanelSkeleton />;
  else
    // Tabs stay mounted (hidden) so an in-flight write finishes and refreshes
    // in the same component it started in.
    body = (
      <>
        <div className="ctl-tab" hidden={tab !== "event"}>
          <EventTab
            key={siteId}
            password={password}
            dashboard={dashboard}
            eventId={eventId}
            onEventChange={setEventId}
            onDashboardRefresh={refreshDashboard}
            onDataChanged={markDataChanged}
            dataVersion={dataVersion}
            writeLock={writeLock}
            writing={writing}
          />
        </div>
        {visited.collect ? (
          <div className="ctl-tab" hidden={tab !== "collect"}>
            <CollectTab
              key={siteId}
              password={password}
              siteId={siteId}
              dataVersion={dataVersion}
              writeLock={writeLock}
              writing={writing}
              onDataChanged={markDataChanged}
            />
          </div>
        ) : null}
        {visited.manage ? (
          <div className="ctl-tab" hidden={tab !== "manage"}>
            <ManageTab
              key={siteId}
              password={password}
              siteId={siteId}
              dashboard={dashboard}
              writeLock={writeLock}
              writing={writing}
              onDashboardRefresh={refreshDashboard}
              onDataChanged={markDataChanged}
              onSelectEvent={setEventId}
              onOpenEvent={(id) => {
                setEventId(id);
                chooseTab("event");
              }}
            />
          </div>
        ) : null}
        {visited.season ? (
          <div className="ctl-tab" hidden={tab !== "season"}>
            <SeasonTab
              key={siteId}
              password={password}
              siteId={siteId}
              dashboard={dashboard}
              dataVersion={dataVersion}
              writeLock={writeLock}
              writing={writing}
              onDataChanged={markDataChanged}
              onDashboardRefresh={refreshDashboard}
            />
          </div>
        ) : null}
        {visited.system ? (
          <div className="ctl-tab" hidden={tab !== "system"}>
            <SystemTab
              key={siteId}
              password={password}
              siteId={siteId}
              dashboard={dashboard}
              dataVersion={dataVersion}
              writeLock={writeLock}
              writing={writing}
              onDashboardRefresh={refreshDashboard}
              onDataChanged={markDataChanged}
              onPasswordChanged={changePassword}
              onSitesChanged={onSitesChanged}
            />
          </div>
        ) : null}
      </>
    );

  return (
    <>
      <header className="ctl-header" ref={headerRef}>
        <div className="ctl-header-row">
          <div className="ctl-title">V10 控制台</div>
          {sites.length > 1 ? (
            <div className="ctl-sites" role="tablist" aria-label="場地">
              {sites.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={s.id === siteId}
                  className={`ctl-site${s.id === siteId ? " is-on" : ""}`}
                  disabled={writing}
                  onClick={() => chooseSite(s.id)}
                >
                  {s.name || s.id}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ marginLeft: "auto" }} />
          )}
          <button className="ctl-logout" type="button" onClick={onLogout} disabled={writing}>
            登出
          </button>
        </div>
      </header>
      <main className="ctl-main">{body}</main>
      <Dock tab={tab} onChange={chooseTab} />
    </>
  );
}

const DOCK: { key: TabKey; label: string; icon: ReactNode }[] = [
  {
    key: "event",
    label: "當次聚會",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" />
        <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.6c1.5.6 2.4 2 2.7 4.4" />
      </svg>
    ),
  },
  {
    key: "collect",
    label: "收款",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="2.5" y="6" width="19" height="13" rx="2.5" />
        <path d="M2.5 10.5h19M6.5 15h3" />
      </svg>
    ),
  },
  {
    key: "manage",
    label: "聚會管理",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    key: "season",
    label: "賽季管理",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 20V10M12 20V4M19 20v-7" />
        <path d="M3 20h18" />
      </svg>
    ),
  },
  {
    key: "system",
    label: "系統設定",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
      </svg>
    ),
  },
];

function Dock({ tab, onChange }: { tab: TabKey; onChange: (t: TabKey) => void }) {
  const dockRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const dock = dockRef.current;
    const viewport = window.visualViewport;
    const isIOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const panel = dock?.closest<HTMLElement>(".ctl");
    if (!dock || !panel || !viewport || !isIOS) return;

    // iOS can leave fixed footers at the keyboard's old edge. Anchor in the
    // panel's coordinates instead, including its offset while a sheet locks body.
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = Math.max(
        0,
        viewport.offsetTop +
          viewport.height -
          panel.getBoundingClientRect().top -
          dock.offsetHeight,
      );
      dock.style.setProperty("--ctl-dock-top", String(top) + "px");
      dock.setAttribute("data-viewport-anchored", "true");
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    document.addEventListener("focusout", schedule);
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(dock, { box: "border-box" });
    const bodyObserver = new MutationObserver(schedule);
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      document.removeEventListener("focusout", schedule);
      resizeObserver.disconnect();
      bodyObserver.disconnect();
      dock.style.removeProperty("--ctl-dock-top");
      dock.removeAttribute("data-viewport-anchored");
    };
  }, []);

  return (
    <nav ref={dockRef} className="ctl-dock" aria-label="主功能">
      <div className="ctl-dock-inner">
        {DOCK.map((d) => (
          <button
            key={d.key}
            type="button"
            className={tab === d.key ? "is-on" : ""}
            aria-current={tab === d.key ? "page" : undefined}
            onClick={() => {
              onChange(d.key);
            }}
          >
            {d.icon}
            {d.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

// T-35 D: grey stand-ins shaped like ① 當次聚會 while the dashboard loads.
function PanelSkeleton() {
  return (
    <div className="ctl-tab" aria-busy="true" aria-label="讀取中">
      <div className="ctl-card ctl-skel-card">
        <span className="ctl-skel" style={{ width: "28%", height: 12 }} />
        <span className="ctl-skel" style={{ width: "100%", height: 42, borderRadius: 12 }} />
      </div>
      <div className="ctl-card ctl-skel-card">
        <span className="ctl-skel" style={{ width: "70%", height: 20 }} />
        <span className="ctl-skel" style={{ width: "55%", height: 12 }} />
        <div className="ctl-metrics">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="ctl-skel" style={{ height: 52, borderRadius: 12 }} />
          ))}
        </div>
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="ctl-card ctl-skel-card">
          <span className="ctl-skel" style={{ width: "40%", height: 16 }} />
        </div>
      ))}
    </div>
  );
}
