import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Check,
  Database,
  ExternalLink,
  FileText,
  Lightbulb,
  Loader2,
  LogOut,
  MessageSquareText,
  Mic,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { curriculumApi, tutorApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type AcademicStream,
  type ConversationSummary,
  type CurriculumDocument,
  type LearningLevel,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { InlineMathText } from "../components/FormattedContent";
import {
  useAppearance,
  type FontSizeScale,
  type FontStylePreset,
  type ThemeMode,
} from "../context/AppearanceContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTutorPreferences } from "../hooks/useTutorPreferences";

type SettingsSection = "profile" | "tutor" | "appearance" | "data" | "account";

const SECTIONS: {
  id: SettingsSection;
  label: string;
  icon: typeof User;
}[] = [
  { id: "profile", label: "Profile & Study", icon: User },
  { id: "tutor", label: "Tutor Defaults", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "data", label: "Chats & Library", icon: Database },
  { id: "account", label: "Account & System", icon: ShieldCheck },
];

const FONT_SIZES: { value: FontSizeScale; label: string; sample: string }[] = [
  { value: "sm", label: "Small", sample: "Aa" },
  { value: "md", label: "Default", sample: "Aa" },
  { value: "lg", label: "Large", sample: "Aa" },
  { value: "xl", label: "Extra Large", sample: "Aa" },
];

const FONT_STYLES: { value: FontStylePreset; label: string; subtitle: string }[] = [
  { value: "sans", label: "Clean Sans", subtitle: "Plus Jakarta Sans" },
  { value: "serif", label: "Editorial Serif", subtitle: "Source Serif 4" },
  { value: "mono", label: "Math Mono", subtitle: "Spline Sans Mono" },
  { value: "accessible", label: "Accessible", subtitle: "High-legibility spacing" },
];

export function SettingsPage() {
  const { student, user, grades, health, updateStudentProfile, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const {
    theme,
    fontSize,
    fontStyle,
    setTheme,
    setFontSize,
    setFontStyle,
    resetAppearance,
  } = useAppearance();
  const { prefs: tutorPrefs, updatePrefs: updateTutorPrefs, resetPrefs: resetTutorPrefs } =
    useTutorPreferences();

  const [activeSection, setActiveSection] = useState<SettingsSection>("profile");

  // Profile form state
  const [displayName, setDisplayName] = useState(student?.display_name ?? "");
  const [gradeId, setGradeId] = useState(student?.grade_id ?? grades[0]?.id ?? "");
  const [stream, setStream] = useState<AcademicStream>(student?.stream ?? "science");
  const [language, setLanguage] = useState<PreferredLanguage>(
    student?.preferred_language ?? "en",
  );
  const [level, setLevel] = useState<LearningLevel>(
    student?.learning_level ?? "intermediate",
  );
  const [goalsText, setGoalsText] = useState((student?.academic_goals ?? []).join("\n"));
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    (student?.subjects ?? []).map((s) => s.id),
  );
  const [availableSubjects, setAvailableSubjects] = useState<Subject[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Data management state
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [documents, setDocuments] = useState<CurriculumDocument[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  // Sync profile fields if student object refreshes (e.g. top-bar language switch)
  useEffect(() => {
    if (!student) return;
    setDisplayName(student.display_name);
    setGradeId(student.grade_id);
    setStream(student.stream);
    setLanguage(student.preferred_language);
    setLevel(student.learning_level);
    setGoalsText((student.academic_goals ?? []).join("\n"));
    setSelectedSubjectIds((student.subjects ?? []).map((s) => s.id));
  }, [student]);

  const activeGrade = grades.find((g) => g.id === gradeId);
  const availableStreams = activeGrade?.available_streams ?? ["science"];

  useEffect(() => {
    if (activeGrade && !activeGrade.available_streams.includes(stream)) {
      setStream(activeGrade.available_streams[0]);
    }
  }, [activeGrade, stream]);

  useEffect(() => {
    if (!gradeId) return;
    let active = true;
    curriculumApi
      .subjects({ grade_id: gradeId, stream })
      .then((list) => {
        if (!active) return;
        setAvailableSubjects(list);
        setSelectedSubjectIds((prev) =>
          prev.filter((id) => list.some((s) => s.id === id)),
        );
      })
      .catch(() => {
        if (active) setAvailableSubjects([]);
      });
    return () => {
      active = false;
    };
  }, [gradeId, stream]);

  const loadDataInventory = useCallback(async () => {
    if (!student) return;
    setLoadingData(true);
    try {
      const [convList, docList] = await Promise.all([
        tutorApi.listConversations({ limit: 50 }),
        curriculumApi.documents({ grade_id: student.grade_id }),
      ]);
      setConversations(convList);
      setDocuments(docList);
    } catch {
      // Non-blocking
    } finally {
      setLoadingData(false);
    }
  }, [student]);

  useEffect(() => {
    if (activeSection === "data") {
      void loadDataInventory();
    }
  }, [activeSection, loadDataInventory]);

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setProfileError("Display name cannot be empty.");
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      const goals = goalsText
        .split("\n")
        .map((g) => g.trim())
        .filter(Boolean)
        .slice(0, 10);
      await updateStudentProfile({
        display_name: displayName.trim(),
        grade_id: gradeId,
        stream,
        subject_ids: selectedSubjectIds,
        preferred_language: language,
        learning_level: level,
        academic_goals: goals,
      });
      showToast("Profile & study settings saved.", "success");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    setDeletingConvId(convId);
    try {
      await tutorApi.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      window.dispatchEvent(
        new CustomEvent("gyaana:conversation-deleted", { detail: { id: convId } }),
      );
      window.dispatchEvent(new Event("gyaana:conversations-updated"));
      showToast("Conversation deleted.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete conversation.",
        "error",
      );
    } finally {
      setDeletingConvId(null);
    }
  };

  const handleClearAllConversations = async () => {
    setClearingAll(true);
    try {
      const res = await tutorApi.deleteAllConversations();
      setConversations([]);
      setConfirmClearAll(false);
      window.dispatchEvent(
        new CustomEvent("gyaana:conversation-deleted", { detail: { id: null } }),
      );
      window.dispatchEvent(new Event("gyaana:conversations-updated"));
      showToast(
        res.deleted_count > 0
          ? `Deleted ${res.deleted_count} conversation(s).`
          : "Chat history is already empty.",
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not clear chat history.",
        "error",
      );
    } finally {
      setClearingAll(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setDeletingDocId(docId);
    try {
      await curriculumApi.deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      showToast("Uploaded note removed from Study Library.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete uploaded note.",
        "error",
      );
    } finally {
      setDeletingDocId(null);
    }
  };

  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition,
    );
  const isSecure = typeof window !== "undefined" && window.isSecureContext;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold tracking-tight text-on-surface">
          Settings
        </h2>
        {student && (
          <div className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant shadow-sm">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span className="text-on-surface font-bold">{student.display_name}</span>
            <span>·</span>
            <span className="capitalize">
              {student.grade_name} ({student.stream})
            </span>
          </div>
        )}
      </div>

      {/* Main Grid: Section Nav + Active Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Section Navigation */}
        <nav className="lg:col-span-4 rounded-3xl border border-outline-variant/85 bg-surface/95 p-2.5 shadow-sm space-y-1">
          {SECTIONS.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? "bg-primary-subtle text-primary border border-primary/20 shadow-sm"
                    : "border border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    active
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-low text-on-surface-variant"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-sm font-bold truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Section Content */}
        <div className="lg:col-span-8 rounded-3xl border border-outline-variant/85 bg-surface/95 p-6 sm:p-7 shadow-sm">
          {/* 1. PROFILE & STUDY CONTEXT */}
          {activeSection === "profile" && (
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
              <div className="pb-3 border-b border-outline-variant/70">
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Profile &amp; Study
                </h3>
              </div>

              {profileError && (
                <div className="rounded-2xl bg-error-container text-on-error-container px-4 py-2.5 text-xs font-medium">
                  {profileError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Display name
                </label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Grade
                  </label>
                  <select
                    value={gradeId}
                    onChange={(e) => setGradeId(e.target.value)}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    {grades.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Academic stream
                  </label>
                  <select
                    value={stream}
                    onChange={(e) => setStream(e.target.value as AcademicStream)}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm capitalize text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    {availableStreams.map((s) => (
                      <option key={s} value={s} className="capitalize">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Preferred language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Learning level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as LearningLevel)}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm capitalize text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    <option value="beginner">Beginner (extra step-by-step support)</option>
                    <option value="intermediate">Intermediate (NEB board standard)</option>
                    <option value="advanced">Advanced (IOE / CEE depth)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                  Enrolled subjects
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableSubjects.length === 0 ? (
                    <p className="text-xs text-on-surface-variant">
                      No subjects seeded for this grade and stream yet.
                    </p>
                  ) : (
                    availableSubjects.map((subj) => {
                      const selected = selectedSubjectIds.includes(subj.id);
                      return (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => toggleSubject(subj.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                            selected
                              ? "bg-primary text-on-primary border-primary shadow-sm"
                              : "bg-surface-container-low text-on-surface border-outline-variant hover:border-secondary"
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                          {subj.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                  Academic goals (one per line)
                </label>
                <textarea
                  rows={3}
                  value={goalsText}
                  onChange={(e) => setGoalsText(e.target.value)}
                  placeholder="Score A+ in NEB Physics&#10;Master Calculus integration"
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-outline-variant/70">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-on-primary hover:bg-secondary disabled:opacity-60 shadow-sm transition-colors cursor-pointer"
                >
                  {savingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {savingProfile ? "Saving..." : "Save profile changes"}
                </button>
              </div>
            </form>
          )}

          {/* 2. TUTOR & STUDY DEFAULTS */}
          {activeSection === "tutor" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant/70">
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Tutor Defaults
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    resetTutorPrefs();
                    showToast("Tutor preferences reset to defaults.", "info");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {/* Default Tutoring Mode */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Default Tutoring Mode
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      updateTutorPrefs({ defaultMode: "learn" });
                      showToast("New chats will start in Learn Mode.", "info");
                    }}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      tutorPrefs.defaultMode === "learn"
                        ? "border-accent bg-accent-subtle/40 ring-1 ring-accent/30"
                        : "border-outline-variant bg-surface-container-low/50 hover:border-secondary"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm text-on-surface">
                      <Lightbulb className="w-4 h-4 text-accent" />
                      Learn Mode
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1">
                      Hints &amp; analogies before the answer.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateTutorPrefs({ defaultMode: "solve" });
                      showToast("New chats will start in Solve Mode.", "info");
                    }}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      tutorPrefs.defaultMode === "solve"
                        ? "border-primary bg-primary-subtle/50 ring-1 ring-primary/30"
                        : "border-outline-variant bg-surface-container-low/50 hover:border-secondary"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm text-on-surface">
                      <Sparkles className="w-4 h-4 text-primary" />
                      Solve Mode
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1">
                      Full worked steps &amp; verification.
                    </p>
                  </button>
                </div>
              </div>

              {/* Toggle rows */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 px-4 py-3.5">
                  <div>
                    <div className="text-sm font-bold text-on-surface">
                      Chat memory
                    </div>
                    <div className="text-xs text-on-surface-variant">
                      Include prior turns as context
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateTutorPrefs({ defaultUseHistory: !tutorPrefs.defaultUseHistory })
                    }
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      tutorPrefs.defaultUseHistory
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant border border-outline-variant"
                    }`}
                  >
                    {tutorPrefs.defaultUseHistory ? "On" : "Off"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 px-4 py-3.5">
                  <div>
                    <div className="text-sm font-bold text-on-surface">
                      Follow-up chips
                    </div>
                    <div className="text-xs text-on-surface-variant">
                      Quick prompts under AI replies
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateTutorPrefs({ showFollowUpChips: !tutorPrefs.showFollowUpChips })
                    }
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      tutorPrefs.showFollowUpChips
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant border border-outline-variant"
                    }`}
                  >
                    {tutorPrefs.showFollowUpChips ? "On" : "Off"}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 px-4 py-3.5">
                  <div>
                    <div className="text-sm font-bold text-on-surface">
                      Default NEB marks
                    </div>
                    <div className="text-xs text-on-surface-variant">
                      For Check My Work photo grading
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    {([2, 4, 5, 8] as const).map((marks) => (
                      <button
                        key={marks}
                        type="button"
                        onClick={() => updateTutorPrefs({ defaultWorkCheckMarks: marks })}
                        className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums border transition-colors cursor-pointer ${
                          tutorPrefs.defaultWorkCheckMarks === marks
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface text-on-surface-variant border-outline-variant hover:text-on-surface"
                        }`}
                      >
                        {marks}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. APPEARANCE & READING ACCESSIBILITY */}
          {activeSection === "appearance" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant/70">
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Appearance
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    resetAppearance();
                    showToast("Appearance reset to defaults.", "info");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {/* Theme cards */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Theme Mode
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { value: "light", label: "Day", icon: Sun },
                      { value: "dark", label: "Night", icon: Moon },
                      { value: "system", label: "System", icon: Monitor },
                    ] as { value: ThemeMode; label: string; icon: typeof Sun }[]
                  ).map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-xs font-bold transition-all cursor-pointer ${
                        theme === value
                          ? "border-primary bg-primary-subtle text-primary ring-1 ring-primary/30"
                          : "border-outline-variant bg-surface-container-low/50 text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Text Size
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {FONT_SIZES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFontSize(opt.value)}
                      className={`rounded-2xl border px-3 py-2.5 text-center transition-all cursor-pointer ${
                        fontSize === opt.value
                          ? "border-primary bg-primary-subtle text-primary font-bold"
                          : "border-outline-variant bg-surface-container-low/50 text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <div className="text-sm font-bold">{opt.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Style */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Reading Font Style
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FONT_STYLES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFontStyle(opt.value)}
                      className={`rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                        fontStyle === opt.value
                          ? "border-primary bg-primary-subtle text-primary"
                          : "border-outline-variant bg-surface-container-low/50 text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <div className="text-sm font-bold">{opt.label}</div>
                      <div className="text-[11px] opacity-80">{opt.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Preview Card */}
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low/65 p-4 space-y-1.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Live Reading Preview
                </div>
                <p className="text-sm text-on-surface leading-relaxed">
                  Newton&apos;s Second Law (<span className="font-nepali">न्युटनको दोस्रो नियम</span>
                  ): the net force equals mass times acceleration,{" "}
                  <InlineMathText text="$F_{\text{net}} = m \cdot a$" />.
                </p>
              </div>
            </div>
          )}

          {/* 4. CHATS & STUDY LIBRARY DATA MANAGEMENT */}
          {activeSection === "data" && (
            <div className="space-y-6">
              <div className="pb-3 border-b border-outline-variant/70">
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Chats &amp; Library
                </h3>
              </div>

              {loadingData ? (
                <div className="flex items-center justify-center py-12 gap-2 text-sm text-on-surface-variant">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  Loading your saved chats and notes...
                </div>
              ) : (
                <>
                  {/* Conversations Block */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
                        <MessageSquareText className="w-4 h-4 text-primary" />
                        Saved Conversations ({conversations.length})
                      </div>

                      {conversations.length > 0 &&
                        (confirmClearAll ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleClearAllConversations()}
                              disabled={clearingAll}
                              className="inline-flex items-center gap-1.5 rounded-full bg-error px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              {clearingAll && <Loader2 className="w-3 h-3 animate-spin" />}
                              Confirm delete all
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearAll(false)}
                              className="rounded-full border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClearAll(true)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-error/30 bg-surface px-3 py-1.5 text-xs font-bold text-error hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete all chats
                          </button>
                        ))}
                    </div>

                    {conversations.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/50 p-5 text-center text-xs text-on-surface-variant">
                        No saved tutoring conversations right now.
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                        {conversations.map((conv) => (
                          <div
                            key={conv.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 px-4 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-on-surface truncate">
                                {conv.title}
                              </div>
                              <div className="text-[11px] text-on-surface-variant capitalize">
                                {conv.mode} mode · {conv.language} ·{" "}
                                {new Date(conv.updated_at).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/tutor?conversationId=${conv.id}`)}
                                className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                              >
                                Open
                                <ExternalLink className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteConversation(conv.id)}
                                disabled={deletingConvId === conv.id}
                                aria-label={`Delete ${conv.title}`}
                                className="p-1.5 rounded-full border border-error/25 bg-surface text-error hover:bg-error-container hover:text-on-error-container disabled:opacity-50 transition-colors cursor-pointer"
                              >
                                {deletingConvId === conv.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Study Library Block */}
                  <div className="pt-4 border-t border-outline-variant/70 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
                        <BookOpen className="w-4 h-4 text-accent" />
                        Study Library Documents ({documents.length})
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/tutor")}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer"
                      >
                        Open AI Tutor to upload PDFs →
                      </button>
                    </div>

                    {documents.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/50 p-5 text-center text-xs text-on-surface-variant">
                        No documents indexed for your grade yet.
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                        {documents.map((doc) => {
                          const isUploaded = doc.source_type === "uploaded_study_note";
                          return (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 px-4 py-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                                  <span className="text-xs font-bold text-on-surface truncate">
                                    {doc.title}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                      isUploaded
                                        ? "bg-accent-container text-on-accent-container"
                                        : "bg-primary-container text-on-primary-container"
                                    }`}
                                  >
                                    {isUploaded ? "Your Upload" : "NEB Note"}
                                  </span>
                                </div>
                                <div className="text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                                  {doc.source_filename} · {doc.total_chunks} chunks
                                </div>
                              </div>
                              {isUploaded && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteDocument(doc.id)}
                                  disabled={deletingDocId === doc.id}
                                  aria-label={`Delete ${doc.title}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-error/25 bg-surface px-3 py-1 text-[11px] font-semibold text-error hover:bg-error-container hover:text-on-error-container disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                  {deletingDocId === doc.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3" />
                                  )}
                                  Delete
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 5. ACCOUNT & SYSTEM DIAGNOSTICS */}
          {activeSection === "account" && (
            <div className="space-y-6">
              <div className="pb-3 border-b border-outline-variant/70">
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Account &amp; System
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 p-4 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Signed in as
                  </div>
                  <div className="text-sm font-bold text-on-surface truncate">
                    {user?.email ?? "Demo student"}
                  </div>
                  <div className="text-[11px] text-on-surface-variant capitalize">
                    Provider: {user?.auth_provider ?? "local"} · Role: {user?.role ?? "student"}
                  </div>
                </div>

                <div className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 p-4 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-on-surface-variant">
                    AI Intelligence Engine
                  </div>
                  <div className="text-sm font-bold text-on-surface flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        health?.ai_provider === "gemini" ? "bg-success" : "bg-warning"
                      }`}
                    />
                    {health?.ai_provider === "gemini"
                      ? "Google Gemini (Live)"
                      : "Offline Mock Mode"}
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    Backend v{health?.version ?? "—"} · DB{" "}
                    {health?.database_connected ? "Connected" : "Checking..."}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/50 p-4 flex items-start gap-3">
                <Mic className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-on-surface">
                    Voice Input Readiness:{" "}
                    <span
                      className={
                        speechSupported && isSecure
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }
                    >
                      {speechSupported && isSecure
                        ? "Ready (HTTPS / Localhost)"
                        : !isSecure
                          ? "Needs HTTPS or Localhost"
                          : "Browser does not support Web Speech"}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {speechSupported && isSecure
                      ? "Microphone dictation and read-aloud work in English and Nepali in this browser."
                      : "Browsers only allow microphone access over https:// (like your Cloudflare tunnel) or http://localhost."}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-outline-variant/70">
                <div className="text-xs text-on-surface-variant">
                  Sign out of this device without deleting your stored progress.
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 rounded-full border border-error/30 bg-surface px-4 py-2 text-xs font-bold text-error hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
