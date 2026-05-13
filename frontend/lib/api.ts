const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    // 尝试刷新 token
    const refreshToken = localStorage.getItem("refresh_token");
    if (refreshToken) {
      const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (refreshRes.ok) {
        const data = await refreshRes.json();
        localStorage.setItem("access_token", data.access_token);
        localStorage.setItem("refresh_token", data.refresh_token);
        headers["Authorization"] = `Bearer ${data.access_token}`;
        const retryRes = await fetch(`${API_BASE}${path}`, { ...options, headers });
        if (!retryRes.ok) throw new Error(await retryRes.text());
        return retryRes.json();
      }
    }
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Auth
  wechatLogin: (code: string) =>
    request<{ access_token: string; refresh_token: string }>("/api/auth/wechat-login", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  phoneLogin: (phone: string, code: string) =>
    request<{ access_token: string; refresh_token: string }>("/api/auth/phone-login", {
      method: "POST",
      body: JSON.stringify({ phone, code }),
    }),
  sendSms: (phone: string) =>
    request("/api/auth/send-sms", { method: "POST", body: JSON.stringify({ phone }) }),

  // Resume
  uploadResume: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/resumes`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  listResumes: () => request<Resume[]>("/api/resumes"),

  // Interview
  createInterview: (data: { resume_id?: number; jd_content: string; interview_type: string }) =>
    request<Interview>("/api/interviews", { method: "POST", body: JSON.stringify(data) }),
  getInterview: (id: number) => request<Interview>(`/api/interviews/${id}`),
  startInterview: (id: number) =>
    request<Interview>(`/api/interviews/${id}/start`, { method: "POST" }),
  nextQuestion: (id: number) =>
    request<NextQuestion>(`/api/interviews/${id}/next-question`, { method: "POST" }),
  submitAnswer: (id: number, data: AnswerPayload) =>
    request(`/api/interviews/${id}/answers`, { method: "POST", body: JSON.stringify(data) }),
  completeInterview: (id: number) =>
    request<{ report_id: number }>(`/api/interviews/${id}/complete`, { method: "POST" }),

  // Report
  getReport: (interviewId: number) => request<Report>(`/api/reports/${interviewId}`),

  // Feedback
  submitFeedback: (data: FeedbackPayload) =>
    request("/api/feedbacks", { method: "POST", body: JSON.stringify(data) }),

  // Admin
  admin: {
    getDashboard: () => request<DashboardData>("/admin/dashboard"),
    listLLMProviders: () => request<LLMProvider[]>("/admin/llm-providers"),
    createLLMProvider: (data: LLMProviderPayload) =>
      request<LLMProvider>("/admin/llm-providers", { method: "POST", body: JSON.stringify(data) }),
    updateLLMProvider: (id: number, data: Partial<LLMProviderPayload & { is_active: boolean }>) =>
      request<LLMProvider>(`/admin/llm-providers/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    deleteLLMProvider: (id: number) =>
      request(`/admin/llm-providers/${id}`, { method: "DELETE" }),
    listUsers: (page: number = 1) => request<AdminUser[]>(`/admin/users?page=${page}`),
    banUser: (id: number) => request(`/admin/users/${id}/ban`, { method: "POST" }),
    unbanUser: (id: number) => request(`/admin/users/${id}/unban`, { method: "POST" }),
    listFeedbacks: (params?: { min_rating?: number; max_rating?: number; page?: number }) => {
      const qs = new URLSearchParams();
      if (params?.min_rating) qs.set("min_rating", String(params.min_rating));
      if (params?.max_rating) qs.set("max_rating", String(params.max_rating));
      if (params?.page) qs.set("page", String(params.page));
      return request<AdminFeedback[]>(`/admin/feedbacks?${qs}`);
    },
  },
};

// Types
export interface Resume {
  id: number;
  filename: string;
  file_url: string;
  parsed_content: { raw_text?: string } | null;
  created_at: string;
}

export interface Interview {
  id: number;
  status: "preparing" | "in_progress" | "completed" | "timeout" | "abandoned";
  interview_type: string;
  jd_content: string;
  current_question_index: number;
  start_time: string | null;
  created_at: string;
}

export interface NextQuestion {
  question: string;
  question_index: number;
  interview_type: string;
  difficulty: string;
  think_buffer_seconds: number;
  question_max_seconds: number;
  interview_elapsed_seconds: number;
  interview_max_seconds: number;
}

export interface AnswerPayload {
  question_index: number;
  question_text: string;
  transcript_text: string;
  duration_sec: number;
  audio_url?: string;
}

export interface Report {
  id: number;
  interview_id: number;
  status: "pending" | "generating" | "completed" | "failed";
  per_question_scores: QuestionScore[];
  dimension_scores: { fluency: number; relevance: number; structure: number; confidence: number };
  highlights: string[];
  improvements: { point: string; priority: string }[];
  next_practice_focus: string;
  created_at: string;
}

export interface QuestionScore {
  question_index: number;
  question: string;
  score: number;
  missing_points: string[];
  strengths: string[];
  suggested_outline: string;
}

export interface FeedbackPayload {
  interview_id: number;
  star_rating: number;
  issues: string[];
  text_comment: string;
}

export interface LLMProvider {
  id: number;
  name: string;
  provider: string;
  model_id: string;
  base_url: string;
  scene: string;
  priority: number;
  is_active: boolean;
  created_at: string;
}

export interface LLMProviderPayload {
  name: string;
  provider: string;
  model_id: string;
  api_key: string;
  base_url: string;
  scene: string;
  priority: number;
}

export interface AdminUser {
  id: number;
  phone: string | null;
  nickname: string;
  is_admin: boolean;
  is_banned: boolean;
  interview_credits: number;
  created_at: string;
}

export interface AdminFeedback {
  id: number;
  interview_id: number;
  user_id: number;
  star_rating: number;
  issues: string[];
  text_comment: string;
  created_at: string;
}

export interface DashboardData {
  total_users: number;
  total_interviews: number;
  total_feedbacks: number;
  average_rating: number;
}
