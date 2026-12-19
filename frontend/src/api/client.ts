import type {
  ApiErrorEnvelope,
  AssessmentAnswerSubmission,
  AssessmentGenerateRequest,
  AssessmentHistoryItem,
  AssessmentResponse,
  AuthUser,
  Chapter,
  ConversationDetail,
  ConversationSummary,
  CurriculumDocument,
  DocumentChunksResponse,
  DocumentUploadResponse,
  ExamBlueprint,
  Grade,
  HealthResponse,
  ImageTaskType,
  PreferredLanguage,
  ProgressOverview,
  Recommendation,
  RoadmapResponse,
  RoadmapStatus,
  RoadmapStrategyResponse,
  RoadmapUnitUpdateResponse,
  StudentCreateRequest,
  StudentProfile,
  StudentUpdateRequest,
  Subject,
  SubjectProgressItem,
  TokenResponse,
  Topic,
  TopicProgressItem,
  TutorChatRequest,
  TutorChatResponse,
  TutorImageResponse,
  TutoringMode,
  WeaknessesResponse,
} from "./types";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const TOKEN_STORAGE_KEY = "gyaana_access_token";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown> | unknown[] | null;
  requestId?: string | null;

  constructor(
    status: number,
    message: string,
    code = "REQUEST_FAILED",
    details?: Record<string, unknown> | unknown[] | null,
    requestId?: string | null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability (private browsing, etc.)
  }
}

function buildQuery(params?: Record<string, string | number | undefined | null>): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, body, ...rest } = options;
  const authToken = token !== undefined ? token : getStoredToken();
  const isFormData = body instanceof FormData;

  const finalHeaders = new Headers(headers);
  if (authToken) {
    finalHeaders.set("Authorization", `Bearer ${authToken}`);
  }
  // Never set Content-Type manually for FormData so the browser sets the multipart boundary.
  if (!isFormData && body !== undefined && !finalHeaders.has("Content-Type")) {
    finalHeaders.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body,
    });
  } catch {
    throw new ApiError(
      0,
      "Cannot reach the Gyaana backend server. Make sure the FastAPI server is running on port 8000.",
      "NETWORK_ERROR",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  if (!response.ok) {
    if (isJson) {
      const payload = (await response.json()) as Partial<ApiErrorEnvelope>;
      if (payload?.error) {
        throw new ApiError(
          response.status,
          payload.error.message || "Request failed.",
          payload.error.code || "HTTP_ERROR",
          payload.error.details,
          payload.error.request_id,
        );
      }
    }
    throw new ApiError(response.status, `Request failed (${response.status}).`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const healthApi = {
  check: () => request<HealthResponse>("/api/v1/health", { token: null }),
};

export const authApi = {
  register: (payload: { email: string; password: string; full_name?: string }) =>
    request<TokenResponse>("/api/v1/auth/register", {
      method: "POST",
      token: null,
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<TokenResponse>("/api/v1/auth/login", {
      method: "POST",
      token: null,
      body: JSON.stringify(payload),
    }),
  demoWithProgress: (grade: 11 | 12 = 12) =>
    request<TokenResponse>(`/api/v1/auth/demo-with-progress?grade=${grade}`, {
      method: "POST",
      token: null,
    }),
  me: (token?: string) => request<AuthUser>("/api/v1/auth/me", { token }),
};

export const curriculumApi = {
  grades: () => request<Grade[]>("/api/v1/curriculum/grades", { token: null }),
  subjects: (params?: { grade_id?: string; stream?: string }) =>
    request<Subject[]>(`/api/v1/curriculum/subjects${buildQuery(params)}`, {
      token: null,
    }),
  chapters: (params?: { subject_id?: string }) =>
    request<Chapter[]>(`/api/v1/curriculum/chapters${buildQuery(params)}`, {
      token: null,
    }),
  topics: (params?: { chapter_id?: string; subject_id?: string }) =>
    request<Topic[]>(`/api/v1/curriculum/topics${buildQuery(params)}`, {
      token: null,
    }),
  documents: (params?: { grade_id?: string; subject_id?: string }) =>
    request<CurriculumDocument[]>(`/api/v1/curriculum/documents${buildQuery(params)}`, {
      token: null,
    }),
  documentChunks: (documentId: string, limit?: number) =>
    request<DocumentChunksResponse>(
      `/api/v1/curriculum/documents/${documentId}/chunks${buildQuery({ limit })}`,
      { token: null },
    ),
  deleteDocument: (documentId: string) =>
    request<void>(`/api/v1/curriculum/documents/${documentId}`, {
      method: "DELETE",
    }),
  uploadDocument: (payload: {
    file: File;
    title?: string;
    subject_id?: string | null;
    grade_id?: string | null;
    stream?: string | null;
    language?: PreferredLanguage;
    license_note?: string;
  }) => {
    const form = new FormData();
    form.append("file", payload.file);
    if (payload.title?.trim()) form.append("title", payload.title.trim());
    if (payload.subject_id) form.append("subject_id", payload.subject_id);
    if (payload.grade_id) form.append("grade_id", payload.grade_id);
    if (payload.stream) form.append("stream", payload.stream);
    if (payload.language) form.append("language", payload.language);
    if (payload.license_note?.trim()) form.append("license_note", payload.license_note.trim());
    return request<DocumentUploadResponse>("/api/v1/curriculum/documents/upload", {
      method: "POST",
      body: form,
    });
  },
};

export const studentsApi = {
  create: (payload: StudentCreateRequest, token?: string) =>
    request<StudentProfile>("/api/v1/students", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    }),
  me: (token?: string) => request<StudentProfile>("/api/v1/students/me", { token }),
  updateMe: (payload: StudentUpdateRequest) =>
    request<StudentProfile>("/api/v1/students/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

export const tutorApi = {
  chat: (payload: TutorChatRequest) =>
    request<TutorChatResponse>("/api/v1/tutor/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendImage: (payload: {
    image: File;
    note?: string;
    mode: TutoringMode;
    language?: PreferredLanguage;
    subject_id?: string | null;
    topic_id?: string | null;
    conversation_id?: string | null;
    task_type?: ImageTaskType;
    max_marks?: number;
  }) => {
    const form = new FormData();
    form.append("image", payload.image);
    form.append("mode", payload.mode);
    if (payload.note?.trim()) form.append("note", payload.note.trim());
    if (payload.language) form.append("language", payload.language);
    if (payload.subject_id) form.append("subject_id", payload.subject_id);
    if (payload.topic_id) form.append("topic_id", payload.topic_id);
    if (payload.conversation_id) form.append("conversation_id", payload.conversation_id);
    if (payload.task_type) form.append("task_type", payload.task_type);
    if (payload.max_marks !== undefined) form.append("max_marks", String(payload.max_marks));
    return request<TutorImageResponse>("/api/v1/tutor/image", {
      method: "POST",
      body: form,
    });
  },
  listConversations: (params?: { limit?: number; offset?: number }) =>
    request<ConversationSummary[]>(`/api/v1/tutor/conversations${buildQuery(params)}`),
  getConversation: (conversationId: string) =>
    request<ConversationDetail>(`/api/v1/tutor/conversations/${conversationId}`),
  deleteConversation: (conversationId: string) =>
    request<void>(`/api/v1/tutor/conversations/${conversationId}`, {
      method: "DELETE",
    }),
  deleteAllConversations: () =>
    request<{ deleted_count: number }>("/api/v1/tutor/conversations", {
      method: "DELETE",
    }),
};

export const assessmentsApi = {
  blueprints: () =>
    request<ExamBlueprint[]>("/api/v1/assessments/blueprints", { token: null }),
  generate: (payload: AssessmentGenerateRequest) =>
    request<AssessmentResponse>("/api/v1/assessments/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  history: (params?: { subject_id?: string; limit?: number; offset?: number }) =>
    request<AssessmentHistoryItem[]>(`/api/v1/assessments/history${buildQuery(params)}`),
  get: (assessmentId: string) =>
    request<AssessmentResponse>(`/api/v1/assessments/${assessmentId}`),
  submit: (assessmentId: string, answers: AssessmentAnswerSubmission[]) =>
    request<AssessmentResponse>(`/api/v1/assessments/${assessmentId}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
};

export const progressApi = {
  overview: () => request<ProgressOverview>("/api/v1/progress/overview"),
  subjects: () => request<SubjectProgressItem[]>("/api/v1/progress/subjects"),
  topics: (params?: { subject_id?: string }) =>
    request<TopicProgressItem[]>(`/api/v1/progress/topics${buildQuery(params)}`),
  weaknesses: (params?: { subject_id?: string }) =>
    request<WeaknessesResponse>(`/api/v1/progress/weaknesses${buildQuery(params)}`),
};

export const recommendationsApi = {
  list: (params?: { status?: "pending" | "completed" }) =>
    request<Recommendation[]>(`/api/v1/recommendations${buildQuery(params)}`),
  complete: (recommendationId: string) =>
    request<Recommendation>(`/api/v1/recommendations/${recommendationId}/complete`, {
      method: "POST",
    }),
};

export const roadmapApi = {
  get: (params?: { grade_number?: number; subject_code?: string; days_left?: number }) =>
    request<RoadmapResponse>(`/api/v1/roadmap${buildQuery(params)}`),
  updateUnit: (
    subjectCode: string,
    unitSlug: string,
    payload: {
      grade_number: number;
      status: RoadmapStatus;
      confidence_level?: number;
      notes?: string | null;
    },
  ) =>
    request<RoadmapUnitUpdateResponse>(
      `/api/v1/roadmap/units/${encodeURIComponent(subjectCode)}/${encodeURIComponent(unitSlug)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    ),
  generateStrategy: (payload: {
    grade_number: number;
    subject_code?: string;
    days_left?: number;
    language?: PreferredLanguage;
  }) =>
    request<RoadmapStrategyResponse>("/api/v1/roadmap/ai-strategy", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
