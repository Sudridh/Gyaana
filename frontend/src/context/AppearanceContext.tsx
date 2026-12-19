import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ThemeMode = "light" | "dark" | "system";
export type FontSizeScale = "sm" | "md" | "lg" | "xl";
export type FontStylePreset = "sans" | "serif" | "mono" | "accessible";

interface AppearancePreferences {
  theme: ThemeMode;
  fontSize: FontSizeScale;
  fontStyle: FontStylePreset;
}

const STORAGE_KEY = "gyaana_appearance";

const DEFAULT_PREFS: AppearancePreferences = {
  theme: "light",
  fontSize: "md",
  fontStyle: "sans",
};

function readStoredPrefs(): AppearancePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
    return {
      theme:
        parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system"
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      fontSize:
        parsed.fontSize === "sm" ||
        parsed.fontSize === "md" ||
        parsed.fontSize === "lg" ||
        parsed.fontSize === "xl"
          ? parsed.fontSize
          : DEFAULT_PREFS.fontSize,
      fontStyle:
        parsed.fontStyle === "sans" ||
        parsed.fontStyle === "serif" ||
        parsed.fontStyle === "mono" ||
        parsed.fontStyle === "accessible"
          ? parsed.fontStyle
          : DEFAULT_PREFS.fontStyle,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface AppearanceContextValue extends AppearancePreferences {
  resolvedTheme: "light" | "dark";
  setTheme: (theme: ThemeMode) => void;
  toggleDarkMode: () => void;
  setFontSize: (size: FontSizeScale) => void;
  setFontStyle: (style: FontStylePreset) => void;
  resetAppearance: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<AppearancePreferences>(() => readStoredPrefs());
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: "light" | "dark" =
    prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");

    root.classList.remove("text-scale-sm", "text-scale-md", "text-scale-lg", "text-scale-xl");
    root.classList.add(`text-scale-${prefs.fontSize}`);

    root.classList.remove(
      "font-style-sans",
      "font-style-serif",
      "font-style-mono",
      "font-style-accessible",
    );
    root.classList.add(`font-style-${prefs.fontStyle}`);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage failures
    }
  }, [prefs, resolvedTheme]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPrefs((prev) => ({ ...prev, theme }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setPrefs((prev) => {
      const currentlyDark =
        prev.theme === "dark" ||
        (prev.theme === "system" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      return { ...prev, theme: currentlyDark ? "light" : "dark" };
    });
  }, []);

  const setFontSize = useCallback((fontSize: FontSizeScale) => {
    setPrefs((prev) => ({ ...prev, fontSize }));
  }, []);

  const setFontStyle = useCallback((fontStyle: FontStylePreset) => {
    setPrefs((prev) => ({ ...prev, fontStyle }));
  }, []);

  const resetAppearance = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  return (
    <AppearanceContext.Provider
      value={{
        ...prefs,
        resolvedTheme,
        setTheme,
        toggleDarkMode,
        setFontSize,
        setFontStyle,
        resetAppearance,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance must be used within AppearanceProvider.");
  }
  return ctx;
}
