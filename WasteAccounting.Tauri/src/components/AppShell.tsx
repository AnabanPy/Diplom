import {
  BarChart3,
  BookMarked,
  BookOpen,
  CheckSquare,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Recycle,
  Search,
  Settings2,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "../lib/authContext";
import { getHealth } from "../lib/api";
import { preloadAppData } from "../lib/appPreload";
import {
  tabsForRole,
  type TabKey,
  type UserRole,
} from "../lib/rolePermissions";
import { ClassHistoryPage } from "../pages/ClassHistoryPage";
import { ControlPage } from "../pages/ControlPage";
import { DashboardPage } from "../pages/DashboardPage";
import { FkkoPage, RecyclingTechPage } from "../pages/FkkoPage";
import { HistoryPage } from "../pages/HistoryPage";
import { OperationsPage } from "../pages/OperationsPage";
import { RegisterPage } from "../pages/RegisterPage";
import { ReportsPage } from "../pages/ReportsPage";
import { ThemeToggle } from "./ThemeToggle";

const TAB_ICONS: Record<TabKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  register: PlusCircle,
  history: ClipboardList,
  operations: Settings2,
  reports: BarChart3,
  control: CheckSquare,
  classhistory: BookOpen,
  fkko: BookMarked,
  recycling: Recycle,
};

const FULL_HEIGHT_TABS = new Set<TabKey>([
  "history",
  "register",
  "operations",
  "reports",
  "dashboard",
  "fkko",
  "recycling",
  "classhistory",
]);

function initialVisitedTabs(tabs: { key: TabKey }[]): Set<TabKey> {
  const first = tabs[0]?.key ?? "history";
  return new Set([first]);
}

interface AppShellProps {
  refreshToken: number;
  onRefreshAll: () => void;
}

export function AppShell({ refreshToken, onRefreshAll }: AppShellProps) {
  const { user, signOut, globalSearch, setGlobalSearch, pendingTab, setPendingTab } = useAuth();
  const role = (user?.role ?? "") as UserRole;
  const tabs = useMemo(() => tabsForRole(role), [role]);
  const [activeTab, setActiveTab] = useState<TabKey>(tabs[0]?.key ?? "history");
  const [visitedTabs, setVisitedTabs] = useState<Set<TabKey>>(() => initialVisitedTabs(tabs));
  const [online, setOnline] = useState(true);

  const stackedTabs = useMemo(() => {
    const list = Array.from(visitedTabs);
    if (!list.includes(activeTab)) return list;
    return [...list.filter((tab) => tab !== activeTab), activeTab];
  }, [visitedTabs, activeTab]);

  useEffect(() => {
    preloadAppData();
  }, []);

  useEffect(() => {
    if (tabs.some((t) => t.key === activeTab)) return;
    const fallback = tabs[0]?.key ?? "history";
    setActiveTab(fallback);
    setVisitedTabs((prev) => new Set(prev).add(fallback));
  }, [tabs, activeTab]);

  useEffect(() => {
    if (pendingTab) {
      setActiveTab(pendingTab);
      setVisitedTabs((prev) => new Set(prev).add(pendingTab));
      setPendingTab(null);
    }
  }, [pendingTab, setPendingTab]);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        await getHealth();
        if (active) setOnline(true);
      } catch {
        if (active) setOnline(false);
      }
    };
    void check();
    const id = window.setInterval(() => void check(), 30000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  function selectTab(tab: TabKey) {
    setActiveTab(tab);
    setVisitedTabs((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
  }

  function renderTabContent(tab: TabKey): ReactNode {
    const isActive = activeTab === tab;
    switch (tab) {
      case "dashboard":
        return <DashboardPage refreshToken={refreshToken} onNavigate={selectTab} />;
      case "register":
        return (
          <RegisterPage refreshToken={refreshToken} onDone={onRefreshAll} isActive={isActive} />
        );
      case "history":
        return <HistoryPage refreshToken={refreshToken} search={globalSearch} />;
      case "operations":
        return <OperationsPage refreshToken={refreshToken} />;
      case "reports":
        return <ReportsPage refreshToken={refreshToken} />;
      case "control":
        return <ControlPage refreshToken={refreshToken} onDone={onRefreshAll} />;
      case "classhistory":
        return <ClassHistoryPage refreshToken={refreshToken} isActive={isActive} />;
      case "fkko":
        return <FkkoPage refreshToken={refreshToken} isActive={isActive} />;
      case "recycling":
        return <RecyclingTechPage refreshToken={refreshToken} isActive={isActive} />;
      default:
        return null;
    }
  }

  return (
    <div className="relative h-screen overflow-hidden bg-ref-page text-ref-text">
      <div className="login-orb-a pointer-events-none absolute -left-24 top-20 size-72 rounded-full blur-3xl" />
      <div className="login-orb-b pointer-events-none absolute -right-16 bottom-10 size-96 rounded-full blur-3xl" />

      <div className="relative flex h-full gap-0 p-3">
        <aside className="gradient-sidebar flex w-[72px] shrink-0 flex-col items-center gap-4 rounded-3xl py-8 shadow-[0_8px_32px_rgba(59,90,122,0.4)]">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white/20 text-lg font-bold text-white">
            E
          </div>
          <nav className="flex flex-1 flex-col gap-3">
            {tabs.map((tab) => {
              const Icon = TAB_ICONS[tab.key];
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  title={tab.label}
                  onClick={() => selectTab(tab.key)}
                  className="relative flex size-11 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
                >
                  {isActive && (
                    <span className="absolute -right-1 top-1/2 h-8 w-1 -translate-y-1/2 rounded-full bg-ref-orange" />
                  )}
                  <Icon className="size-5" />
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            title="Выход"
            onClick={() => void signOut()}
            className="flex size-11 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            <LogOut className="size-5" />
          </button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl bg-ref-workspace shadow-ref">
          <header className="shrink-0 border-b border-ref-card-border px-6 py-4">
            <div
              className={`grid items-center gap-4 ${
                activeTab === "history"
                  ? "lg:grid-cols-[minmax(0,1fr)_minmax(260px,360px)_auto]"
                  : "lg:grid-cols-[minmax(0,1fr)_auto]"
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-ref-muted">EcoDesk</p>
                <h1 className="truncate text-2xl font-bold text-ref-heading">{user?.fullName}</h1>
              </div>
              {activeTab === "history" && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ref-muted" />
                  <input
                    className="input-ref-with-icon"
                    placeholder="Поиск по партиям..."
                    value={globalSearch}
                    onChange={(e) => {
                      setGlobalSearch(e.target.value);
                      if (e.target.value.trim()) selectTab("history");
                    }}
                  />
                </div>
              )}
              <div className="flex justify-end">
                <ThemeToggle compact />
              </div>
            </div>
          </header>

          <nav className="flex shrink-0 gap-1 overflow-x-auto bg-ref-nav px-4 py-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => selectTab(tab.key)}
                className={`shrink-0 rounded-lg px-4 py-2 text-xs font-bold tracking-wide transition ${
                  activeTab === tab.key
                    ? "nav-tab-active text-white"
                    : "border border-transparent text-white/55 hover:bg-white/10 hover:text-white/90"
                }`}
              >
                {tab.label.toUpperCase()}
              </button>
            ))}
          </nav>

          <div className="relative isolate min-h-0 flex-1">
            {stackedTabs.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <div
                  key={tab}
                  className={
                    isActive
                      ? `absolute inset-0 z-10 p-5 ${
                          FULL_HEIGHT_TABS.has(tab)
                            ? "flex flex-col overflow-hidden"
                            : "overflow-y-auto"
                        }`
                      : "absolute inset-0 z-0 hidden overflow-hidden"
                  }
                  aria-hidden={!isActive}
                >
                  {renderTabContent(tab)}
                </div>
              );
            })}
          </div>

          <footer className="flex shrink-0 items-center border-t border-ref-card-border px-6 py-3 text-sm text-ref-muted">
            <span className="flex items-center gap-2">
              <span className={`size-2 rounded-full ${online ? "bg-emerald-500" : "bg-rose-500"}`} />
              {online ? "Система онлайн" : "Нет связи с сервером"}
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}
