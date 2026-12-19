import { useCallback, useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Atom,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { tutorApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type ConversationSummary,
  type PreferredLanguage,
} from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { AppearanceMenu } from "./AppearanceMenu";
import { GyaanaGuruLogo } from "./GyaanaIcons";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/roadmap", label: "Exam Roadmap", icon: Compass },
  { to: "/tutor", label: "AI Tutor", icon: MessageSquareText },
  { to: "/lab", label: "Visual Lab", icon: Atom },
  { to: "/quizzes", label: "Practice & Quizzes", icon: ClipboardCheck },
];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/roadmap")) return "Final Exam Roadmap";
  if (pathname.startsWith("/tutor")) return "AI Tutor";
  if (pathname.startsWith("/lab")) return "Visual Concept Lab";
  if (pathname.startsWith("/quizzes")) return "Practice & Quizzes";
  if (pathname.startsWith("/settings")) return "Settings";
  return "Home";
}

function isHomeActive(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/results")
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { student, health, logout, setPreferredLanguage } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updatingLang, setUpdatingLang] = useState(false);
  const [tutorHistoryOpen, setTutorHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);

  const activeConvId = new URLSearchParams(location.search).get("conversationId");

  const loadConversations = useCallback(async () => {
    if (!student) {
      setConversations([]);
      return;
    }
    try {
      const list = await tutorApi.listConversations({ limit: 20 });
      setConversations(list);
    } catch {
      // Non-blocking
    }
  }, [student]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const onUpdated = () => {
      void loadConversations();
    };
    window.addEventListener("gyaana:conversations-updated", onUpdated);
    return () => {
      window.removeEventListener("gyaana:conversations-updated", onUpdated);
    };
  }, [loadConversations]);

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

  const handleNewChat = () => {
    setMobileOpen(false);
    navigate(`/tutor?new=${Date.now()}`);
  };

  const handleSelectChat = (convId: string) => {
    setMobileOpen(false);
    navigate(`/tutor?conversationId=${convId}`);
  };

  const handleDeleteChat = async (convId: string) => {
    if (deletingConvId) return;
    setDeletingConvId(convId);
    try {
      await tutorApi.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      showToast("Conversation deleted.", "success");
      window.dispatchEvent(
        new CustomEvent("gyaana:conversation-deleted", { detail: { id: convId } }),
      );
      window.dispatchEvent(new Event("gyaana:conversations-updated"));
      if (location.pathname.startsWith("/tutor") && activeConvId === convId) {
        navigate("/tutor", { replace: true });
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete conversation.",
        "error",
      );
    } finally {
      setDeletingConvId(null);
    }
  };

  const renderSidebarContent = (isMobile = false) => {
    const showLabels = !collapsed || isMobile;
    return (
      <div className="flex h-full flex-col bg-surface/90 backdrop-blur-md border-r border-outline-variant/80">
        {/* Brand header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between px-4 border-b border-outline-variant/70">
          <NavLink
            to="/welcome"
            className="flex items-center min-w-0"
            title="View Gyaana overview"
          >
            <GyaanaGuruLogo className="w-9 h-9" showWordmark={showLabels} compact />
          </NavLink>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-2 rounded-full text-on-surface-variant hover:bg-surface-container transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="p-2 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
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

        {/* 4-item primary navigation with collapsible Chat History nested under AI Tutor */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-5 space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const isTutor = to === "/tutor";
            const isActive =
              to === "/" ? isHomeActive(location.pathname) : location.pathname.startsWith(to);

            if (!isTutor) {
              return (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center ${
                    showLabels ? "px-3.5" : "justify-center px-2.5"
                  } gap-3 rounded-full py-2.5 text-sm font-semibold border transition-all duration-150 ${
                    isActive
                      ? "bg-primary-subtle text-primary border-primary/20 shadow-sm"
                      : "border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                  title={!showLabels ? label : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {showLabels && <span className="truncate">{label}</span>}
                </NavLink>
              );
            }

            return (
              <div key={to} className="space-y-1">
                <div
                  className={`flex items-center justify-between rounded-full border transition-all duration-150 ${
                    isActive
                      ? "bg-primary-subtle text-primary border-primary/20 shadow-sm"
                      : "border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  <NavLink
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex flex-1 min-w-0 items-center ${
                      showLabels ? "pl-3.5 pr-1" : "justify-center px-2.5"
                    } gap-3 py-2.5 text-sm font-semibold`}
                    title={!showLabels ? label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {showLabels && <span className="truncate">{label}</span>}
                  </NavLink>

                  {showLabels && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setTutorHistoryOpen((open) => !open);
                      }}
                      className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-surface/80 transition-colors cursor-pointer"
                      aria-expanded={tutorHistoryOpen}
                      aria-label={tutorHistoryOpen ? "Collapse chat history" : "Expand chat history"}
                      title={tutorHistoryOpen ? "Hide chat history" : "Show chat history"}
                    >
                      {tutorHistoryOpen ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {/* Nested collapsible Chat History dropdown */}
                {showLabels && tutorHistoryOpen && (
                  <div className="ml-4 pl-2.5 border-l border-outline-variant/75 space-y-1 py-1 max-h-60 overflow-y-auto">
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="w-full inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary-subtle transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                      New chat
                    </button>

                    {conversations.length === 0 ? (
                      <p className="px-2.5 py-1.5 text-[11px] text-on-surface-variant/80">
                        No saved chats yet.
                      </p>
                    ) : (
                      conversations.map((conv) => {
                        const isSelected =
                          location.pathname.startsWith("/tutor") && activeConvId === conv.id;
                        return (
                          <div
                            key={conv.id}
                            className={`group flex items-center gap-1 rounded-xl pr-1 transition-colors ${
                              isSelected
                                ? "bg-primary-subtle/90 text-primary font-semibold"
                                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectChat(conv.id)}
                              className="flex-1 min-w-0 text-left px-2.5 py-1.5 cursor-pointer"
                              title={conv.title}
                            >
                              <div className="text-xs truncate leading-snug">{conv.title}</div>
                              <div className="text-[10px] opacity-75 capitalize">
                                {conv.mode} · {conv.language}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteChat(conv.id);
                              }}
                              disabled={deletingConvId === conv.id}
                              aria-label={`Delete conversation ${conv.title}`}
                              title="Delete conversation"
                              className="shrink-0 p-1.5 rounded-lg opacity-65 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 text-on-surface-variant hover:text-error hover:bg-error-container/50 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer profile, overview & logout */}
        <div className="shrink-0 border-t border-outline-variant/70 p-3 space-y-1">
          {showLabels && student && (
            <div className="px-3 py-2 mb-1.5 rounded-2xl bg-surface-container-low/90 border border-outline-variant/80">
              <div className="text-xs font-bold text-on-surface truncate">
                {student.display_name}
              </div>
              <div className="text-[11px] text-on-surface-variant capitalize mt-0.5">
                {student.grade_name} · {student.stream}
              </div>
            </div>
          )}
          <NavLink
            to="/welcome"
            onClick={() => setMobileOpen(false)}
            className={`flex w-full items-center ${
              showLabels ? "px-3.5" : "justify-center px-2.5"
            } gap-3 rounded-full py-2 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors`}
            title={!showLabels ? "Overview / Home" : undefined}
          >
            <Home className="w-4 h-4 shrink-0" />
            {showLabels && <span>Overview / Home</span>}
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className={`flex w-full items-center ${
              showLabels ? "px-3.5" : "justify-center px-2.5"
            } gap-3 rounded-full py-2 text-xs font-semibold transition-colors ${
              location.pathname.startsWith("/settings")
                ? "bg-primary-subtle text-primary border border-primary/20"
                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`}
            title={!showLabels ? "Settings" : undefined}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {showLabels && <span>Settings</span>}
          </NavLink>
          <button
            type="button"
            onClick={logout}
            className={`flex w-full items-center ${
              showLabels ? "px-3.5" : "justify-center px-2.5"
            } gap-3 rounded-full py-2 text-xs font-semibold text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer`}
            title={!showLabels ? "Sign out" : undefined}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {showLabels && <span>Sign out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background text-on-background gyaana-hero-glow">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen ${
          collapsed ? "w-[76px]" : "w-60"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-background/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-60 h-full shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main content shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-[68px] bg-surface/85 backdrop-blur-md border-b border-outline-variant/80 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full text-on-surface-variant hover:bg-surface-container transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-extrabold tracking-tight text-on-surface truncate">
              {getPageTitle(location.pathname)}
            </h1>
            {student && (
              <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border border-outline-variant/80 bg-surface-container-low/80 text-on-surface-variant capitalize">
                {student.grade_name} · {student.stream}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {health && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  health.ai_provider === "gemini"
                    ? "bg-success-container/70 text-on-success-container border-success/25"
                    : "bg-warning-container/70 text-on-warning-container border-warning/25"
                }`}
                title={`Backend v${health.version} · Auth: ${health.auth_mode}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.ai_provider === "gemini"
                      ? "bg-success animate-pulse"
                      : "bg-warning"
                  }`}
                />
                {health.ai_provider === "gemini" ? "Gemini AI" : "Mock AI Mode"}
              </span>
            )}

            {/* Quick language switcher */}
            {student && (
              <div className="flex items-center gap-1.5 rounded-full border border-outline-variant/90 bg-surface-container-low/90 px-3 py-1.5 shadow-sm">
                <Globe className="w-3.5 h-3.5 text-accent shrink-0" />
                <select
                  aria-label="Preferred language"
                  disabled={updatingLang}
                  value={student.preferred_language}
                  onChange={(e) =>
                    void handleLanguageChange(e.target.value as PreferredLanguage)
                  }
                  className="border-0 bg-transparent py-0 pl-0 pr-5 text-xs font-semibold text-on-surface focus:ring-0 cursor-pointer"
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
              onClick={() => navigate("/settings")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container text-xs font-extrabold border border-primary/20 shadow-sm hover:ring-2 hover:ring-secondary/40 transition cursor-pointer"
              title="Open Settings"
            >
              {initials}
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
