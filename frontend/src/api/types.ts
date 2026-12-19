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
  provider_mode: string;
  model_name: string;
}

export interface TutorImageResponse {
  conversation_id: string | null;
  message_id: string | null;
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
  curriculum_grounded: boolean;
  grounding_note: string;
  sources: Citation[];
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
  options: AnswerOption[];
  // Present only after submission
  expected_answer?: string;
  explanation?: string;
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
