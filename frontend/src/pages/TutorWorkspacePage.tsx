import { TutorPanel } from "../components/TutorPanel";

/**
 * Clean full-width single-pane AI Tutor workspace.
 * Chat history now lives in a collapsible dropdown directly under "AI Tutor" in the sidebar.
 */
export function TutorWorkspacePage() {
  return (
    <div className="h-[calc(100vh-68px)] p-3 sm:p-5 flex flex-col">
      <TutorPanel fullHeight />
    </div>
  );
}
