import { useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  MessageSquareText,
  ClipboardCheck,
  BarChart3,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Settings,
  LogOut,
  GraduationCap,
  Globe,
} from "lucide-react";
import { LANGUAGE_OPTIONS, type PreferredLanguage } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { AppearanceMenu } from "./AppearanceMenu";
import { ProfileModal } from "./ProfileModal";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/tutor", label: "AI Tutor", icon: MessageSquareText },
  { to: "/quizzes", label: "Practice & Quizzes", icon: ClipboardCheck },
  { to: "/results", label: "Quiz Results", icon: BarChart3 },
];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/tutor")) return "AI Tutor";
  if (pathname.startsWith("/quizzes")) return "Practice & Quizzes";
  if (pathname.startsWith("/results")) return "Quiz Results";
  return "Dashboard";
}

export function AppShell({ children }: { children: ReactNode }) {
  const { student, health, logout, setPreferredLanguage } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [updatingLang, setUpdatingLang] = useState(false);

  const initials = (student?.display_name ?? "G")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLanguageChange = async (lang: PreferredLanguage) => {
    if (!student || student.preferred_language === lang) return;
    setUpdatingLang(true);
    try {
      await setPreferredLanguage(lang);
    } finally {
      setUpdatingLang(false);
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-surface border-r border-outline-variant">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-outline-variant">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-DEFAULT bg-primary text-on-primary font-bold text-base">
            <GraduationCap className="w-5 h-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-on-surface leading-tight">
                Gyaana
              </div>
              <div className="text-[11px] font-medium text-on-surface-variant truncate">
                NEB AI Companion
              </div>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-DEFAULT px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-primary-subtle text-primary"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              }`
            }
            title={collapsed && !isMobile ? label : undefined}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer profile & logout */}
      <div className="border-t border-outline-variant p-3 space-y-1">
        {(!collapsed || isMobile) && student && (
          <div className="px-3 py-2 mb-1 rounded-DEFAULT bg-surface-container-low border border-outline-variant/70">
            <div className="text-xs font-semibold text-on-surface truncate">
              {student.display_name}
            </div>
            <div className="text-[11px] text-on-surface-variant capitalize">
              {student.grade_name} · {student.stream}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setProfileOpen(true);
          }}
          className="flex w-full items-center gap-3 rounded-DEFAULT px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
        >
          <Settings className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Profile &amp; goals</span>}
        </button>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-DEFAULT px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-on-background">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-background/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 h-full">{renderSidebarContent(true)}</aside>
        </div>
      )}

      {/* Main content shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-surface border-b border-outline-variant px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-on-surface truncate">
              {getPageTitle(location.pathname)}
            </h1>
            {student && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-container text-on-surface-variant capitalize">
                {student.grade_name} · {student.stream}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {health && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                  health.ai_provider === "gemini"
                    ? "bg-success-container text-on-success-container"
                    : "bg-warning-container text-on-warning-container"
                }`}
                title={`Backend v${health.version} · Auth: ${health.auth_mode}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.ai_provider === "gemini" ? "bg-success" : "bg-warning"
                  }`}
                />
                {health.ai_provider === "gemini" ? "Gemini AI" : "Mock AI Mode"}
              </span>
            )}

            {/* Quick language switcher */}
            {student && (
              <div className="flex items-center gap-1.5 rounded-DEFAULT border border-outline-variant bg-surface-container-low px-2 py-1">
                <Globe className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                <select
                  aria-label="Preferred language"
                  disabled={updatingLang}
                  value={student.preferred_language}
                  onChange={(e) =>
                    void handleLanguageChange(e.target.value as PreferredLanguage)
                  }
                  className="border-0 bg-transparent py-0 pl-0 pr-5 text-xs font-medium text-on-surface focus:ring-0 cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.shortLabel} — {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <AppearanceMenu />

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container text-xs font-semibold hover:ring-2 hover:ring-secondary/40 transition"
              title="Student profile"
            >
              {initials}
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} />}
    </div>
  );
}
