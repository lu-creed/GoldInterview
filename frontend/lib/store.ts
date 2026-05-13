import { create } from "zustand";

interface User {
  id: number;
  nickname: string;
  avatar_url: string | null;
  is_admin: boolean;
  interview_credits: number;
}

interface AuthStore {
  user: User | null;
  isLoggedIn: boolean;
  login: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isLoggedIn: typeof window !== "undefined" && !!localStorage.getItem("access_token"),
  login: (accessToken, refreshToken) => {
    localStorage.setItem("access_token", accessToken);
    localStorage.setItem("refresh_token", refreshToken);
    set({ isLoggedIn: true });
  },
  logout: () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    set({ user: null, isLoggedIn: false });
  },
}));

interface InterviewStore {
  currentInterviewId: number | null;
  currentQuestion: string | null;
  transcript: string;
  setInterview: (id: number) => void;
  setQuestion: (q: string) => void;
  appendTranscript: (text: string) => void;
  resetTranscript: () => void;
}

export const useInterviewStore = create<InterviewStore>((set) => ({
  currentInterviewId: null,
  currentQuestion: null,
  transcript: "",
  setInterview: (id) => set({ currentInterviewId: id }),
  setQuestion: (q) => set({ currentQuestion: q }),
  appendTranscript: (text) => set({ transcript: text }),
  resetTranscript: () => set({ transcript: "" }),
}));
