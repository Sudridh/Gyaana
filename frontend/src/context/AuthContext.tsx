import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  authApi,
  curriculumApi,
  getStoredToken,
  healthApi,
  setStoredToken,
  studentsApi,
} from "../api/client";
import type {
  AuthUser,
  Grade,
  HealthResponse,
  PreferredLanguage,
  StudentCreateRequest,
  StudentProfile,
  StudentUpdateRequest,
} from "../api/types";

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  student: StudentProfile | null;
  grades: Grade[];
  health: HealthResponse | null;
  loading: boolean;
  needsOnboarding: boolean;
  backendError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string) => Promise<void>;
  createStudentProfile: (payload: StudentCreateRequest) => Promise<StudentProfile>;
  updateStudentProfile: (payload: StudentUpdateRequest) => Promise<StudentProfile>;
  setPreferredLanguage: (language: PreferredLanguage) => Promise<void>;
  startDemoStudent: () => Promise<void>;
  startDemoWithProgress: (grade?: 11 | 12) => Promise<void>;
  refreshStudent: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadCurriculumAndHealth = useCallback(async () => {
    try {
      const [h, g] = await Promise.all([healthApi.check(), curriculumApi.grades()]);
      setHealth(h);
      setGrades(g);
      setBackendError(null);
      return g;
    } catch (err) {
      setBackendError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Gyaana backend server.",
      );
      return [];
    }
  }, []);

  const hydrateSession = useCallback(async (activeToken: string | null) => {
    if (!activeToken) {
      setUser(null);
      setStudent(null);
      return;
    }
    try {
      const me = await authApi.me(activeToken);
      setUser(me);
      try {
        const profile = await studentsApi.me(activeToken);
        setStudent(profile);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setStudent(null);
        } else {
          throw err;
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        setToken(null);
        setUser(null);
        setStudent(null);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      await loadCurriculumAndHealth();
      if (active) {
        await hydrateSession(getStoredToken());
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCurriculumAndHealth, hydrateSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const resp = await authApi.login({ email, password });
      setStoredToken(resp.access_token);
      setToken(resp.access_token);
      setUser(resp.user);
      await hydrateSession(resp.access_token);
    },
    [hydrateSession],
  );

  const register = useCallback(
    async (email: string, password: string, fullName?: string) => {
      const resp = await authApi.register({
        email,
        password,
        full_name: fullName?.trim() || undefined,
      });
      setStoredToken(resp.access_token);
      setToken(resp.access_token);
      setUser(resp.user);
      setStudent(null);
      await loadCurriculumAndHealth();
    },
    [loadCurriculumAndHealth],
  );

  const createStudentProfile = useCallback(
    async (payload: StudentCreateRequest) => {
      const profile = await studentsApi.create(payload, token ?? undefined);
      setStudent(profile);
      return profile;
    },
    [token],
  );

  const updateStudentProfile = useCallback(async (payload: StudentUpdateRequest) => {
    const updated = await studentsApi.updateMe(payload);
    setStudent(updated);
    return updated;
  }, []);

  const setPreferredLanguage = useCallback(async (language: PreferredLanguage) => {
    const updated = await studentsApi.updateMe({ preferred_language: language });
    setStudent(updated);
  }, []);

  const refreshStudent = useCallback(async () => {
    if (!token) return;
    const profile = await studentsApi.me(token);
    setStudent(profile);
  }, [token]);

  const startDemoStudent = useCallback(async () => {
    const availableGrades = grades.length > 0 ? grades : await loadCurriculumAndHealth();
    const grade11 =
      availableGrades.find((g) => g.grade_number === 11) ?? availableGrades[0];
    if (!grade11) {
      throw new Error(
        "No NEB curriculum grades are seeded yet. Run scripts/seed_database.py in backend/.",
      );
    }

    const rand = Math.random().toString(36).slice(2, 10);
    const email = `demo_${rand}@gyaana.edu.np`;
    const authResp = await authApi.register({
      email,
      password: `Demo_${rand}_Pass!`,
      full_name: "Aarav Shrestha",
    });

    setStoredToken(authResp.access_token);
    setToken(authResp.access_token);
    setUser(authResp.user);

    const subjects = await curriculumApi.subjects({
      grade_id: grade11.id,
      stream: grade11.available_streams.includes("science")
        ? "science"
        : grade11.available_streams[0],
    });
    const preferredIds = subjects
      .filter((s) => s.code === "PHY-11" || s.code === "MATH-11")
      .map((s) => s.id);
    const subjectIds =
      preferredIds.length > 0 ? preferredIds : subjects.slice(0, 2).map((s) => s.id);

    const profile = await studentsApi.create(
      {
        display_name: "Aarav Shrestha",
        grade_id: grade11.id,
        stream: grade11.available_streams.includes("science")
          ? "science"
          : grade11.available_streams[0],
        subject_ids: subjectIds,
        preferred_language: "en",
        learning_level: "intermediate",
        academic_goals: [
          "Score A+ in NEB Grade 11 Physics",
          "Master Mechanics and Calculus numericals",
        ],
      },
      authResp.access_token,
    );
    setStudent(profile);
  }, [grades, loadCurriculumAndHealth]);

  const startDemoWithProgress = useCallback(
    async (grade: 11 | 12 = 12) => {
      const authResp = await authApi.demoWithProgress(grade);
      setStoredToken(authResp.access_token);
      setToken(authResp.access_token);
      setUser(authResp.user);
      await hydrateSession(authResp.access_token);
    },
    [hydrateSession],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setStudent(null);
  }, []);

  const needsOnboarding = Boolean(token && user && !student);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        student,
        grades,
        health,
        loading,
        needsOnboarding,
        backendError,
        login,
        register,
        createStudentProfile,
        updateStudentProfile,
        setPreferredLanguage,
        startDemoStudent,
        startDemoWithProgress,
        refreshStudent,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return ctx;
}
