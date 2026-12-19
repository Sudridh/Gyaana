import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { GyaanaGuruLogo } from "../components/GyaanaIcons";
import { VisualConceptLab } from "../components/VisualConceptLab";
import { useAuth } from "../context/AuthContext";

export function VisualLabPage({ standalone = false }: { standalone?: boolean }) {
  const { student } = useAuth();
  const navigate = useNavigate();

  const handleAskTutor = (prompt: string) => {
    if (student) {
      navigate(`/tutor?mode=learn&prompt=${encodeURIComponent(prompt)}`);
    } else {
      navigate("/auth");
    }
  };

  const content = (
    <VisualConceptLab
      language={student?.preferred_language ?? "en"}
      onOpenTutorWithTopic={handleAskTutor}
    />
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-background text-on-background">
      <header className="sticky top-0 z-40 h-[72px] bg-surface/90 backdrop-blur-md border-b border-outline-variant">
        <div className="mx-auto max-w-7xl h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:opacity-90 transition">
              <GyaanaGuruLogo showWordmark compact />
            </Link>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant hover:text-primary"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to overview
            </Link>
          </div>
          <div className="flex items-center gap-2.5">
            <AppearanceMenu />
            <Link
              to="/auth"
              className="inline-flex items-center px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-primary text-on-primary hover:bg-secondary transition"
            >
              Sign in / Demo
            </Link>
          </div>
        </div>
      </header>
      <main>{content}</main>
    </div>
  );
}
