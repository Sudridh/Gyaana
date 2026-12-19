import { useEffect, useState, type FormEvent } from "react";
import { X, Loader2 } from "lucide-react";
import { curriculumApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type AcademicStream,
  type LearningLevel,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { useAuth } from "../context/AuthContext";

export function ProfileModal({ onClose }: { onClose: () => void }) {
  const { student, grades, updateStudentProfile } = useAuth();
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-background/40 p-4">
      <div className="w-full max-w-xl rounded-lg bg-surface border border-outline-variant shadow-subtle overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant">
          <div>
            <h2 className="text-lg font-semibold text-on-surface">Student profile</h2>
            <p className="text-xs text-on-surface-variant">
              Personalizes Gyaana's explanations, quizzes, and recommendations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
            aria-label="Close profile dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-DEFAULT bg-error-container text-on-error-container px-3 py-2 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1">
              Display name
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-on-surface mb-1">Grade</label>
              <select
                value={gradeId}
                onChange={(e) => setGradeId(e.target.value)}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
              >
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-on-surface mb-1">
                Academic stream
              </label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value as AcademicStream)}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm capitalize text-on-surface focus:border-secondary focus:ring-secondary"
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
              <label className="block text-sm font-medium text-on-surface mb-1">
                Preferred language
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

            <div>
              <label className="block text-sm font-medium text-on-surface mb-1">
                Current learning level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as LearningLevel)}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm capitalize text-on-surface focus:border-secondary focus:ring-secondary"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">
              Enrolled subjects
            </label>
            <div className="flex flex-wrap gap-2">
              {availableSubjects.length === 0 ? (
                <p className="text-xs text-on-surface-variant">
                  No subjects available for this grade and stream yet.
                </p>
              ) : (
                availableSubjects.map((subj) => {
                  const selected = selectedSubjectIds.includes(subj.id);
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => toggleSubject(subj.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        selected
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container"
                      }`}
                    >
                      {subj.name}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1">
              Academic goals (one per line)
            </label>
            <textarea
              rows={3}
              value={goalsText}
              onChange={(e) => setGoalsText(e.target.value)}
              placeholder="Score A+ in NEB Grade 11 Physics"
              className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-secondary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-DEFAULT text-sm font-medium text-on-surface-variant hover:bg-surface-container transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-DEFAULT text-sm font-medium bg-primary text-on-primary hover:bg-secondary disabled:opacity-60 transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
