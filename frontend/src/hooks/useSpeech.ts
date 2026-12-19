import { useCallback, useEffect, useRef, useState } from "react";
import type { PreferredLanguage } from "../api/types";

// Minimal ambient typing for browser Web Speech API (Chrome, Edge, Safari)
interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function getSpeechLangTag(language: PreferredLanguage): string {
  if (language === "ne") return "ne-NP";
  return "en-US";
}

/**
 * Strips LaTeX/Markdown formatting into natural text for Text-to-Speech.
 */
function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\$\$([\s\S]+?)\$\$/g, " $1 ")
    .replace(/\\\[([\s\S]+?)\\\]/g, " $1 ")
    .replace(/\\\(([\s\S]+?)\\\)/g, " $1 ")
    .replace(/\$([^$]+)\$/g, " $1 ")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2")
    .replace(/\\cdot|\\times/g, " times ")
    .replace(/\\sqrt\{([^}]+)\}/g, " square root of $1 ")
    .replace(/\\text\{([^}]+)\}/g, "$1")
    .replace(/\\int/g, "integral of ")
    .replace(/\\theta/g, "theta")
    .replace(/\\omega/g, "omega")
    .replace(/\\Delta|\\delta/g, "delta")
    .replace(/\\([a-zA-Z]+)/g, "$1")
    .replace(/[#*`_{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function useVoiceInput({
  language,
  onTranscript,
  onError,
}: {
  language: PreferredLanguage;
  onTranscript: (text: string) => void;
  onError?: (message: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const supported = getSpeechRecognitionCtor() !== null;

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already-stopped recognition
    }
    setListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      onError?.(
        "Voice input requires HTTPS or localhost. Open Gyaana using the HTTPS link or localhost.",
      );
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onError?.("Voice input is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    stopListening();

    const recognition = new Ctor();
    recognition.lang = getSpeechLangTag(language);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const first = event.results?.[0]?.[0]?.transcript?.trim();
      if (first) onTranscript(first);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        onError?.(
          "Microphone access was blocked. Click the padlock/tune icon in your browser address bar to allow the microphone.",
        );
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        onError?.(`Microphone error: ${event.error}. Please check browser permissions.`);
      }
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      onError?.("Could not start microphone capture.");
    }
  }, [language, onTranscript, onError, stopListening]);

  const toggleListening = useCallback(() => {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  }, [listening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return { supported, listening, startListening, stopListening, toggleListening };
}

export function useReadAloud() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [supported]);

  const speak = useCallback(
    (id: string, rawText: string, language: PreferredLanguage) => {
      if (!supported) return;
      if (speakingId === id) {
        stop();
        return;
      }

      window.speechSynthesis.cancel();
      const cleaned = cleanTextForSpeech(rawText);
      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      const targetTag = getSpeechLangTag(language);
      utterance.lang = targetTag;
      utterance.rate = 0.98;

      const voices = window.speechSynthesis.getVoices();
      const exactMatch = voices.find((v) =>
        v.lang.toLowerCase().startsWith(language === "ne" ? "ne" : "en"),
      );
      if (exactMatch) utterance.voice = exactMatch;

      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [supported, speakingId, stop],
  );

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { supported, speakingId, speak, stop };
}
