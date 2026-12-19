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
  BookMarked,
  BookOpenText,
  Check,
  Copy,
  FileText,
  FileUp,
  History,
  ImagePlus,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { curriculumApi, progressApi, tutorApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type Citation,
  type ConversationSummary,
  type CurriculumDocument,
  type PreferredLanguage,
  type Subject,
  type Topic,
  type TopicProgressItem,
  type TutoringMode,
} from "../api/types";
import { FormulaSheetDrawer } from "../components/FormulaSheetDrawer";
import { FormattedContent, InlineMathText } from "../components/FormattedContent";
import { UploadResourceModal } from "../components/UploadResourceModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReadAloud, useVoiceInput } from "../hooks/useSpeech";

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
  guidingQuestion?: string | null;
  hints?: string[];
  possibleMisunderstanding?: string | null;
  commonMistakes?: string[];
  hasImage?: boolean;
  imageReadable?: boolean;
  extractedQuestion?: string | null;
}

const STARTER_PROMPTS = [
  "Explain Newton's second law of motion with an example",
  "How does momentum relate to net force F = ma?",
  "Give a Grade 11 numerical example for Newton's second law",
  "Show in नेपाली: न्युटनको दोस्रो नियम बुझाइदिनुहोस्",
];

export function TutorWorkspacePage() {
  const { student } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [documents, setDocuments] = useState<CurriculumDocument[]>([]);
  const [weakTopics, setWeakTopics] = useState<TopicProgressItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    searchParams.get("conversationId"),
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    searchParams.get("subjectId") ?? "",
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    searchParams.get("topicId") ?? "",
  );
  const [mode, setMode] = useState<TutoringMode>(
    searchParams.get("mode") === "solve" ? "solve" : "learn",
  );
  const [language, setLanguage] = useState<PreferredLanguage>(
    student?.preferred_language ?? "en",
  );

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState(searchParams.get("prompt") ?? "");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [contextOpen, setContextOpen] = useState(true);
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedHints, setExpandedHints] = useState<Record<string, boolean>>({});
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [useHistory, setUseHistory] = useState(true);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setDraft((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
    showToast("Voice captured — review or press Send.", "info");
  }, [showToast]);

  const handleVoiceError = useCallback((msg: string) => {
    showToast(msg, "error");
  }, [showToast]);

  const voice = useVoiceInput({
    language,
    onTranscript: handleVoiceTranscript,
    onError: handleVoiceError,
  });
  const readAloud = useReadAloud();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (student?.preferred_language) {
      setLanguage(student.preferred_language);
    }
  }, [student?.preferred_language]);

  const refreshConversations = useCallback(async () => {
    try {
      const list = await tutorApi.listConversations({ limit: 25 });
      setConversations(list);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    if (!student) return;
    let active = true;
    Promise.all([
      curriculumApi.subjects({ grade_id: student.grade_id, stream: student.stream }),
      progressApi.weaknesses(),
      tutorApi.listConversations({ limit: 25 }),
    ])
      .then(([subjs, weak, convs]) => {
        if (!active) return;
        setSubjects(subjs);
        setWeakTopics(weak.weak_topics);
        setConversations(convs);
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

  useEffect(() => {
    if (!student || !selectedSubjectId) {
      setTopics([]);
      setDocuments([]);
      return;
    }
    let active = true;
    Promise.all([
      curriculumApi.topics({ subject_id: selectedSubjectId }),
      curriculumApi.documents({ grade_id: student.grade_id, subject_id: selectedSubjectId }),
    ])
      .then(([tList, dList]) => {
        if (!active) return;
        setTopics(tList);
        setDocuments(dList);
      })
      .catch(() => {
        if (active) {
          setTopics([]);
          setDocuments([]);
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
      setLanguage(detail.language);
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
          hasImage: m.has_image,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversation.");
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    const initialConv = searchParams.get("conversationId");
    if (initialConv) {
      void loadConversation(initialConv);
    }
    // Only hydrate on mount if URL requested a specific conversation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  const refreshDocuments = useCallback(async () => {
    if (!student || !selectedSubjectId) {
      setDocuments([]);
      return;
    }
    try {
      const dList = await curriculumApi.documents({
        grade_id: student.grade_id,
        subject_id: selectedSubjectId,
      });
      setDocuments(dList);
    } catch {
      // Non-blocking
    }
  }, [student, selectedSubjectId]);

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
    setSelectedImage(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("conversationId");
    setSearchParams(next, { replace: true });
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

  const handleSend = async (e?: FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const messageText = (overrideText ?? draft).trim();
    if ((!messageText && !selectedImage) || sending) return;

    setSending(true);
    setError(null);

    if (selectedImage) {
      const fileToSend = selectedImage;
      const tempUserId = `u-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: tempUserId,
          role: "user",
          content: messageText || `Uploaded image: ${fileToSend.name}`,
          mode,
          language,
          hasImage: true,
        },
      ]);
      setDraft("");
      clearImage();

      try {
        const resp = await tutorApi.sendImage({
          image: fileToSend,
          note: messageText || undefined,
          mode,
          language,
          subject_id: selectedSubjectId || null,
          topic_id: selectedTopicId || null,
          conversation_id: activeConversationId,
        });
        if (resp.conversation_id) {
          setActiveConversationId(resp.conversation_id);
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
            guidingQuestion: resp.guiding_question,
            hints: resp.hints,
            commonMistakes: resp.common_mistakes,
            imageReadable: resp.image_readable,
            extractedQuestion: resp.extracted_question,
          },
        ]);
        await refreshConversations();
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
        mode,
        language,
      },
    ]);
    setDraft("");

    try {
      const resp = await tutorApi.chat({
        message: messageText,
        mode,
        language,
        subject_id: selectedSubjectId || null,
        topic_id: selectedTopicId || null,
        conversation_id: activeConversationId,
        use_history: useHistory,
      });
      setActiveConversationId(resp.conversation_id);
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
          guidingQuestion: resp.guiding_question,
          hints: resp.hints,
          possibleMisunderstanding: resp.possible_misunderstanding,
          commonMistakes: resp.common_mistakes,
        },
      ]);
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tutor request failed.");
    } finally {
      setSending(false);
    }
  };

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-background overflow-hidden">
      {/* LEFT: Conversation History */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-outline-variant bg-surface">
        <div className="p-3 border-b border-outline-variant">
          <button
            type="button"
            onClick={handleNewConversation}
            className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-primary text-on-primary px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors"
          >
            <MessageSquarePlus className="w-4 h-4" />
            New conversation
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-on-surface-variant p-3 text-center">
              Your saved tutoring sessions will appear here.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void loadConversation(conv.id)}
                  className={`w-full text-left rounded-DEFAULT px-3 py-2.5 transition-colors ${
                    isActive
                      ? "bg-primary-subtle text-primary"
                      : "hover:bg-surface-container text-on-surface"
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{conv.title}</div>
                  <div className="text-[11px] text-on-surface-variant mt-0.5 capitalize">
                    {conv.mode} Mode · {conv.language}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* CENTER: Main Tutoring Conversation */}
      <section className="flex flex-1 flex-col min-w-0 bg-background">
        {/* Mode & Curriculum Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface border-b border-outline-variant">
          <div className="flex flex-wrap items-center gap-2">
            {/* Learn vs Solve Toggle */}
            <div className="inline-flex rounded-DEFAULT bg-surface-container p-0.5">
              <button
                type="button"
                onClick={() => setMode("learn")}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-semibold transition-colors ${
                  mode === "learn"
                    ? "bg-accent text-white shadow-subtle"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Learn Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("solve")}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-semibold transition-colors ${
                  mode === "solve"
                    ? "bg-primary text-on-primary shadow-subtle"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Solve Mode
              </button>
            </div>

            <select
              aria-label="Subject"
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedTopicId("");
              }}
              className="rounded-DEFAULT border border-outline-variant bg-surface px-2.5 py-1 text-xs font-medium text-on-surface focus:border-secondary focus:ring-secondary"
            >
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Topic"
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="hidden sm:block rounded-DEFAULT border border-outline-variant bg-surface px-2.5 py-1 text-xs font-medium text-on-surface max-w-[200px] focus:border-secondary focus:ring-secondary"
            >
              <option value="">Any topic</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Tutor response language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
              className="rounded-DEFAULT border border-outline-variant bg-surface px-2.5 py-1 text-xs font-medium text-on-surface focus:border-secondary focus:ring-secondary"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUseHistory((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-DEFAULT border px-2.5 py-1 text-xs font-medium transition-colors ${
                useHistory
                  ? "border-primary/40 bg-primary-subtle text-primary"
                  : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface"
              }`}
              title={
                useHistory
                  ? "Memory ON: previous messages are sent as optional context"
                  : "Memory OFF: each question is answered fresh with no prior chat context"
              }
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">
                {useHistory ? "Memory: On" : "Memory: Off"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFormulasOpen(true)}
              className="inline-flex items-center gap-1 rounded-DEFAULT border border-outline-variant bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
              title="Open NEB Quick Formula Sheet"
            >
              <BookOpenText className="w-3.5 h-3.5 text-accent" />
              <span className="hidden md:inline">Formulas</span>
            </button>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-DEFAULT border border-outline-variant bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
              title="Upload chapter PDF or notes into RAG"
            >
              <FileUp className="w-3.5 h-3.5 text-primary" />
              <span className="hidden md:inline">Upload PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setContextOpen((v) => !v)}
              className="hidden xl:inline-flex items-center gap-1 rounded-DEFAULT px-2 py-1 text-xs font-medium text-on-surface-variant hover:bg-surface-container"
              title="Toggle learning context panel"
            >
              {contextOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {loadingConv ? (
              <div className="flex items-center justify-center py-12 gap-2 text-on-surface-variant text-sm">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="py-10 text-center space-y-4">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-accent-subtle border border-accent/20 text-accent mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-on-surface">
                    Ask Gyaana anything in {activeSubject?.name ?? "your syllabus"}
                  </h2>
                  <p className="text-sm text-on-surface-variant mt-1 max-w-md mx-auto">
                    {mode === "learn"
                      ? "Learn Mode guides you step by step with intuition, Nepali examples, and hints before revealing the full answer."
                      : "Solve Mode provides complete formulas, intermediate calculations, verification, and common exam mistakes."}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {STARTER_PROMPTS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void handleSend(undefined, starter)}
                      className="rounded-full border border-outline-variant bg-surface px-3.5 py-2 text-xs font-medium text-on-surface hover:border-secondary hover:text-primary transition-colors"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, msgIdx) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-lg rounded-tr-sm bg-primary text-on-primary px-4 py-3 text-sm">
                      {msg.hasImage && (
                        <div className="inline-flex items-center gap-1 text-[11px] bg-on-primary/15 rounded-full px-2 py-0.5 mb-1.5">
                          <ImagePlus className="w-3 h-3" />
                          Question photo attached
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-[92%] rounded-lg rounded-tl-sm bg-surface border border-outline-variant p-4 sm:p-5 space-y-3 shadow-subtle">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/60">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              msg.mode === "learn"
                                ? "bg-accent-container text-on-accent-container"
                                : "bg-primary-container text-on-primary-container"
                            }`}
                          >
                            {msg.mode === "learn" ? "Learn Mode" : "Solve Mode"}
                          </span>
                          {msg.curriculumGrounded && (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium bg-success-container/70 text-on-success-container">
                              <BookMarked className="w-3 h-3" />
                              Grounded
                            </span>
                          )}
                          {msg.imageReadable === false && (
                            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium bg-warning-container text-on-warning-container">
                              <AlertTriangle className="w-3 h-3" />
                              Image unreadable
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {msg.providerMode && (
                            <span className="text-[11px] font-mono text-on-surface-variant mr-1">
                              {msg.providerMode === "mock" ? "mock" : "gemini"}
                            </span>
                          )}
                          {readAloud.supported && (
                            <button
                              type="button"
                              onClick={() => readAloud.speak(msg.id, msg.content, msg.language)}
                              className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] transition-colors ${
                                readAloud.speakingId === msg.id
                                  ? "bg-accent-subtle text-accent"
                                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                              }`}
                              title={
                                readAloud.speakingId === msg.id
                                  ? "Stop reading aloud"
                                  : "Read explanation aloud"
                              }
                              aria-label={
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
                            className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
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
                        <div className="rounded-DEFAULT bg-surface-container-low border border-outline-variant px-3 py-2 text-xs">
                          <span className="font-semibold text-on-surface">
                            Interpreted question:{" "}
                          </span>
                          <InlineMathText
                            text={msg.extractedQuestion}
                            className="text-on-surface-variant"
                          />
                        </div>
                      )}

                      <FormattedContent text={msg.content} className="text-on-surface" />

                      {msg.guidingQuestion && (
                        <div className="rounded-DEFAULT border border-accent/30 bg-accent-subtle px-3.5 py-2.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-accent mb-1">
                            Try answering this next
                          </div>
                          <div className="text-sm text-on-accent-container font-medium">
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
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                          >
                            <Lightbulb className="w-3.5 h-3.5" />
                            {expandedHints[msg.id]
                              ? "Hide progressive hints"
                              : `Show ${msg.hints.length} hint(s)`}
                          </button>
                          {expandedHints[msg.id] && (
                            <ul className="mt-2 space-y-1.5 pl-4 list-disc text-xs text-on-surface-variant">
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
                        <div className="rounded-DEFAULT bg-warning-container/60 text-on-warning-container px-3 py-2 text-xs">
                          <span className="font-semibold">Quick check: </span>
                          <InlineMathText text={msg.possibleMisunderstanding} />
                        </div>
                      )}

                      {msg.commonMistakes && msg.commonMistakes.length > 0 && (
                        <div className="rounded-DEFAULT bg-surface-container-low border border-outline-variant px-3 py-2">
                          <div className="text-[11px] font-semibold text-on-surface-variant mb-1">
                            Common exam mistakes to avoid
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-xs text-on-surface-variant">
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
                              className="inline-flex items-center gap-1 rounded-sm bg-surface-container border border-outline-variant px-2 py-0.5 text-[11px] text-on-surface-variant"
                              title={src.section_title ?? src.source_filename}
                            >
                              <FileText className="w-3 h-3" />
                              {src.section_title || src.document_title}
                              {src.page_number ? ` · p.${src.page_number}` : ""}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Quick contextual follow-ups on the latest assistant message */}
                      {msgIdx === messages.length - 1 && !sending && (
                        <div className="pt-2 border-t border-outline-variant/60 flex flex-wrap gap-1.5 print:hidden">
                          {[
                            {
                              label: "Explain more simply",
                              prompt: "Explain that more simply with a step-by-step analogy.",
                            },
                            {
                              label: "Show in नेपाली",
                              prompt: "यो उत्तर नेपालीमा सजिलो गरी बुझाइदिनुहोस्।",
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
                                void handleSend(undefined, chip.prompt);
                              }}
                              className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1 text-[11px] font-medium text-on-surface-variant hover:border-secondary hover:text-primary transition-colors"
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
              <div className="flex items-center gap-2 text-sm text-on-surface-variant">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                Gyaana is thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Message Composer */}
        <div className="border-t border-outline-variant bg-surface px-4 py-3">
          <div className="mx-auto max-w-3xl space-y-2">
            {error && (
              <div className="rounded-DEFAULT bg-error-container text-on-error-container px-3 py-2 text-xs">
                {error}
              </div>
            )}

            {imagePreviewUrl && selectedImage && (
              <div className="inline-flex items-center gap-2 rounded-DEFAULT border border-outline-variant bg-surface-container-low p-1.5 pr-2.5">
                <img
                  src={imagePreviewUrl}
                  alt="Selected question"
                  className="h-10 w-10 rounded-sm object-cover"
                />
                <div className="text-xs">
                  <div className="font-medium text-on-surface truncate max-w-[180px]">
                    {selectedImage.name}
                  </div>
                  <div className="text-[11px] text-on-surface-variant tabular-nums">
                    {(selectedImage.size / 1024).toFixed(0)} KB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearImage}
                  className="p-1 text-on-surface-variant hover:text-error"
                  aria-label="Remove image"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={(e) => void handleSend(e)} className="flex items-end gap-2">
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
                className="shrink-0 p-2.5 rounded-DEFAULT border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                title="Upload question photo (JPEG, PNG, WebP)"
                aria-label="Upload question photo"
              >
                <ImagePlus className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={voice.toggleListening}
                disabled={!voice.supported}
                className={`shrink-0 p-2.5 rounded-DEFAULT border transition-colors disabled:opacity-40 ${
                  voice.listening
                    ? "border-error bg-error-container text-on-error-container animate-pulse"
                    : "border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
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
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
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
                    ? "Optional note about the uploaded question photo..."
                    : mode === "learn"
                      ? "Ask a concept question in English, नेपाली, or mixed..."
                      : "Paste a problem to solve step by step..."
                }
                className="flex-1 resize-none rounded-DEFAULT border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
              />

              <button
                type="submit"
                disabled={sending || (!draft.trim() && !selectedImage)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-DEFAULT bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-secondary disabled:opacity-50 transition-colors"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* RIGHT: Collapsible Learning Context Panel */}
      {contextOpen && (
        <aside className="hidden xl:flex w-72 shrink-0 flex-col border-l border-outline-variant bg-surface p-4 space-y-5 overflow-y-auto">
          <div>
            <h2 className="text-sm font-semibold text-on-surface mb-2">Learning context</h2>
            <div className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Grade</span>
                <span className="font-medium text-on-surface">{student?.grade_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Stream</span>
                <span className="font-medium text-on-surface capitalize">
                  {student?.stream}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Level</span>
                <span className="font-medium text-on-surface capitalize">
                  {student?.learning_level}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant mb-2">
              Topics needing practice
            </h3>
            {weakTopics.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                No priority focus topics detected yet. Complete a quiz to personalize this list.
              </p>
            ) : (
              <div className="space-y-2">
                {weakTopics.map((wt) => (
                  <button
                    key={wt.topic_id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectId(wt.subject_id);
                      setSelectedTopicId(wt.topic_id);
                      setMode("learn");
                      setDraft(`Help me strengthen my understanding of ${wt.topic_title}.`);
                    }}
                    className="w-full text-left rounded-DEFAULT border border-error/25 bg-error-container/40 px-3 py-2 hover:bg-error-container/70 transition-colors"
                  >
                    <div className="text-xs font-semibold text-on-error-container">
                      {wt.topic_title}
                    </div>
                    <div className="text-[11px] text-on-error-container/80 tabular-nums">
                      {wt.accuracy_percentage.toFixed(0)}% across {wt.attempts_count} attempts
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Chapter resources
              </h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <FileUp className="w-3 h-3" />
                Upload
              </button>
            </div>
            {documents.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                No ingested notes for this subject yet. Upload a PDF or Markdown note to ground answers with citations.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-2.5"
                  >
                    <div className="text-xs font-medium text-on-surface leading-snug">
                      {doc.title}
                    </div>
                    <div className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
                      {doc.total_chunks} chunks · {doc.source_type}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-DEFAULT border border-dashed border-primary/50 bg-primary-subtle/60 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-subtle transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              Upload PDF / Notes
            </button>
          </div>
        </aside>
      )}

      {uploadModalOpen && (
        <UploadResourceModal
          subjects={subjects}
          defaultSubjectId={selectedSubjectId}
          onClose={() => setUploadModalOpen(false)}
          onUploaded={(uploadedSubjId) => {
            if (uploadedSubjId && uploadedSubjId !== selectedSubjectId) {
              setSelectedSubjectId(uploadedSubjId);
            } else {
              void refreshDocuments();
            }
          }}
        />
      )}

      {formulasOpen && (
        <FormulaSheetDrawer
          initialSubject={activeSubject?.code.startsWith("MATH") ? "math" : "physics"}
          onClose={() => setFormulasOpen(false)}
          onAskFormula={(prompt) => {
            setMode("learn");
            void handleSend(undefined, prompt);
          }}
        />
      )}
    </div>
  );
}
