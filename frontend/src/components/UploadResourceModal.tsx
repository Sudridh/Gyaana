import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  Library,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { curriculumApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type CurriculumDocument,
  type KnowledgeChunkPreview,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

interface Props {
  subjects: Subject[];
  defaultSubjectId?: string;
  initialTab?: "library" | "upload";
  onClose: () => void;
  onUploaded: (subjectId: string | null) => void;
  onLibraryChanged?: () => void;
  onAskDocument?: (doc: CurriculumDocument) => void;
}

const ALLOWED_EXTS = [".pdf", ".md", ".markdown", ".txt"];

export function UploadResourceModal({
  subjects,
  defaultSubjectId,
  initialTab = "library",
  onClose,
  onUploaded,
  onLibraryChanged,
  onAskDocument,
}: Props) {
  const { student } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"library" | "upload">(initialTab);
  const [allDocs, setAllDocs] = useState<CurriculumDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  const [highlightedDocId, setHighlightedDocId] = useState<string | null>(null);
  const [highlightReason, setHighlightReason] = useState<"duplicate" | "uploaded" | null>(null);

  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [chunkCache, setChunkCache] = useState<Record<string, KnowledgeChunkPreview[]>>({});
  const [loadingChunkDocId, setLoadingChunkDocId] = useState<string | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? "");
  const [language, setLanguage] = useState<PreferredLanguage>(
    student?.preferred_language ?? "en",
  );
  const [licenseNote, setLicenseNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoadingDocs(true);
    setLibraryError(null);
    try {
      const docs = await curriculumApi.documents(
        student?.grade_id ? { grade_id: student.grade_id } : undefined,
      );
      setAllDocs(docs);
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : "Could not load your Study Library.");
    } finally {
      setLoadingDocs(false);
    }
  }, [student?.grade_id]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const subjectNameById = new Map(subjects.map((s) => [s.id, s.name]));

  const applyFile = (picked: File) => {
    const lower = picked.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
      setUploadError("Please upload a .pdf, .md, or .txt study document.");
      return;
    }
    setUploadError(null);
    setFile(picked);
    if (!title.trim()) {
      setTitle(picked.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) applyFile(picked);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const picked = e.dataTransfer.files?.[0];
    if (picked) applyFile(picked);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadError("Choose a PDF, Markdown, or text file first.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const res = await curriculumApi.uploadDocument({
        file,
        title: title.trim() || undefined,
        subject_id: subjectId || null,
        grade_id: student?.grade_id ?? null,
        stream: student?.stream ?? null,
        language,
        license_note: licenseNote.trim() || undefined,
      });

      await loadLibrary();
      setHighlightedDocId(res.document.id);
      setHighlightReason(res.skipped_duplicate ? "duplicate" : "uploaded");
      setFile(null);
      setTitle("");
      setLicenseNote("");
      setActiveTab("library");
      onUploaded(subjectId || null);

      if (res.skipped_duplicate) {
        showToast("Already in your Study Library — shown below.", "info");
      } else {
        showToast(
          `Indexed ${res.chunks_created} chunk(s) into your Study Library.`,
          "success",
        );
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Document upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleTogglePreview = async (doc: CurriculumDocument) => {
    if (expandedDocId === doc.id) {
      setExpandedDocId(null);
      return;
    }
    setExpandedDocId(doc.id);
    if (chunkCache[doc.id]) return;

    setLoadingChunkDocId(doc.id);
    setLibraryError(null);
    try {
      const resp = await curriculumApi.documentChunks(doc.id, 15);
      setChunkCache((prev) => ({ ...prev, [doc.id]: resp.chunks }));
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : "Could not load document preview.");
    } finally {
      setLoadingChunkDocId(null);
    }
  };

  const handleDelete = async (doc: CurriculumDocument) => {
    setDeletingDocId(doc.id);
    setLibraryError(null);
    try {
      await curriculumApi.deleteDocument(doc.id);
      setAllDocs((prev) => prev.filter((item) => item.id !== doc.id));
      if (expandedDocId === doc.id) setExpandedDocId(null);
      if (highlightedDocId === doc.id) {
        setHighlightedDocId(null);
        setHighlightReason(null);
      }
      setChunkCache((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
      showToast("Removed from Study Library.", "success");
      onLibraryChanged?.();
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : "Could not remove document.");
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleAsk = (doc: CurriculumDocument) => {
    onAskDocument?.(doc);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-3xl bg-surface border border-outline-variant shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-b border-outline-variant/80">
          <div>
            <h2 className="font-display text-base font-extrabold text-on-surface flex items-center gap-2">
              <Library className="w-4 h-4 text-primary" />
              Study Library &amp; PDF Notes
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Uploaded PDFs and NEB notes are indexed so Gyaana can cite them in your answers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
            aria-label="Close Study Library modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="shrink-0 px-6 py-3 bg-surface-container-low/60 border-b border-outline-variant/70">
          <div className="inline-flex rounded-full bg-surface-container p-1 border border-outline-variant/70">
            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeTab === "library"
                  ? "bg-surface text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              My Library ({allDocs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeTab === "upload"
                  ? "bg-surface text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              Upload PDF / Notes
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          {activeTab === "library" ? (
            <div className="space-y-4">
              {libraryError && (
                <div className="rounded-2xl bg-error-container text-on-error-container px-4 py-2.5 text-xs font-medium">
                  {libraryError}
                </div>
              )}

              {loadingDocs ? (
                <div className="flex items-center justify-center py-14 gap-2 text-sm text-on-surface-variant">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  Loading your Study Library...
                </div>
              ) : allDocs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-6 py-12 text-center space-y-3">
                  <Library className="w-8 h-8 text-primary/70 mx-auto" />
                  <div>
                    <p className="text-sm font-bold text-on-surface">
                      No study notes indexed yet
                    </p>
                    <p className="text-xs text-on-surface-variant mt-1">
                      Upload a chapter PDF, Markdown, or text file to preview it and ask Gyaana
                      questions grounded directly in your notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("upload")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-secondary transition-colors cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    Upload your first PDF
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {allDocs.map((doc) => {
                    const isUploaded = doc.source_type === "uploaded_study_note";
                    const isHighlighted = highlightedDocId === doc.id;
                    const isExpanded = expandedDocId === doc.id;
                    const chunks = chunkCache[doc.id];
                    const subjectLabel = doc.subject_id
                      ? (subjectNameById.get(doc.subject_id) ?? "Subject note")
                      : "General";

                    return (
                      <div
                        key={doc.id}
                        className={`rounded-2xl border transition-colors overflow-hidden ${
                          isHighlighted
                            ? "border-primary bg-primary-subtle/25 ring-1 ring-primary/30"
                            : "border-outline-variant/80 bg-surface-container-low/45"
                        }`}
                      >
                        {isHighlighted && (
                          <div className="px-4 py-2 bg-primary-subtle text-primary text-[11px] font-semibold border-b border-primary/20">
                            {highlightReason === "duplicate"
                              ? "Already saved in your Study Library — preview it, ask Gyaana about it, or delete it below."
                              : "Indexed and ready! You can preview excerpts or ask Gyaana about it right away."}
                          </div>
                        )}

                        <div className="p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-on-surface break-words">
                                  {doc.title}
                                </h3>
                                <span
                                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    isUploaded
                                      ? "bg-accent-container text-on-accent-container"
                                      : "bg-primary-container text-on-primary-container"
                                  }`}
                                >
                                  {isUploaded ? "Your Upload" : "NEB Note"}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-on-surface-variant">
                                <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                                  <FileText className="w-3 h-3 shrink-0" />
                                  {doc.source_filename}
                                </span>
                                <span>·</span>
                                <span className="font-semibold text-on-surface/80">
                                  {subjectLabel}
                                </span>
                                <span>·</span>
                                <span className="tabular-nums">{doc.total_chunks} chunks</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {onAskDocument && (
                              <button
                                type="button"
                                onClick={() => handleAsk(doc)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary hover:bg-secondary transition-colors cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                Ask Tutor
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleTogglePreview(doc)}
                              className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              {isExpanded ? "Hide Preview" : "Preview"}
                            </button>
                            {isUploaded && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(doc)}
                                disabled={deletingDocId === doc.id}
                                className="inline-flex items-center gap-1 rounded-full border border-error/25 bg-surface px-3 py-1.5 text-xs font-semibold text-error hover:bg-error-container hover:text-on-error-container disabled:opacity-50 transition-colors ml-auto cursor-pointer"
                              >
                                {deletingDocId === doc.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                                Delete
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-outline-variant/70 bg-surface px-4 py-3">
                            {loadingChunkDocId === doc.id ? (
                              <div className="flex items-center gap-2 py-4 text-xs text-on-surface-variant">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                                Loading extracted text...
                              </div>
                            ) : !chunks || chunks.length === 0 ? (
                              <p className="text-xs text-on-surface-variant py-2">
                                No extracted text chunks available for preview.
                              </p>
                            ) : (
                              <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1">
                                {chunks.map((chunk) => (
                                  <div
                                    key={chunk.id}
                                    className="rounded-xl border border-outline-variant/60 bg-surface-container-low/60 p-3 space-y-1"
                                  >
                                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold text-on-surface-variant">
                                      <span className="rounded-full bg-surface px-2 py-0.5 border border-outline-variant/70 text-on-surface tabular-nums">
                                        {chunk.page_number
                                          ? `Page ${chunk.page_number}`
                                          : `Section ${chunk.chunk_index + 1}`}
                                      </span>
                                      {chunk.section_title && (
                                        <span className="truncate max-w-[320px]">
                                          {chunk.section_title}
                                        </span>
                                      )}
                                      <span className="ml-auto font-normal tabular-nums">
                                        ~{chunk.token_count} tok
                                      </span>
                                    </div>
                                    <p className="text-xs text-on-surface leading-relaxed whitespace-pre-wrap">
                                      {chunk.content}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {uploadError && (
                <div className="rounded-2xl bg-error-container text-on-error-container px-4 py-2.5 text-xs font-medium">
                  {uploadError}
                </div>
              )}

              {/* Drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  dragging
                    ? "border-primary bg-primary-subtle"
                    : file
                      ? "border-accent/50 bg-accent-subtle"
                      : "border-outline-variant bg-surface-container-low hover:border-secondary"
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.md,.markdown,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {file ? (
                  <div className="flex items-center justify-center gap-2.5 text-left">
                    <FileText className="w-6 h-6 text-accent shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-on-surface truncate">
                        {file.name}
                      </div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        {(file.size / 1024).toFixed(1)} KB · Click to replace
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <FileUp className="w-6 h-6 text-primary mx-auto" />
                    <div className="text-xs font-semibold text-on-surface">
                      Drop a PDF, Markdown, or text file here
                    </div>
                    <div className="text-[11px] text-on-surface-variant">
                      Or click to browse (max 10 MB · real page citations preserved)
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Document title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Grade 11 Physics — Rotational Dynamics Notes"
                  className="w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    Subject
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    <option value="">General ({student?.grade_name})</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                    className="w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  Source / permission note (optional)
                </label>
                <input
                  value={licenseNote}
                  onChange={(e) => setLicenseNote(e.target.value)}
                  placeholder="e.g., Teacher class handout / personal notes"
                  className="w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs text-on-surface focus:border-secondary focus:ring-secondary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/70">
                <button
                  type="button"
                  onClick={() => setActiveTab("library")}
                  disabled={uploading}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-on-surface-variant hover:bg-surface-container cursor-pointer"
                >
                  Back to Library
                </button>
                <button
                  type="submit"
                  disabled={uploading || !file}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-bold text-on-primary hover:bg-secondary disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {uploading ? "Parsing & embedding..." : "Upload & index"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
