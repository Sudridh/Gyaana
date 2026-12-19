import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppShell } from "./components/AppShell";
import { AppearanceProvider } from "./context/AppearanceContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { AuthOnboardingPage } from "./pages/AuthOnboardingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PracticeQuizzesPage } from "./pages/PracticeQuizzesPage";
import { QuizResultsPage } from "./pages/QuizResultsPage";
import { TutorWorkspacePage } from "./pages/TutorWorkspacePage";

function AppRoutes() {
  const { loading, token, student, needsOnboarding } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center gap-2 text-on-surface-variant">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading Gyaana...</span>
      </div>
    );
  }

  if (!token || !student || needsOnboarding) {
    return <AuthOnboardingPage />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/tutor" element={<TutorWorkspacePage />} />
        <Route path="/quizzes" element={<PracticeQuizzesPage />} />
        <Route path="/results" element={<QuizResultsPage />} />
        <Route path="/results/:assessmentId" element={<QuizResultsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <AppearanceProvider>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </AppearanceProvider>
  );
}
