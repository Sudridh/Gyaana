import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  Loader2,
  MessageSquareText,
  Target,
} from "lucide-react";
import { curriculumApi } from "../api/client";
import type { StudentSubjectSummary, Topic, TopicProgressItem } from "../api/types";
import { MasteryBadge } from "./MasteryBadge";

interface Props {
  subjects: StudentSubjectSummary[];
  topicProgress: TopicProgressItem[];
}

const LEVEL_LABELS = ["Foundations", "Core Concepts", "Applied Mastery", "Advanced"];

function computeDepths(topics: Topic[]): Map<string, number> {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const memo = new Map<string, number>();

  const depthOf = (id: string, visiting = new Set<string>()): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (visiting.has(id)) return 0; // Guard against cycles
    const topic = byId.get(id);
    if (!topic || !topic.prerequisite_topic_ids.length) {
      memo.set(id, 0);
      return 0;
    }
    visiting.add(id);
    let maxParent = -1;
    for (const pid of topic.prerequisite_topic_ids) {
      if (byId.has(pid)) {
        maxParent = Math.max(maxParent, depthOf(pid, visiting));
      }
    }
    visiting.delete(id);
    const result = maxParent + 1;
    memo.set(id, result);
    return result;
  };

  for (const t of topics) {
    depthOf(t.id);
  }
  return memo;
}

export function PrerequisiteMasteryMap({ subjects, topicProgress }: Props) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSubjectId && subjects.length > 0) {
      const phy = subjects.find((s) => s.code.startsWith("PHY")) ?? subjects[0];
      setSelectedSubjectId(phy.id);
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;
    setLoading(true);
    curriculumApi
      .topics({ subject_id: selectedSubjectId })
      .then((list) => {
        if (!active) return;
        setTopics(list);
        setSelectedTopicId((prev) =>
          prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? null,
        );
      })
      .catch(() => {
        if (active) setTopics([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSubjectId]);

  const progressMap = useMemo(
    () => new Map(topicProgress.map((tp) => [tp.topic_id, tp])),
    [topicProgress],
  );
  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const columns = useMemo(() => {
    const depths = computeDepths(topics);
    const grouped = new Map<number, Topic[]>();
    for (const t of topics) {
      const d = depths.get(t.id) ?? 0;
      const arr = grouped.get(d) ?? [];
      arr.push(t);
      grouped.set(d, arr);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [topics]);

  const activeTopic = selectedTopicId ? topicById.get(selectedTopicId) : null;
  const activeProg = activeTopic ? progressMap.get(activeTopic.id) : undefined;
  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  if (subjects.length === 0) return null;

  const nodeCardStyle = (topic: Topic, isSelected: boolean): string => {
    const prog = progressMap.get(topic.id);
    const status = prog?.mastery_status;
    let base =
      "border-outline-variant bg-surface-container-low hover:border-secondary/60";
    if (status === "strong") {
      base = "border-success/50 bg-success-container/35 hover:border-success";
    } else if (status === "proficient") {
      base = "border-primary/40 bg-primary-subtle hover:border-primary";
    } else if (status === "developing") {
      base = "border-warning/50 bg-warning-container/40 hover:border-warning";
    } else if (status === "weak") {
      base = "border-error/60 bg-error-container/45 hover:border-error";
    }
    return `${base} ${isSelected ? "ring-2 ring-secondary shadow-subtle" : ""}`;
  };

  const hasPrereqGap = (topic: Topic): boolean => {
    const prog = progressMap.get(topic.id);
    if (!prog || prog.mastery_status !== "weak") return false;
    return topic.prerequisite_topic_ids.some((pid) => {
      const pProg = progressMap.get(pid);
      return !pProg || pProg.mastery_status === "weak" || pProg.mastery_status === "insufficient_data";
    });
  };

  return (
    <section className="rounded-md bg-surface border border-outline-variant p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-primary" />
            <h3 className="text-lg font-semibold text-on-surface">
              Prerequisite Mastery Map
            </h3>
          </div>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Visual dependency graph showing how NEB foundation topics unlock harder concepts. Click any topic to inspect or study.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {subjects.map((subj) => {
            const active = subj.id === selectedSubjectId;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => setSelectedSubjectId(subj.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface text-on-surface-variant border-outline-variant hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                {subj.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-success" /> Strong (≥90%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" /> Proficient (75–89%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-warning" /> Developing (60–74%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-error" /> Needs practice (&lt;60%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-outline/50" /> Not assessed
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10 gap-2 text-sm text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          Loading topic graph...
        </div>
      ) : columns.length === 0 ? (
        <div className="rounded-DEFAULT border border-dashed border-outline-variant bg-surface-container-low p-6 text-center text-sm text-on-surface-variant">
          No syllabus topic graph is seeded yet for {activeSubject?.name ?? "this subject"}.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Dependency Columns */}
          <div className="overflow-x-auto pb-2">
            <div className="flex items-stretch gap-3 min-w-[640px]">
              {columns.map(([depth, group], colIdx) => (
                <div key={depth} className="flex items-center gap-3 flex-1 min-w-[190px]">
                  <div className="flex-1 flex flex-col gap-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant px-1">
                      Stage {depth + 1} · {LEVEL_LABELS[depth] ?? "Applied"}
                    </div>
                    {group.map((topic) => {
                      const prog = progressMap.get(topic.id);
                      const isSelected = topic.id === selectedTopicId;
                      const prereqGap = hasPrereqGap(topic);
                      const prereqNames = topic.prerequisite_topic_ids
                        .map((pid) => topicById.get(pid)?.title)
                        .filter(Boolean);

                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => setSelectedTopicId(topic.id)}
                          className={`w-full text-left rounded-md border p-3.5 transition-all space-y-2 ${nodeCardStyle(
                            topic,
                            isSelected,
                          )}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold text-on-surface leading-snug">
                              {topic.title}
                            </div>
                            <span className="shrink-0 text-xs font-bold tabular-nums text-on-surface">
                              {prog ? `${prog.accuracy_percentage.toFixed(0)}%` : "—"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {prog ? (
                              <MasteryBadge status={prog.mastery_status} />
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-container text-on-surface-variant">
                                Not assessed
                              </span>
                            )}
                            {prereqGap && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-warning-container text-on-warning-container">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Check prereq
                              </span>
                            )}
                          </div>

                          {prereqNames.length > 0 && (
                            <div className="text-[10px] text-on-surface-variant leading-tight">
                              Requires: {prereqNames.join(", ")}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {colIdx < columns.length - 1 && (
                    <ArrowRight className="w-5 h-5 text-outline shrink-0 self-center mt-5" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Selected Node Detail Panel */}
          {activeTopic && (
            <div className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Target className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-sm font-semibold text-on-surface">
                    {activeTopic.title}
                  </span>
                  {activeProg && <MasteryBadge status={activeProg.mastery_status} />}
                  {activeProg && (
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      ({activeProg.correct_count}/{activeProg.attempts_count} correct)
                    </span>
                  )}
                </div>
                {activeTopic.description && (
                  <p className="text-xs text-on-surface-variant">{activeTopic.description}</p>
                )}

                {activeTopic.prerequisite_topic_ids.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-on-surface-variant">
                      Prerequisites:
                    </span>
                    {activeTopic.prerequisite_topic_ids.map((pid) => {
                      const pTopic = topicById.get(pid);
                      const pProg = progressMap.get(pid);
                      if (!pTopic) return null;
                      const ok =
                        pProg?.mastery_status === "strong" ||
                        pProg?.mastery_status === "proficient";
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setSelectedTopicId(pid)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border font-medium ${
                            ok
                              ? "border-success/40 bg-success-container/40 text-on-success-container"
                              : "border-warning/40 bg-warning-container/50 text-on-warning-container"
                          }`}
                        >
                          {ok ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {pTopic.title}
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeTopic.learning_objectives.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-on-surface-variant space-y-0.5">
                    {activeTopic.learning_objectives.map((obj) => (
                      <li key={obj.id}>
                        <span className="font-mono text-[10px] text-primary mr-1">
                          {obj.code}
                        </span>
                        {obj.statement}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <Link
                  to={`/tutor?subjectId=${selectedSubjectId}&topicId=${activeTopic.id}&mode=learn&prompt=${encodeURIComponent(
                    `Help me understand ${activeTopic.title} step by step.`,
                  )}`}
                  className="inline-flex items-center gap-1.5 rounded-DEFAULT border border-accent/40 bg-accent-subtle px-3.5 py-2 text-xs font-semibold text-on-accent-container hover:bg-accent-container/60 transition-colors"
                >
                  <MessageSquareText className="w-3.5 h-3.5 text-accent" />
                  Study in Learn Mode
                </Link>
                <Link
                  to={`/quizzes?subjectId=${selectedSubjectId}&topicId=${activeTopic.id}&difficulty=${
                    activeProg?.mastery_status === "strong"
                      ? "hard"
                      : activeProg?.mastery_status === "weak"
                        ? "easy"
                        : "medium"
                  }`}
                  className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary hover:bg-secondary transition-colors"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Practice quiz
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
