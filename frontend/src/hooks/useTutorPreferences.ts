import { useCallback, useEffect, useState } from "react";
import type { TutoringMode } from "../api/types";

export interface TutorPreferences {
  defaultMode: TutoringMode;
  defaultUseHistory: boolean;
  defaultWorkCheckMarks: 2 | 4 | 5 | 8;
  showFollowUpChips: boolean;
}

const STORAGE_KEY = "gyaana_tutor_prefs";
const EVENT_NAME = "gyaana:tutor-prefs-updated";

export const DEFAULT_TUTOR_PREFS: TutorPreferences = {
  defaultMode: "learn",
  defaultUseHistory: true,
  defaultWorkCheckMarks: 4,
  showFollowUpChips: true,
};

export function readTutorPreferences(): TutorPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TUTOR_PREFS;
    const parsed = JSON.parse(raw) as Partial<TutorPreferences>;
    return {
      defaultMode: parsed.defaultMode === "solve" ? "solve" : "learn",
      defaultUseHistory:
        typeof parsed.defaultUseHistory === "boolean"
          ? parsed.defaultUseHistory
          : DEFAULT_TUTOR_PREFS.defaultUseHistory,
      defaultWorkCheckMarks:
        parsed.defaultWorkCheckMarks === 2 ||
        parsed.defaultWorkCheckMarks === 4 ||
        parsed.defaultWorkCheckMarks === 5 ||
        parsed.defaultWorkCheckMarks === 8
          ? parsed.defaultWorkCheckMarks
          : DEFAULT_TUTOR_PREFS.defaultWorkCheckMarks,
      showFollowUpChips:
        typeof parsed.showFollowUpChips === "boolean"
          ? parsed.showFollowUpChips
          : DEFAULT_TUTOR_PREFS.showFollowUpChips,
    };
  } catch {
    return DEFAULT_TUTOR_PREFS;
  }
}

export function saveTutorPreferences(partial: Partial<TutorPreferences>): TutorPreferences {
  const next: TutorPreferences = { ...readTutorPreferences(), ...partial };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage unavailability
  }
  window.dispatchEvent(new Event(EVENT_NAME));
  return next;
}

export function resetTutorPreferences(): TutorPreferences {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_TUTOR_PREFS));
  } catch {
    // Ignore storage unavailability
  }
  window.dispatchEvent(new Event(EVENT_NAME));
  return DEFAULT_TUTOR_PREFS;
}

export function useTutorPreferences() {
  const [prefs, setPrefs] = useState<TutorPreferences>(() => readTutorPreferences());

  useEffect(() => {
    const sync = () => setPrefs(readTutorPreferences());
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updatePrefs = useCallback((partial: Partial<TutorPreferences>) => {
    setPrefs(saveTutorPreferences(partial));
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(resetTutorPreferences());
  }, []);

  return { prefs, updatePrefs, resetPrefs };
}
