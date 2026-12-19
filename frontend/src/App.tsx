import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppShell } from "./components/AppShell";
import { AppearanceProvider } from "./context/AppearanceContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { AuthOnboardingPage } from "./pages/AuthOnboardingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { PracticeQuizzesPage } from "./pages/PracticeQuizzesPage";
import { RoadmapPage } from "./pages/RoadmapPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TutorWorkspacePage } from "./pages/TutorWorkspacePage";
import { VisualLabPage } from "./pages/VisualLabPage";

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

  if (needsOnboarding) {
    return <AuthOnboardingPage />;
  }

  if (!token || !student) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthOnboardingPage />} />
        <Route path="/lab" element={<VisualLabPage standalone />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/welcome" element={<LandingPage />} />
      <Route
        path="*"
        element={
          <AppShell>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/tutor" element={<TutorWorkspacePage />} />
              <Route path="/lab" element={<VisualLabPage />} />
              <Route path="/quizzes" element={<PracticeQuizzesPage />} />
              <Route path="/roadmap" element={<RoadmapPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/results" element={<DashboardPage scrollToResults />} />
              <Route
                path="/results/:assessmentId"
                element={<DashboardPage scrollToResults />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        }
      />
    </Routes>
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
