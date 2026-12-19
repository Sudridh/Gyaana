import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { FileUp, FileText, Loader2, X } from "lucide-react";
import { curriculumApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

interface Props {
  subjects: Subject[];
  defaultSubjectId?: string;
  onClose: () => void;
  onUploaded: (subjectId: string | null) => void;
}

const ALLOWED_EXTS = [".pdf", ".md", ".markdown", ".txt"];

export function UploadResourceModal({
  subjects,
  defaultSubjectId,
  onClose,
  onUploaded,
}: Props) {
  const { student } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? subjects[0]?.id ?? "");
  const [language, setLanguage] = useState<PreferredLanguage>(
    student?.preferred_language ?? "en",
  );
  const [licenseNote, setLicenseNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyFile = (picked: File) => {
    const lower = picked.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
      setError("Please upload a .pdf, .md, or .txt study document.");
      return;
    }
    setError(null);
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
      setError("Choose a PDF, Markdown, or text file first.");
      return;
    }
    setUploading(true);
    setError(null);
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
      if (res.skipped_duplicate) {
        showToast("This document is already indexed in your RAG library.", "info");
      } else {
        showToast(
          `Indexed ${res.chunks_created} chunk(s) using ${res.embedding_model}.`,
          "success",
        );
      }
      onUploaded(subjectId || null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-background/45 p-4">
      <div className="w-full max-w-lg rounded-lg bg-surface border border-outline-variant shadow-subtle overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant">
          <div>
            <h2 className="text-base font-semibold text-on-surface">
              Upload chapter PDF or notes
            </h2>
            <p className="text-xs text-on-surface-variant">
              Parsed with PyMuPDF, chunked, and embedded live for cited RAG answers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            aria-label="Close upload modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-DEFAULT bg-error-container text-on-error-container px-3 py-2 text-xs">
              {error}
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
            className={`cursor-pointer rounded-md border-2 border-dashed p-5 text-center transition-colors ${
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
              className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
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
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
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
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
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
              className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-xs text-on-surface focus:border-secondary focus:ring-secondary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-3.5 py-2 rounded-DEFAULT text-xs font-medium text-on-surface-variant hover:bg-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-2 rounded-DEFAULT bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-secondary disabled:opacity-60 transition-colors"
            >
              {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {uploading ? "Parsing & embedding..." : "Upload & index for RAG"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
