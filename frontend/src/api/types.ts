export type AcademicStream =
  | "general"
  | "science"
  | "management"
  | "humanities"
  | "education"
  | "law";

export type PreferredLanguage = "en" | "ne" | "ne_roman" | "mixed";

export type LearningLevel = "beginner" | "intermediate" | "advanced";

export type TutoringMode = "learn" | "solve";

export type DifficultyLevel = "easy" | "medium" | "hard";

export type QuestionType =
  | "mcq"
  | "short_answer"
  | "numerical"
  | "conceptual"
  | "exam_oriented";

export type ExamMode =
  | "practice"
  | "old_is_gold_sprint"
  | "neb_mini_board"
  | "see_model_set";

export type PyqPatternFocus =
  | "mixed"
  | "derivations_and_laws"
  | "numerical_heavy"
  | "conceptual_traps";

export interface ExamSectionSpec {
  group_code: string;
  group_label: string;
  title: string;
  question_count: number;
  marks_per_question: number;
  section_total_marks: number;
  question_type: QuestionType;
  pattern_guidance: string;
}

export interface ExamBlueprint {
  mode: ExamMode;
  name: string;
  short_label: string;
  badge: string;
  description: string;
  target_grades: string;
  duration_minutes: number;
  full_marks: number;
  pass_marks: number;
  pass_percentage: number;
  total_questions: number;
  sections: ExamSectionSpec[];
}

export interface RubricItem {
  criterion: string;
  points: number;
  keywords?: string[];
}

export type MasteryStatus =
  | "insufficient_data"
  | "weak"
  | "developing"
  | "proficient"
  | "strong";

export type Priority = "high" | "medium" | "low";

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown> | unknown[] | null;
    request_id?: string | null;
  };
}

export interface HealthResponse {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  database_connected: boolean;
  ai_provider: string;
  auth_mode: string;
}

export interface AuthUser {
  user_id: string;
  email: string | null;
  full_name: string | null;
  auth_provider: string;
  role: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface Grade {
  id: string;
  code: string;
  name: string;
  grade_number: number;
  description: string | null;
  available_streams: AcademicStream[];
  is_active: boolean;
}

export interface Subject {
  id: string;
  grade_id: string;
  code: string;
  name: string;
  stream: AcademicStream;
  description: string | null;
  is_compulsory: boolean;
}

export interface Chapter {
  id: string;
  subject_id: string;
  chapter_number: number;
  title: string;
  description: string | null;
}

export interface LearningObjective {
  id: string;
  topic_id: string;
  code: string;
  statement: string;
  bloom_level: string;
}

export interface Topic {
  id: string;
  chapter_id: string;
  slug: string;
  title: string;
  description: string | null;
  display_order: number;
  prerequisite_topic_ids: string[];
  learning_objectives: LearningObjective[];
}

export interface CurriculumDocument {
  id: string;
  title: string;
  source_filename: string;
  source_type: string;
  license_note: string | null;
  grade_id: string | null;
  subject_id: string | null;
  stream: string | null;
  language: string;
  total_chunks: number;
}

export interface DocumentUploadResponse {
  document: CurriculumDocument;
  chunks_created: number;
  skipped_duplicate: boolean;
  embedding_model: string;
  provider_mode: string;
}

export interface KnowledgeChunkPreview {
  id: string;
  chunk_index: number;
  section_title: string | null;
  page_number: number | null;
  content: string;
  token_count: number;
}

export interface DocumentChunksResponse {
  document: CurriculumDocument;
  chunks: KnowledgeChunkPreview[];
}

export type RoadmapStatus = "not_started" | "in_progress" | "revised" | "mastered";

export interface ExamSectionSlot {
  group_label: string;
  title: string;
  question_count: number;
  marks_each: number;
  total_marks: number;
  recommended_minutes: number;
}

export interface PhaseWindow {
  phase_number: number;
  title: string;
  subtitle: string;
  day_start: number;
  day_end: number;
  focus_badge: string;
}

export interface RoadmapUnit {
  unit_slug: string;
  subject_code: string;
  title: string;
  phase: number;
  marks_weight: number;
  teaching_hours: number;
  priority_tier: "high_yield" | "core" | "quick_win" | string;
  paper_slots: string;
  chapters: string[];
  must_know_focus: string[];
  examiner_traps: string[];
  visual_lab_available: boolean;
  tutor_prompt_seed: string;
  subject_id: string | null;
  status: RoadmapStatus;
  confidence_level: number;
  notes: string | null;
  quiz_accuracy: number | null;
  quiz_attempts: number;
  is_weak_in_quizzes: boolean;
  effective_mastery_pct: number;
  roi_score: number;
  updated_at: string | null;
}

export interface SubjectTabSummary {
  subject_code: string;
  subject_name: string;
  subject_id: string | null;
  theory_full_marks: number;
  practical_full_marks: number;
  theory_pass_marks: number;
  exam_duration_minutes: number;
  readiness_pct: number;
  estimated_theory_marks: number;
  units_mastered: number;
  total_units: number;
}

export interface HighestRoiAction {
  subject_code: string;
  subject_name: string;
  subject_id: string | null;
  unit_slug: string;
  unit_title: string;
  marks_weight: number;
  roi_score: number;
  reason: string;
  tutor_prompt_seed: string;
  visual_lab_available: boolean;
}

export interface ActiveSubjectRoadmap {
  subject_code: string;
  subject_name: string;
  subject_id: string | null;
  board_exam_name: string;
  theory_full_marks: number;
  practical_full_marks: number;
  theory_pass_marks: number;
  exam_duration_minutes: number;
  exam_hall_tip: string;
  paper_groups: ExamSectionSlot[];
  readiness_pct: number;
  estimated_theory_marks: number;
  pass_safe: boolean;
  units: RoadmapUnit[];
}

export interface RoadmapResponse {
  grade_number: number;
  student_grade_number: number;
  is_preview_grade: boolean;
  supported_grades: number[];
  days_left: number;
  overall_readiness_pct: number;
  total_units_mastered: number;
  total_units: number;
  phases: PhaseWindow[];
  highest_roi_next: HighestRoiAction | null;
  subjects: SubjectTabSummary[];
  active_subject: ActiveSubjectRoadmap;
}

export interface RoadmapUnitUpdateResponse {
  unit: RoadmapUnit;
  subject_readiness_pct: number;
  subject_estimated_marks: number;
  overall_readiness_pct: number;
}

export interface RoadmapStrategyResponse {
  grade_number: number;
  subject_code: string;
  subject_name: string;
  days_left: number;
  language: PreferredLanguage;
  strategy_markdown: string;
  priority_units: string[];
  provider_mode: string;
  model_name: string;
}

export interface StudentSubjectSummary {
  id: string;
  code: string;
  name: string;
  stream: AcademicStream;
  is_compulsory: boolean;
}

export interface StudentProfile {
  id: string;
  auth_user_id: string;
  display_name: string;
  grade_id: string;
  grade_number: number;
  grade_name: string;
  stream: AcademicStream;
  preferred_language: PreferredLanguage;
  learning_level: LearningLevel;
  academic_goals: string[];
  subjects: StudentSubjectSummary[];
  created_at: string;
  updated_at: string;
}

export interface StudentCreateRequest {
  display_name: string;
  grade_id: string;
  stream: AcademicStream;
  subject_ids: string[];
  preferred_language: PreferredLanguage;
  learning_level: LearningLevel;
  academic_goals: string[];
}

export interface StudentUpdateRequest {
  display_name?: string;
  grade_id?: string;
  stream?: AcademicStream;
  subject_ids?: string[];
  preferred_language?: PreferredLanguage;
  learning_level?: LearningLevel;
  academic_goals?: string[];
}

export interface Citation {
  chunk_id: string;
  document_title: string;
  source_filename: string;
  source_type: string;
  section_title: string | null;
  page_number: number | null;
  language: string;
  similarity: number;
}

export interface VisualReference {
  title: string;
  image_url: string;
  page_url: string;
  caption: string;
  source_name: string;
}

export interface WebSource {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface TutorChatRequest {
  message: string;
  mode: TutoringMode;
  language?: PreferredLanguage;
  subject_id?: string | null;
  topic_id?: string | null;
  conversation_id?: string | null;
  use_history?: boolean;
}

export interface TutorChatResponse {
  conversation_id: string;
  message_id: string;
  mode: TutoringMode;
  language: PreferredLanguage;
  answer: string;
  detected_concepts: string[];
  guiding_question: string | null;
  hints: string[];
  possible_misunderstanding: string | null;
  common_mistakes: string[];
  curriculum_grounded: boolean;
  grounding_note: string;
  sources: Citation[];
  visual_references?: VisualReference[];
  web_sources?: WebSource[];
  provider_mode: string;
  model_name: string;
}

export type ImageTaskType = "question" | "check_work";

export interface StepMarkItem {
  step_label: string;
  awarded: number;
  max_marks: number;
  status: "full" | "partial" | "zero" | string;
  comment: string;
}

export interface WorkCheckFeedback {
  student_attempt_summary: string | null;
  verdict: "correct" | "partially_correct" | "incorrect" | "needs_more_work" | string;
  score_awarded: number;
  max_marks: number;
  first_error_line: string | null;
  error_type: string | null;
  step_marks: StepMarkItem[];
  what_you_did_right: string[];
}

export interface TutorImageResponse {
  conversation_id: string | null;
  message_id: string | null;
  task_type?: ImageTaskType;
  image_readable: boolean;
  clarity_issue: string | null;
  extracted_question: string | null;
  detected_subject: string | null;
  mode: TutoringMode;
  language: PreferredLanguage;
  answer: string;
  detected_concepts: string[];
  guiding_question: string | null;
  hints: string[];
  common_mistakes: string[];
  work_check?: WorkCheckFeedback | null;
  curriculum_grounded: boolean;
  grounding_note: string;
  sources: Citation[];
  visual_references?: VisualReference[];
  web_sources?: WebSource[];
  image_metadata: Record<string, unknown>;
  provider_mode: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: TutoringMode;
  language: PreferredLanguage;
  curriculum_grounded: boolean;
  provider_mode: string | null;
  citations_json: Citation[];
  visual_references_json?: VisualReference[];
  web_sources_json?: WebSource[];
  has_image: boolean;
  image_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  title: string;
  mode: TutoringMode;
  language: PreferredLanguage;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ConversationMessage[];
}

export interface AnswerOption {
  label: string;
  text: string;
}

export interface QuestionItem {
  id: string;
  topic_id: string | null;
  order_index: number;
  question_type: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  topic_name: string;
  given_values: Record<string, unknown> | null;
  expected_unit: string | null;
  max_points: number;
  section_group?: string | null;
  pyq_pattern_tag?: string | null;
  options: AnswerOption[];
  // Present only after submission
  expected_answer?: string;
  explanation?: string;
  marking_rubric?: RubricItem[] | null;
  submitted_answer?: string | null;
  is_correct?: boolean | null;
  score_awarded?: number | null;
  evaluation_method?: string | null;
  feedback?: string | null;
}

export interface BreakdownEntry {
  name: string;
  attempts: number;
  correct: number;
  score: number;
  max_score: number;
  accuracy_percentage: number;
}

export interface AssessmentResult {
  id: string;
  assessment_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  correct_count: number;
  total_questions: number;
  topic_breakdown: BreakdownEntry[];
  difficulty_breakdown: BreakdownEntry[];
  section_breakdown?: BreakdownEntry[];
  neb_grade?: string | null;
  neb_gpa?: number | null;
  neb_grade_label?: string | null;
  summary_feedback: string;
  created_at: string;
}

export interface AssessmentResponse {
  id: string;
  subject_id: string;
  chapter_id: string | null;
  topic_id: string | null;
  title: string;
  difficulty: DifficultyLevel;
  status: "generated" | "submitted";
  language: PreferredLanguage;
  question_count: number;
  provider_mode: string;
  curriculum_grounded: boolean;
  exam_mode?: ExamMode;
  time_limit_minutes?: number | null;
  created_at: string;
  submitted_at: string | null;
  questions: QuestionItem[];
  result: AssessmentResult | null;
}

export interface AssessmentGenerateRequest {
  subject_id: string;
  chapter_id?: string | null;
  topic_id?: string | null;
  difficulty: DifficultyLevel;
  question_count: number;
  question_types: QuestionType[];
  language?: PreferredLanguage;
  title?: string | null;
  exam_mode?: ExamMode;
  pyq_pattern_focus?: PyqPatternFocus;
}

export interface AssessmentAnswerSubmission {
  question_id: string;
  answer: string;
  time_taken_seconds?: number;
}

export interface AssessmentHistoryItem {
  id: string;
  subject_id: string;
  chapter_id: string | null;
  topic_id: string | null;
  title: string;
  difficulty: DifficultyLevel;
  status: "generated" | "submitted";
  question_count: number;
  exam_mode?: ExamMode;
  time_limit_minutes?: number | null;
  percentage: number | null;
  total_score: number | null;
  max_score: number | null;
  created_at: string;
  submitted_at: string | null;
}

export interface ProgressTimelinePoint {
  assessment_id: string;
  title: string;
  percentage: number;
  submitted_at: string;
}

export interface SubjectProgressItem {
  subject_id: string;
  subject_name: string;
  subject_code: string;
  assessments_completed: number;
  questions_attempted: number;
  correct_count: number;
  total_score: number;
  max_score: number;
  accuracy_percentage: number;
}

export interface TopicProgressItem {
  topic_id: string;
  topic_title: string;
  subject_id: string;
  subject_name: string;
  attempts_count: number;
  correct_count: number;
  total_score: number;
  max_score: number;
  accuracy_percentage: number;
  mastery_status: MasteryStatus;
  trend: string;
  difficulty_stats: Record<
    string,
    { attempts: number; correct: number; accuracy_percentage: number }
  >;
  mistake_patterns: Array<{ pattern: string; count: number }>;
  last_assessed_at: string | null;
}

export interface ProgressOverview {
  total_assessments_completed: number;
  total_questions_attempted: number;
  overall_accuracy_percentage: number | null;
  has_sufficient_data: boolean;
  weak_topics: TopicProgressItem[];
  strong_topics: TopicProgressItem[];
  recent_assessments: ProgressTimelinePoint[];
  recommendations_pending: number;
}

export interface WeaknessesResponse {
  weak_topics: TopicProgressItem[];
  developing_topics: TopicProgressItem[];
  insufficient_data_topics: TopicProgressItem[];
  note: string;
}

export interface Recommendation {
  id: string;
  subject_id: string;
  subject_name: string;
  topic_id: string;
  topic_title: string;
  learning_objective_id: string | null;
  recommendation_type: string;
  priority: Priority;
  priority_score: number;
  reason: string;
  suggested_activity: string;
  target_difficulty: DifficultyLevel;
  status: "pending" | "completed";
  created_at: string;
  completed_at: string | null;
}

export const LANGUAGE_OPTIONS: Array<{
  value: PreferredLanguage;
  label: string;
  shortLabel: string;
}> = [
  { value: "en", label: "English", shortLabel: "EN" },
  { value: "ne", label: "नेपाली", shortLabel: "ने" },
  { value: "ne_roman", label: "Romanized Nepali", shortLabel: "RO" },
  { value: "mixed", label: "Mixed EN/NE", shortLabel: "MX" },
];
