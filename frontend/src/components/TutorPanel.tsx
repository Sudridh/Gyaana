import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUp,
  BookMarked,
  BookOpenText,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  Globe,
  History,
  ImagePlus,
  Lightbulb,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Mic,
  MicOff,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import { curriculumApi, tutorApi } from "../api/client";
import type {
  Citation,
  CurriculumDocument,
  ImageTaskType,
  PreferredLanguage,
  Subject,
  Topic,
  TutoringMode,
  VisualReference,
  WebSource,
  WorkCheckFeedback,
} from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReadAloud, useVoiceInput } from "../hooks/useSpeech";
import { useTutorPreferences } from "../hooks/useTutorPreferences";
import { FormattedContent, InlineMathText } from "./FormattedContent";
import { FormulaSheetDrawer } from "./FormulaSheetDrawer";
import { GyaanaGuruLogo } from "./GyaanaIcons";
import { UploadResourceModal } from "./UploadResourceModal";

interface DisplayMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: TutoringMode;
  language: PreferredLanguage;
  curriculumGrounded?: boolean;
  groundingNote?: string;
  providerMode?: string | null;
  sources?: Citation[];
  visualReferences?: VisualReference[];
  webSources?: WebSource[];
  guidingQuestion?: string | null;
  hints?: string[];
  possibleMisunderstanding?: string | null;
  commonMistakes?: string[];
  hasImage?: boolean;
  imageReadable?: boolean;
  extractedQuestion?: string | null;
  imageTaskType?: ImageTaskType;
  workCheck?: WorkCheckFeedback | null;
}

const STARTER_PROMPTS = [
  { label: "Newton's 2nd Law", prompt: "Explain Newton's second law of motion with an example" },
  { label: "Solve 2x² - 5x - 3 = 0", prompt: "Solve 2x² - 5x - 3 = 0 step by step" },
  { label: "Friction numerical", prompt: "Give a Grade 11 numerical example for force & friction" },
  { label: "नेपालीमा बुझ्नुहोस्", prompt: "Show in नेपाली: न्युटनको दोस्रो नियम बुझाइदिनुहोस्" },
];

export function TutorPanel({ fullHeight = false }: { fullHeight?: boolean } = {}) {
  const { student } = useAuth();
  const { showToast } = useToast();
  const { prefs: tutorPrefs } = useTutorPreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [documents, setDocuments] = useState<CurriculumDocument[]>([]);
  const [libraryCount, setLibraryCount] = useState<number>(0);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    searchParams.get("subjectId") ?? "",
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    searchParams.get("topicId") ?? "",
  );
  const [mode, setMode] = useState<TutoringMode>(() => {
    const param = searchParams.get("mode");
    if (param === "solve" || param === "learn") return param;
    return tutorPrefs.defaultMode;
  });
  const language: PreferredLanguage = student?.preferred_language ?? "en";

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState(searchParams.get("prompt") ?? "");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageTaskType, setImageTaskType] = useState<ImageTaskType>("question");
  const [workCheckMaxMarks, setWorkCheckMaxMarks] = useState<number>(
    tutorPrefs.defaultWorkCheckMarks,
  );
  const [sending, setSending] = useState(false);
  const [deletingChat, setDeletingChat] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedHints, setExpandedHints] = useState<Record<string, boolean>>({});
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const [lightboxVisual, setLightboxVisual] = useState<VisualReference | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [useHistory, setUseHistory] = useState(tutorPrefs.defaultUseHistory);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const deletedConvIdsRef = useRef<Set<string>>(new Set());

  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      setDraft((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      showToast("Voice captured — review or press Send.", "info");
    },
    [showToast],
  );

  const handleVoiceError = useCallback(
    (msg: string) => {
      showToast(msg, "error");
    },
    [showToast],
  );

  const voice = useVoiceInput({
    language,
    onTranscript: handleVoiceTranscript,
    onError: handleVoiceError,
  });
  const readAloud = useReadAloud();

  // Close options popover when clicking outside.
  useEffect(() => {
    if (!optionsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [optionsOpen]);

  // Load subjects for student's grade/stream.
  useEffect(() => {
    if (!student) return;
    let active = true;
    curriculumApi
      .subjects({ grade_id: student.grade_id, stream: student.stream })
      .then((subjs) => {
        if (!active) return;
        setSubjects(subjs);
        setSelectedSubjectId((prev) => {
          if (prev) return prev;
          const phy = subjs.find((s) => s.code === "PHY-11");
          return phy?.id ?? subjs[0]?.id ?? "";
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [student]);

  // Load topics & ingested chapter documents (plus total grade library count).
  useEffect(() => {
    if (!student) {
      setTopics([]);
      setDocuments([]);
      setLibraryCount(0);
      return;
    }
    let active = true;
    const topicsPromise = selectedSubjectId
      ? curriculumApi.topics({ subject_id: selectedSubjectId })
      : Promise.resolve<Topic[]>([]);
    Promise.all([
      topicsPromise,
      curriculumApi.documents({ grade_id: student.grade_id }),
    ])
      .then(([tList, allGradeDocs]) => {
        if (!active) return;
        setTopics(tList);
        setLibraryCount(allGradeDocs.length);
        setDocuments(
          selectedSubjectId
            ? allGradeDocs.filter((d) => d.subject_id === selectedSubjectId)
            : allGradeDocs,
        );
      })
      .catch(() => {
        if (active) {
          setTopics([]);
          setDocuments([]);
          setLibraryCount(0);
        }
      });
    return () => {
      active = false;
    };
  }, [student, selectedSubjectId]);

  const loadConversation = useCallback(async (conversationId: string) => {
    setLoadingConv(true);
    setError(null);
    try {
      const detail = await tutorApi.getConversation(conversationId);
      setActiveConversationId(detail.id);
      setMode(detail.mode);
      if (detail.subject_id) setSelectedSubjectId(detail.subject_id);
      if (detail.topic_id) setSelectedTopicId(detail.topic_id);
      setMessages(
        detail.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: m.mode,
          language: m.language,
          curriculumGrounded: m.curriculum_grounded,
          providerMode: m.provider_mode,
          sources: m.citations_json ?? [],
          visualReferences: m.visual_references_json ?? [],
          webSources: m.web_sources_json ?? [],
          hasImage: m.has_image,
          imageTaskType:
            (m.image_metadata?.task_type as ImageTaskType | undefined) ?? undefined,
          workCheck:
            (m.image_metadata?.work_check as WorkCheckFeedback | undefined) ?? null,
        })),
      );
      if (!fullHeight) {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversation.");
    } finally {
      setLoadingConv(false);
    }
  }, [fullHeight]);

  const urlConvId = searchParams.get("conversationId");
  const urlNew = searchParams.get("new");
  const urlPrompt = searchParams.get("prompt");
  const urlMode = searchParams.get("mode");
  const urlSubjectId = searchParams.get("subjectId");
  const urlTopicId = searchParams.get("topicId");

  // Sync deep-link conversationId / new chat trigger from AppShell sidebar.
  useEffect(() => {
    if (
      urlConvId &&
      urlConvId !== activeConversationId &&
      !deletedConvIdsRef.current.has(urlConvId)
    ) {
      void loadConversation(urlConvId);
    }
  }, [urlConvId, activeConversationId, loadConversation]);

  // Immediately clear the open chat if it (or all chats) gets deleted from sidebar/settings.
  useEffect(() => {
    const onDeleted = (event: Event) => {
      const deletedId = (event as CustomEvent<{ id: string | null }>).detail?.id ?? null;
      if (deletedId) {
        deletedConvIdsRef.current.add(deletedId);
      }
      if (
        deletedId === null ||
        deletedId === activeConversationId ||
        deletedId === urlConvId
      ) {
        setActiveConversationId(null);
        setMessages([]);
        setDraft("");
        setError(null);
        setSelectedImage(null);
        if (imagePreviewUrl) {
          URL.revokeObjectURL(imagePreviewUrl);
          setImagePreviewUrl(null);
        }
        const next = new URLSearchParams(searchParams);
        next.delete("conversationId");
        next.delete("new");
        next.delete("prompt");
        setSearchParams(next, { replace: true });
      }
    };
    window.addEventListener("gyaana:conversation-deleted", onDeleted);
    return () => {
      window.removeEventListener("gyaana:conversation-deleted", onDeleted);
    };
  }, [activeConversationId, urlConvId, imagePreviewUrl, searchParams, setSearchParams]);

  useEffect(() => {
    if (!urlNew) return;
    setActiveConversationId(null);
    setMessages([]);
    setDraft("");
    setError(null);
    setSelectedImage(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    next.delete("conversationId");
    setSearchParams(next, { replace: true });
    if (!fullHeight) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlNew]);

  // Sync deep-link prompt/subject/topic/mode (from Visual Lab, Mastery Map, Quiz Results).
  useEffect(() => {
    let touched = false;
    if (urlSubjectId) {
      setSelectedSubjectId(urlSubjectId);
      touched = true;
    }
    if (urlTopicId) {
      setSelectedTopicId(urlTopicId);
      touched = true;
    }
    if (urlMode === "learn" || urlMode === "solve") {
      setMode(urlMode);
      touched = true;
    }
    if (urlPrompt) {
      setDraft(urlPrompt);
      touched = true;
    }
    if (touched && !fullHeight) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [urlSubjectId, urlTopicId, urlMode, urlPrompt, fullHeight]);

  // Auto-scroll INSIDE the chat container only (never hijack the outer page scroll!).
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el || messages.length === 0) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  const refreshDocuments = useCallback(async () => {
    if (!student) {
      setDocuments([]);
      setLibraryCount(0);
      return;
    }
    try {
      const allGradeDocs = await curriculumApi.documents({
        grade_id: student.grade_id,
      });
      setLibraryCount(allGradeDocs.length);
      setDocuments(
        selectedSubjectId
          ? allGradeDocs.filter((d) => d.subject_id === selectedSubjectId)
          : allGradeDocs,
      );
    } catch {
      // Non-blocking
    }
  }, [student, selectedSubjectId]);

  const notifySidebarConversations = () => {
    window.dispatchEvent(new Event("gyaana:conversations-updated"));
  };

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    setError(null);
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    e.target.value = "";
  };

  const clearImage = () => {
    setSelectedImage(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
  };

  const handleCopyAnswer = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      showToast("Explanation copied to clipboard.");
      window.setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 2000);
    } catch {
      showToast("Could not access clipboard.", "error");
    }
  };

  const handleSend = async (
    e?: FormEvent,
    overrideText?: string,
    overrideMode?: TutoringMode,
    overrideLang?: PreferredLanguage,
    overrideSubjectId?: string | null,
  ) => {
    e?.preventDefault();
    const messageText = (overrideText ?? draft).trim();
    if ((!messageText && !selectedImage) || sending) return;

    const effectiveMode = overrideMode ?? mode;
    const effectiveLang = overrideLang ?? language;
    const effectiveSubjectId =
      overrideSubjectId !== undefined ? overrideSubjectId : selectedSubjectId || null;
    setSending(true);
    setError(null);

    if (selectedImage) {
      const fileToSend = selectedImage;
      const effectiveTaskType = imageTaskType;
      const effectiveMaxMarks = workCheckMaxMarks;
      const tempUserId = `u-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: tempUserId,
          role: "user",
          content:
            messageText ||
            (effectiveTaskType === "check_work"
              ? `[Check My Work] ${fileToSend.name}`
              : `Uploaded image: ${fileToSend.name}`),
          mode: effectiveMode,
          language: effectiveLang,
          hasImage: true,
          imageTaskType: effectiveTaskType,
        },
      ]);
      setDraft("");
      clearImage();

      try {
        const resp = await tutorApi.sendImage({
          image: fileToSend,
          note: messageText || undefined,
          mode: effectiveMode,
          language: effectiveLang,
          subject_id: effectiveSubjectId,
          topic_id: selectedTopicId || null,
          conversation_id: activeConversationId,
          task_type: effectiveTaskType,
          max_marks: effectiveTaskType === "check_work" ? effectiveMaxMarks : undefined,
        });
        if (resp.conversation_id) {
          setActiveConversationId(resp.conversation_id);
          const next = new URLSearchParams(searchParams);
          next.set("conversationId", resp.conversation_id);
          next.delete("new");
          setSearchParams(next, { replace: true });
        }
        setMessages((prev) => [
          ...prev,
          {
            id: resp.message_id ?? `a-${Date.now()}`,
            role: "assistant",
            content: resp.answer,
            mode: resp.mode,
            language: resp.language,
            curriculumGrounded: resp.curriculum_grounded,
            groundingNote: resp.grounding_note,
            providerMode: resp.provider_mode,
            sources: resp.sources,
            visualReferences: resp.visual_references ?? [],
            webSources: resp.web_sources ?? [],
            guidingQuestion: resp.guiding_question,
            hints: resp.hints,
            commonMistakes: resp.common_mistakes,
            imageReadable: resp.image_readable,
            extractedQuestion: resp.extracted_question,
            imageTaskType: resp.task_type,
            workCheck: resp.work_check ?? null,
          },
        ]);
        notifySidebarConversations();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Image tutoring request failed.");
      } finally {
        setSending(false);
      }
      return;
    }

    const tempUserId = `u-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        role: "user",
        content: messageText,
        mode: effectiveMode,
        language: effectiveLang,
      },
    ]);
    setDraft("");

    try {
      const resp = await tutorApi.chat({
        message: messageText,
        mode: effectiveMode,
        language: effectiveLang,
        subject_id: effectiveSubjectId,
        topic_id: selectedTopicId || null,
        conversation_id: activeConversationId,
        use_history: useHistory,
      });
      setActiveConversationId(resp.conversation_id);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("conversationId", resp.conversation_id);
      nextParams.delete("new");
      setSearchParams(nextParams, { replace: true });
      setMessages((prev) => [
        ...prev,
        {
          id: resp.message_id,
          role: "assistant",
          content: resp.answer,
          mode: resp.mode,
          language: resp.language,
          curriculumGrounded: resp.curriculum_grounded,
          groundingNote: resp.grounding_note,
          providerMode: resp.provider_mode,
          sources: resp.sources,
          visualReferences: resp.visual_references ?? [],
          webSources: resp.web_sources ?? [],
          guidingQuestion: resp.guiding_question,
          hints: resp.hints,
          possibleMisunderstanding: resp.possible_misunderstanding,
          commonMistakes: resp.common_mistakes,
        },
      ]);
      notifySidebarConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tutor request failed.");
    } finally {
      setSending(false);
    }
  };

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setDraft("");
    setError(null);
    setMode(tutorPrefs.defaultMode);
    setUseHistory(tutorPrefs.defaultUseHistory);
    setWorkCheckMaxMarks(tutorPrefs.defaultWorkCheckMarks);
    clearImage();
    const next = new URLSearchParams(searchParams);
    next.delete("conversationId");
    next.delete("new");
    next.delete("prompt");
    setSearchParams(next, { replace: true });
  };

  const handleDeleteActiveChat = async () => {
    if (!activeConversationId || deletingChat) return;
    const targetId = activeConversationId;
    setDeletingChat(true);
    try {
      await tutorApi.deleteConversation(targetId);
      deletedConvIdsRef.current.add(targetId);
      showToast("Conversation deleted.", "success");
      handleNewChat();
      notifySidebarConversations();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete conversation.",
        "error",
      );
    } finally {
      setDeletingChat(false);
    }
  };

  return (
    <div
      ref={panelRef}
      className={`scroll-mt-20 rounded-3xl bg-surface/95 border border-outline-variant/85 shadow-md overflow-hidden flex flex-col ${
        fullHeight ? "flex-1 min-h-0" : ""
      }`}
    >
      {/* Clean Single-Row Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-surface-container-low/70 border-b border-outline-variant/75">
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
            <span className="h-2.5 w-2.5 rounded-full bg-teal-400/75" />
          </div>

          <div className="inline-flex rounded-full bg-surface-container p-1 border border-outline-variant/70">
            <button
              type="button"
              onClick={() => setMode("learn")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-bold transition-all cursor-pointer ${
                mode === "learn"
                  ? "bg-accent text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Learn
            </button>
            <button
              type="button"
              onClick={() => setMode("solve")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-bold transition-all cursor-pointer ${
                mode === "solve"
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Solve
            </button>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
            title="Start a new chat"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New chat</span>
          </button>

          {activeConversationId && (
            <button
              type="button"
              onClick={() => void handleDeleteActiveChat()}
              disabled={deletingChat}
              className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface px-2.5 py-1.5 text-xs font-semibold text-on-surface-variant hover:border-error/40 hover:bg-error-container/50 hover:text-error disabled:opacity-50 transition-colors cursor-pointer"
              title="Delete this conversation"
              aria-label="Delete this conversation"
            >
              {deletingChat ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden xl:inline">Delete</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Subject"
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              setSelectedTopicId("");
            }}
            className="rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 text-xs font-semibold text-on-surface focus:border-secondary focus:ring-secondary cursor-pointer"
          >
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setFormulasOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
            title="Open NEB Quick Formula Sheet"
          >
            <BookOpenText className="w-3.5 h-3.5 text-accent" />
            <span className="hidden sm:inline">Formulas</span>
          </button>

          {/* Compact Options Popover (Topic filter, Memory toggle, Chapter notes) */}
          <div ref={optionsRef} className="relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                optionsOpen || selectedTopicId || !useHistory
                  ? "border-primary/40 bg-primary-subtle text-primary"
                  : "border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
              title="Topic filter, chat memory & chapter notes"
              aria-label="Tutor options"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Options</span>
            </button>

            {optionsOpen && (
              <div className="absolute right-0 mt-2 w-72 z-40 rounded-2xl border border-outline-variant bg-surface shadow-lg p-4 space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                    Topic Focus (Optional)
                  </label>
                  <select
                    aria-label="Topic"
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface focus:border-secondary focus:ring-secondary cursor-pointer"
                  >
                    <option value="">Any topic</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" />
                    <div>
                      <div className="text-xs font-bold text-on-surface">Chat memory</div>
                      <div className="text-[10.5px] text-on-surface-variant">
                        {useHistory ? "Uses prior turns as context" : "Fresh answer every turn"}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUseHistory((v) => !v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      useHistory
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {useHistory ? "On" : "Off"}
                  </button>
                </div>

                <div className="pt-2 border-t border-outline-variant/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Chapter Notes ({libraryCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        setUploadModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
                    >
                      <FileUp className="w-3 h-3" />
                      Library &amp; Upload
                    </button>
                  </div>
                  {documents.length === 0 ? (
                    <p className="text-[11px] text-on-surface-variant leading-relaxed">
                      {libraryCount > 0
                        ? `${libraryCount} note(s) in Study Library — click Library & Upload to browse all.`
                        : "No notes uploaded yet."}
                    </p>
                  ) : (
                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {documents.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => {
                            setOptionsOpen(false);
                            if (doc.subject_id && doc.subject_id !== selectedSubjectId) {
                              setSelectedSubjectId(doc.subject_id);
                              setSelectedTopicId("");
                            }
                            setMode("learn");
                            void handleSend(
                              undefined,
                              `Summarize the key concepts and important formulas from "${doc.title}" in my study library.`,
                              "learn",
                              undefined,
                              doc.subject_id,
                            );
                          }}
                          className="w-full text-left rounded-xl border border-outline-variant/70 bg-surface-container-low hover:border-primary/40 hover:bg-primary-subtle/30 px-2.5 py-1.5 transition-colors cursor-pointer"
                        >
                          <div className="text-[11px] font-semibold text-on-surface truncate">
                            {doc.title}
                          </div>
                          <div className="text-[10px] text-on-surface-variant tabular-nums">
                            {doc.total_chunks} chunks · Click to ask
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Spacious Chat Stream */}
      <div
        ref={messagesContainerRef}
        className={`${
          fullHeight ? "flex-1 min-h-0" : "h-[520px] sm:h-[580px]"
        } overflow-y-auto px-4 sm:px-8 py-6 bg-background/35`}
      >
        <div className="mx-auto max-w-3xl space-y-6">
          {loadingConv ? (
            <div className="flex items-center justify-center py-20 gap-2 text-on-surface-variant text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 sm:py-16 text-center space-y-5">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-primary-subtle to-accent-subtle border border-outline-variant/80 shadow-sm mx-auto">
                <GyaanaGuruLogo className="w-9 h-9" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-on-surface">
                Ask anything in {activeSubject?.name ?? "your syllabus"}
              </h2>
              <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto">
                {STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => void handleSend(undefined, starter.prompt)}
                    className="rounded-full border border-outline-variant bg-surface px-4 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-primary shadow-sm transition-all cursor-pointer"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, msgIdx) =>
              msg.role === "user" ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-3xl rounded-tr-md bg-primary text-on-primary px-5 py-3.5 text-sm shadow-sm">
                    {msg.hasImage && (
                      <div className="inline-flex items-center gap-1 text-[11px] bg-on-primary/15 rounded-full px-2.5 py-0.5 mb-2 font-medium">
                        {msg.imageTaskType === "check_work" ? (
                          <ClipboardCheck className="w-3 h-3" />
                        ) : (
                          <ImagePlus className="w-3 h-3" />
                        )}
                        {msg.imageTaskType === "check_work"
                          ? "Handwritten rough work attached"
                          : "Question photo attached"}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex items-start gap-3 justify-start">
                  <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface border border-outline-variant/80 shadow-sm mt-1">
                    <GyaanaGuruLogo className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0 rounded-3xl rounded-tl-md bg-surface border border-outline-variant/85 p-5 sm:p-6 space-y-3.5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-outline-variant/60">
                      <div className="flex flex-wrap items-center gap-2">
                        <GyaanaGuruLogo className="w-5 h-5 sm:hidden" />
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            msg.mode === "learn"
                              ? "bg-accent-container text-on-accent-container"
                              : "bg-primary-container text-on-primary-container"
                          }`}
                        >
                          {msg.mode === "learn" ? "Learn Mode" : "Solve Mode"}
                        </span>
                        {msg.curriculumGrounded && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-subtle px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                            <BookMarked className="w-3 h-3" />
                            From your syllabus
                            {msg.sources && msg.sources.length > 0
                              ? `: ${msg.sources[0].section_title || msg.sources[0].document_title}`
                              : ""}
                          </span>
                        )}
                        {msg.imageReadable === false && (
                          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-warning-container text-on-warning-container">
                            <AlertTriangle className="w-3 h-3" />
                            Image unreadable
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {msg.providerMode && (
                          <span className="text-[11px] font-mono-math text-on-surface-variant mr-1">
                            {msg.providerMode === "mock" ? "mock" : "gemini"}
                          </span>
                        )}
                        {readAloud.supported && (
                          <button
                            type="button"
                            onClick={() => readAloud.speak(msg.id, msg.content, msg.language)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              readAloud.speakingId === msg.id
                                ? "bg-accent-subtle text-accent"
                                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                            }`}
                            title={
                              readAloud.speakingId === msg.id
                                ? "Stop reading aloud"
                                : "Read explanation aloud"
                            }
                          >
                            {readAloud.speakingId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                              {readAloud.speakingId === msg.id ? "Stop" : "Listen"}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyAnswer(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                          title="Copy explanation"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-success" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedId === msg.id ? "Copied" : "Copy"}
                          </span>
                        </button>
                      </div>
                    </div>

                    {msg.extractedQuestion && (
                      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-4 py-2.5 text-xs">
                        <span className="font-bold text-on-surface">
                          {msg.workCheck ? "Problem checked: " : "Interpreted question: "}
                        </span>
                        <InlineMathText
                          text={msg.extractedQuestion}
                          className="text-on-surface-variant"
                        />
                      </div>
                    )}

                    {/* NEB Examiner Step-Marking Card (Check My Work) */}
                    {msg.workCheck && (
                      <div className="rounded-2xl border border-outline-variant bg-surface-container-low/75 p-4 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-outline-variant/65">
                          <div className="flex flex-wrap items-center gap-2">
                            <ClipboardCheck className="w-4 h-4 text-primary" />
                            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-on-surface">
                              NEB Step-Marking
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                msg.workCheck.verdict === "correct"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : msg.workCheck.verdict === "partially_correct"
                                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                    : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {msg.workCheck.verdict === "correct"
                                ? "Correct"
                                : msg.workCheck.verdict === "partially_correct"
                                  ? "Partially Correct"
                                  : "Needs Fix"}
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-extrabold text-on-primary tabular-nums shadow-sm">
                            {msg.workCheck.score_awarded} / {msg.workCheck.max_marks} marks
                          </div>
                        </div>

                        {msg.workCheck.first_error_line && (
                          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                                Exact Mistake Pinpoint
                              </span>
                              {msg.workCheck.error_type && (
                                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-200">
                                  {msg.workCheck.error_type}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-medium text-on-surface leading-relaxed">
                              <InlineMathText text={msg.workCheck.first_error_line} />
                            </div>
                          </div>
                        )}

                        {msg.workCheck.step_marks.length > 0 && (
                          <div className="space-y-2">
                            {msg.workCheck.step_marks.map((step, sIdx) => (
                              <div
                                key={`${step.step_label}-${sIdx}`}
                                className="flex items-start gap-2.5 rounded-xl border border-outline-variant/60 bg-surface px-3 py-2"
                              >
                                {step.status === "full" ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                ) : step.status === "partial" ? (
                                  <CircleAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold text-on-surface">
                                    {step.step_label}
                                  </div>
                                  {step.comment && (
                                    <div className="text-[11px] text-on-surface-variant leading-snug mt-0.5">
                                      <InlineMathText text={step.comment} />
                                    </div>
                                  )}
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                    step.status === "full"
                                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : step.status === "partial"
                                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                  }`}
                                >
                                  {step.awarded}/{step.max_marks}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.workCheck.what_you_did_right.length > 0 && (
                          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 space-y-1">
                            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                              What you got right
                            </div>
                            <ul className="space-y-0.5 text-[11.5px] text-on-surface leading-relaxed list-disc list-inside">
                              {msg.workCheck.what_you_did_right.map((item, idx) => (
                                <li key={idx}>
                                  <InlineMathText text={item} />
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Visual Diagram Cards (Wikipedia / Wikimedia Commons) */}
                    {msg.visualReferences &&
                      msg.visualReferences.some((v) => !failedImageUrls[v.image_url]) && (
                        <div
                          className={`grid gap-3 ${
                            msg.visualReferences.filter((v) => !failedImageUrls[v.image_url])
                              .length > 1
                              ? "grid-cols-1 sm:grid-cols-2"
                              : "grid-cols-1"
                          }`}
                        >
                          {msg.visualReferences
                            .filter((v) => !failedImageUrls[v.image_url])
                            .map((vis) => (
                              <div
                                key={vis.image_url}
                                className="group rounded-2xl border border-outline-variant/80 bg-surface-container-low/70 overflow-hidden shadow-sm transition-all hover:border-primary/40"
                              >
                                <button
                                  type="button"
                                  onClick={() => setLightboxVisual(vis)}
                                  className="relative w-full bg-white p-3 flex items-center justify-center max-h-56 overflow-hidden cursor-zoom-in"
                                  title="Click to enlarge diagram"
                                >
                                  <img
                                    src={vis.image_url}
                                    alt={vis.title}
                                    loading="lazy"
                                    onError={() =>
                                      setFailedImageUrls((prev) => ({
                                        ...prev,
                                        [vis.image_url]: true,
                                      }))
                                    }
                                    className="max-h-48 w-auto max-w-full object-contain rounded-lg"
                                  />
                                  <span className="absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Maximize2 className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                                <div className="px-3.5 py-2.5 flex items-start justify-between gap-2 border-t border-outline-variant/60">
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-on-surface truncate">
                                      {vis.title}
                                    </div>
                                    <div className="text-[10.5px] text-on-surface-variant truncate">
                                      {vis.source_name}
                                    </div>
                                  </div>
                                  <a
                                    href={vis.page_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="shrink-0 inline-flex items-center gap-1 rounded-full bg-surface border border-outline-variant/80 px-2.5 py-1 text-[10.5px] font-semibold text-primary hover:bg-primary-subtle transition-colors"
                                    title="Open original reference page"
                                  >
                                    Source
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                    <FormattedContent text={msg.content} className="text-on-surface" />

                    {msg.guidingQuestion && (
                      <div className="rounded-2xl border border-accent/30 bg-accent-subtle/90 px-4 py-3">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-accent mb-1">
                          Try answering this next
                        </div>
                        <div className="font-editorial text-sm text-on-accent-container font-medium leading-relaxed">
                          <InlineMathText text={msg.guidingQuestion} />
                        </div>
                      </div>
                    )}

                    {msg.hints && msg.hints.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHints((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-subtle/70 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary-subtle transition-colors cursor-pointer"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          {expandedHints[msg.id]
                            ? "Hide progressive hints"
                            : `Show ${msg.hints.length} hint(s)`}
                        </button>
                        {expandedHints[msg.id] && (
                          <ul className="mt-2.5 space-y-1.5 pl-5 list-disc text-xs text-on-surface-variant">
                            {msg.hints.map((hint, idx) => (
                              <li key={idx}>
                                <InlineMathText text={hint} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {msg.possibleMisunderstanding && (
                      <div className="rounded-2xl bg-warning-container/65 border border-warning/25 text-on-warning-container px-4 py-2.5 text-xs">
                        <span className="font-bold">Quick check: </span>
                        <InlineMathText text={msg.possibleMisunderstanding} />
                      </div>
                    )}

                    {msg.commonMistakes && msg.commonMistakes.length > 0 && (
                      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-4 py-3">
                        <div className="text-[11px] font-bold text-on-surface-variant mb-1.5">
                          Common exam mistakes to avoid
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-on-surface-variant">
                          {msg.commonMistakes.map((m, idx) => (
                            <li key={idx}>
                              <InlineMathText text={m} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {msg.sources.map((src) => (
                          <span
                            key={src.chunk_id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-surface-container border border-outline-variant/80 px-3 py-1 text-[11px] font-medium text-on-surface-variant"
                            title={src.section_title ?? src.source_filename}
                          >
                            <FileText className="w-3 h-3 text-primary" />
                            {src.section_title || src.document_title}
                            {src.page_number ? ` · p.${src.page_number}` : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Verified Web Sources (distinct from NEB syllabus RAG citations) */}
                    {msg.webSources && msg.webSources.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
                          <Globe className="w-3 h-3 text-accent" />
                          Web Sources
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.webSources.map((ws) => (
                            <a
                              key={ws.url}
                              href={ws.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={ws.snippet || ws.url}
                              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant/80 bg-surface-container-low px-3 py-1 text-[11px] font-semibold text-on-surface hover:border-accent/50 hover:text-accent transition-colors"
                            >
                              <span className="truncate max-w-[200px]">{ws.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {tutorPrefs.showFollowUpChips && msgIdx === messages.length - 1 && !sending && (
                      <div className="pt-3 border-t border-outline-variant/60 flex flex-wrap gap-2 print:hidden">
                        {[
                          {
                            label: "Explain more simply",
                            prompt: "Explain that more simply with a step-by-step analogy.",
                          },
                          {
                            label: "Show in नेपाली",
                            prompt: "यो उत्तर नेपालीमा सजिलो गरी बुझाइदिनुहोस्।",
                            nextLang: "ne" as PreferredLanguage,
                          },
                          {
                            label: "Give a numerical example",
                            prompt: "Give me a Grade 11 NEB numerical example with SI units.",
                          },
                          {
                            label: "Full steps (Solve Mode)",
                            prompt: "Show the complete step-by-step solution and verification.",
                            nextMode: "solve" as TutoringMode,
                          },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              if (chip.nextMode) setMode(chip.nextMode);
                              void handleSend(
                                undefined,
                                chip.prompt,
                                chip.nextMode,
                                chip.nextLang,
                              );
                            }}
                            className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-[11px] font-semibold text-on-surface-variant hover:border-secondary hover:text-primary hover:bg-primary-subtle/50 transition-all cursor-pointer"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )
          )}

          {sending && (
            <div className="flex items-center gap-3 text-sm text-on-surface-variant">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface border border-outline-variant/80 shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
              </div>
              <span className="font-medium">Gyaana is thinking...</span>
            </div>
          )}
        </div>
      </div>

      {/* Floating Pill Composer with integrated Photo, PDF Upload & Voice */}
      <div className="bg-surface/95 border-t border-outline-variant/60 px-4 sm:px-6 py-4">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {error && (
            <div className="rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-2 text-xs">
              {error}
            </div>
          )}

          {imagePreviewUrl && selectedImage && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-2 pr-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={imagePreviewUrl}
                  alt="Selected upload"
                  className="h-11 w-11 rounded-xl object-cover shrink-0 border border-outline-variant/60"
                />
                <div className="text-xs min-w-0">
                  <div className="font-semibold text-on-surface truncate max-w-[160px]">
                    {selectedImage.name}
                  </div>
                  <div className="text-[11px] text-on-surface-variant tabular-nums">
                    {(selectedImage.size / 1024).toFixed(0)} KB
                  </div>
                </div>
              </div>

              <div className="inline-flex rounded-full bg-surface-container p-0.5 border border-outline-variant/70">
                <button
                  type="button"
                  onClick={() => setImageTaskType("question")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                    imageTaskType === "question"
                      ? "bg-surface text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <ImagePlus className="w-3 h-3" />
                  Solve Question
                </button>
                <button
                  type="button"
                  onClick={() => setImageTaskType("check_work")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                    imageTaskType === "check_work"
                      ? "bg-primary text-on-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <ClipboardCheck className="w-3 h-3" />
                  Check My Work
                </button>
              </div>

              {imageTaskType === "check_work" && (
                <div className="inline-flex items-center gap-1">
                  {[2, 4, 5, 8].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setWorkCheckMaxMarks(m)}
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums border transition-colors cursor-pointer ${
                        workCheckMaxMarks === m
                          ? "border-primary bg-primary-subtle text-primary"
                          : "border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={clearImage}
                className="ml-auto p-1 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                aria-label="Remove image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => void handleSend(e)}
            className="flex items-end gap-1.5 rounded-[28px] border border-outline-variant bg-surface-container-low/80 pl-2 pr-2 py-2 shadow-sm focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/20 transition-all"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImagePick}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface hover:text-primary transition-colors cursor-pointer"
              title="Upload textbook photo or rough work for NEB step-marking"
              aria-label="Upload question photo or rough work"
            >
              <ImagePlus className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="relative shrink-0 flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface hover:text-primary transition-colors cursor-pointer"
              title={`Study Library & PDF Upload (${libraryCount} note${libraryCount === 1 ? "" : "s"})`}
              aria-label="Open Study Library and upload PDF"
            >
              <FileUp className="w-[18px] h-[18px]" />
              {libraryCount > 0 && (
                <span className="absolute top-1 right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-primary px-0.5 text-[9px] font-bold text-on-primary leading-none">
                  {libraryCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={voice.toggleListening}
              disabled={!voice.supported}
              className={`shrink-0 flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-40 cursor-pointer ${
                voice.listening
                  ? "bg-error-container text-on-error-container animate-pulse"
                  : "text-on-surface-variant hover:bg-surface hover:text-accent"
              }`}
              title={
                !voice.supported
                  ? "Voice input not supported in this browser"
                  : voice.listening
                    ? "Stop listening"
                    : `Ask by voice (${language === "ne" ? "नेपाली" : "English"})`
              }
              aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
            >
              {voice.listening ? (
                <MicOff className="w-[18px] h-[18px]" />
              ) : (
                <Mic className="w-[18px] h-[18px]" />
              )}
            </button>

            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={
                selectedImage
                  ? imageTaskType === "check_work"
                    ? "Optional: e.g. 'Check my NEB Grade 11 Physics steps'..."
                    : "Optional note about the uploaded question photo..."
                  : mode === "learn"
                    ? "Ask a concept question in English, नेपाली, or mixed..."
                    : "Paste a problem to solve step by step..."
              }
              className="flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/80 focus:ring-0 focus:outline-none"
            />

            <button
              type="submit"
              disabled={sending || (!draft.trim() && !selectedImage)}
              aria-label="Send message"
              className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary hover:bg-secondary disabled:opacity-40 shadow-sm transition-all cursor-pointer"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>
          </form>
        </div>
      </div>

      {uploadModalOpen && (
        <UploadResourceModal
          subjects={subjects}
          defaultSubjectId={selectedSubjectId}
          initialTab="library"
          onClose={() => setUploadModalOpen(false)}
          onUploaded={(uploadedSubjId) => {
            if (uploadedSubjId && uploadedSubjId !== selectedSubjectId) {
              setSelectedSubjectId(uploadedSubjId);
            } else {
              void refreshDocuments();
            }
          }}
          onLibraryChanged={() => void refreshDocuments()}
          onAskDocument={(doc) => {
            if (doc.subject_id && doc.subject_id !== selectedSubjectId) {
              setSelectedSubjectId(doc.subject_id);
              setSelectedTopicId("");
            }
            setMode("learn");
            void handleSend(
              undefined,
              `Summarize the key concepts and important formulas from "${doc.title}" in my study library.`,
              "learn",
              undefined,
              doc.subject_id,
            );
          }}
        />
      )}

      {formulasOpen && (
        <FormulaSheetDrawer
          initialSubject={activeSubject?.code.startsWith("MATH") ? "math" : "physics"}
          onClose={() => setFormulasOpen(false)}
          onAskFormula={(prompt) => {
            setMode("learn");
            void handleSend(undefined, prompt, "learn");
          }}
        />
      )}

      {/* Diagram Lightbox Modal */}
      {lightboxVisual && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => setLightboxVisual(null)}
        >
          <div
            className="relative w-full max-w-3xl rounded-3xl bg-surface border border-outline-variant shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-outline-variant/70">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-extrabold text-on-surface truncate">
                  {lightboxVisual.title}
                </h3>
                <p className="text-[11px] text-on-surface-variant">
                  {lightboxVisual.source_name}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxVisual.page_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary hover:bg-secondary transition-colors"
                >
                  Open source
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxVisual(null)}
                  className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer"
                  aria-label="Close diagram preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-white p-6 flex items-center justify-center max-h-[65vh] overflow-auto">
              <img
                src={lightboxVisual.image_url}
                alt={lightboxVisual.title}
                className="max-h-[58vh] w-auto max-w-full object-contain"
              />
            </div>
            {lightboxVisual.caption && (
              <div className="px-5 py-3.5 border-t border-outline-variant/70 text-xs text-on-surface-variant leading-relaxed">
                {lightboxVisual.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
