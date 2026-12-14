import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  BookOpen,
  Check,
  Copy,
  History,
  Languages,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { translateSpanish } from "./translation";

type HistoryItem = {
  id: string;
  source: string;
  sw: string;
  en: string;
  createdAt: number;
};

const STORAGE_KEY = "lugha-translator-history-v1";

const EXAMPLES = [
  {
    es: "Buenos días, ¿cómo estás?",
    sw: "Habari za asubuhi, hujambo?",
    en: "Good morning, how are you?",
  },
  {
    es: "Me gustaría aprender kiswahili.",
    sw: "Ningependa kujifunza Kiswahili.",
    en: "I would like to learn Swahili.",
  },
  {
    es: "¿Dónde está la estación de autobuses?",
    sw: "Kituo cha basi kiko wapi?",
    en: "Where is the bus station?",
  },
];

function readHistory(): HistoryItem[] {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value ? (JSON.parse(value) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [input, setInput] = useState("");
  const [sw, setSw] = useState("");
  const [en, setEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>(readHistory);
  const [activeTab, setActiveTab] = useState<"translate" | "history">("translate");
  const [copied, setCopied] = useState<"sw" | "en" | "source" | "">("");
  const [listening, setListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState("");
  const [exampleIndex, setExampleIndex] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const examplesRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [history]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.abort();
    };
  }, []);

  const trimmedInput = input.trim();
  const canTranslate = trimmedInput.length > 0 && !busy;
  const charCount = input.length;

  const speechSupported = useMemo(
    () =>
      typeof window !== "undefined" &&
      ("SpeechRecognition" in window || "webkitSpeechRecognition" in window),
    [],
  );

  async function handleTranslate() {
    if (!trimmedInput) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setBusy(true);
    setError("");
    setSw("");
    setEn("");

    try {
      const [swResult, enResult] = await Promise.all([
        translateSpanish(trimmedInput, "sw", controller.signal),
        translateSpanish(trimmedInput, "en", controller.signal),
      ]);

      setSw(swResult.text);
      setEn(enResult.text);
      setHistory((previous) => [
        {
          id: crypto.randomUUID(),
          source: trimmedInput,
          sw: swResult.text,
          en: enResult.text,
          createdAt: Date.now(),
        },
        ...previous.filter((item) => item.source !== trimmedInput).slice(0, 19),
      ]);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyText(text: string, key: "sw" | "en" | "source") {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      setError(
        "Clipboard access was blocked by your browser. Select and copy the text instead.",
      );
    }
  }

  function speak(text: string, lang: string) {
    if (!("speechSynthesis" in window) || !text) {
      setError("Text-to-speech is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    window.speechSynthesis.speak(utterance);
  }

  function startVoiceInput() {
    const SpeechRecognitionCtor =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setSpeechNotice(
        "Voice input is not supported here. Try a Chromium-based browser or type your Spanish.",
      );
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognitionRef.current = recognition;
    recognition.lang = "es-ES";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      setSpeechNotice("Listening in Spanish…");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput((current) =>
          current.trim() ? `${current.trim()} ${transcript}` : transcript,
        );
      }
      setSpeechNotice("");
    };

    recognition.onerror = () => {
      setSpeechNotice(
        "Voice recognition could not complete. Please try again or type your text.",
      );
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.start();
  }

  function loadExample(example: (typeof EXAMPLES)[number]) {
    abortRef.current?.abort();
    setBusy(false);
    setInput(example.es);
    setSw(example.sw);
    setEn(example.en);
    setError("");
    setSpeechNotice("");
    setActiveTab("translate");
  }

  function cycleSamplePhrase() {
    const nextExample = EXAMPLES[exampleIndex % EXAMPLES.length];
    loadExample(nextExample);
    setExampleIndex((prev) => (prev + 1) % EXAMPLES.length);
  }

  function clearAll() {
    abortRef.current?.abort();
    setBusy(false);
    setInput("");
    setSw("");
    setEn("");
    setError("");
    setSpeechNotice("");
  }

  function restore(item: HistoryItem) {
    abortRef.current?.abort();
    setBusy(false);
    setInput(item.source);
    setSw(item.sw);
    setEn(item.en);
    setError("");
    setSpeechNotice("");
    setActiveTab("translate");
  }

  function removeHistoryItem(id: string) {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }

  function goToExamples() {
    if (activeTab !== "translate") {
      setActiveTab("translate");
      window.setTimeout(() => {
        examplesRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      examplesRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[#e6e8f1] bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-8 h-16 sm:h-[76px] flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("translate");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2.5 text-[#18223a] font-bold text-lg tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4e55d9] rounded-lg"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <span className="h-9 w-9 rounded-xl bg-[#4e55d9] text-white grid place-items-center shadow-[0_6px_14px_rgba(78,85,217,0.22)]">
              <Languages size={19} aria-hidden="true" />
            </span>
            <span>Lugha Translator</span>
          </a>

          <nav
            className="flex items-center gap-5 sm:gap-7"
            aria-label="Main navigation"
          >
            <button
              type="button"
              onClick={() => setActiveTab("translate")}
              className={`min-h-[40px] py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4e55d9] ${
                activeTab === "translate"
                  ? "border-[#4e55d9] text-[#4e55d9]"
                  : "border-transparent text-[#5e6780] hover:text-[#18223a]"
              }`}
            >
              Translate
            </button>
            <button
              type="button"
              onClick={goToExamples}
              className="hidden sm:inline-flex items-center min-h-[40px] py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 border-transparent text-[#5e6780] hover:text-[#18223a] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4e55d9]"
            >
              Phrasebook
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`min-h-[40px] py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4e55d9] ${
                activeTab === "history"
                  ? "border-[#4e55d9] text-[#4e55d9]"
                  : "border-transparent text-[#5e6780] hover:text-[#18223a]"
              }`}
            >
              History · {history.length}
            </button>
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={cycleSamplePhrase}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#dfe2ee] bg-white hover:bg-[#f4f5fc] text-[#273149] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
            >
              Try a phrase
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-8 pb-10"
      >
        {activeTab === "translate" ? (
          <>
            <section className="text-center pt-10 pb-8 sm:pt-14 sm:pb-10">
              <p className="text-xs font-semibold tracking-wide text-[#4e55d9] mb-3">
                Spanish to Kiswahili and English
              </p>
              <h1
                className="text-balance text-[clamp(2rem,4.5vw,3.15rem)] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#18223a] max-w-2xl mx-auto"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Words bring us{" "}
                <span className="text-[#4e55d9]">together.</span>
              </h1>
              <p className="mt-3.5 text-[15px] leading-relaxed text-[#5c657e] max-w-xl mx-auto">
                Translate Spanish into Kiswahili and English side by side.
                Explore meaning, practise pronunciation, and grow your
                vocabulary.
              </p>
            </section>

            <section
              className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_124px_minmax(0,1fr)] gap-4 items-center"
              aria-label="Translation workspace"
            >
              {/* Source Card */}
              <article className="bg-white border border-[#e5e7f1] rounded-2xl shadow-[0_8px_28px_rgba(32,45,80,0.05)] p-5 sm:p-6 min-h-[348px] flex flex-col">
                <div className="flex items-center justify-between pb-4 border-b border-[#eff1f6]">
                  <div>
                    <span className="block text-xs font-medium text-[#6c758d]">
                      Translate from
                    </span>
                    <h2 className="text-base font-bold text-[#18223a] mt-0.5">
                      Español{" "}
                      <span className="text-xs font-normal text-[#6c758d]">
                        (Spanish)
                      </span>
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#5c657e]">
                    ES
                  </span>
                </div>

                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      (event.ctrlKey || event.metaKey) &&
                      event.key === "Enter"
                    ) {
                      void handleTranslate();
                    }
                  }}
                  placeholder="Escribe o pega texto en español aquí…"
                  maxLength={5000}
                  aria-label="Spanish text to translate"
                  className="w-full flex-1 min-h-[176px] resize-y border-0 outline-none py-4 text-[15px] leading-relaxed text-[#18223a] placeholder:text-[#9ea5b8] bg-transparent"
                />

                <div className="flex items-center justify-between pt-3 border-t border-[#f0f2f7] text-xs text-[#6c758d]">
                  <span className="tabular-nums font-mono">
                    {charCount.toLocaleString()} / 5,000
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={startVoiceInput}
                      disabled={!speechSupported || listening}
                      title={
                        speechSupported
                          ? "Speak in Spanish"
                          : "Voice input not supported in this browser"
                      }
                      aria-label="Speak in Spanish"
                      className={`w-10 h-10 rounded-lg grid place-items-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9] ${
                        listening
                          ? "bg-[#fff0f0] text-[#d63e47]"
                          : "text-[#5c657e] hover:bg-[#f0f2ff] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed"
                      }`}
                    >
                      {listening ? (
                        <MicOff size={18} aria-hidden="true" />
                      ) : (
                        <Mic size={18} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => speak(trimmedInput, "es-ES")}
                      disabled={!trimmedInput}
                      title="Listen to Spanish"
                      aria-label="Listen to Spanish"
                      className="w-10 h-10 rounded-lg grid place-items-center text-[#5c657e] hover:bg-[#f0f2ff] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                    >
                      <Volume2 size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={clearAll}
                      disabled={!input && !sw && !en && !error}
                      title="Clear text"
                      aria-label="Clear text"
                      className="w-10 h-10 rounded-lg grid place-items-center text-[#5c657e] hover:bg-[#f0f2ff] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {speechNotice && (
                  <p
                    className="mt-2 text-xs text-[#4e55d9] font-medium"
                    aria-live="polite"
                  >
                    {speechNotice}
                  </p>
                )}

                <div className="flex items-center justify-between mt-3 text-xs text-[#6c758d]">
                  <button
                    type="button"
                    onClick={() => void copyText(input, "source")}
                    disabled={!trimmedInput}
                    className="inline-flex items-center gap-1.5 min-h-[36px] font-semibold text-[#525b73] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9] rounded"
                  >
                    {copied === "source" ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    <span>
                      {copied === "source" ? "Copied" : "Copy source"}
                    </span>
                  </button>
                  <span className="text-[11px] text-[#7b8399]">
                    Spanish → Kiswahili + English
                  </span>
                </div>
              </article>

              {/* Center Translate Trigger */}
              <div className="flex lg:flex-col items-center justify-center gap-3 py-1">
                <div
                  className="h-9 w-9 rounded-full border border-[#e5e7f1] bg-white grid place-items-center text-[#6c758d]"
                  aria-hidden="true"
                >
                  <ArrowRightLeft size={16} />
                </div>
                <button
                  type="button"
                  onClick={() => void handleTranslate()}
                  disabled={!canTranslate}
                  className="min-h-[44px] min-w-[124px] px-4 py-2.5 rounded-xl bg-[#4e55d9] hover:bg-[#3f46c4] active:scale-[0.99] text-white text-sm font-semibold shadow-[0_7px_18px_rgba(78,85,217,0.26)] inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                >
                  {busy ? (
                    <span
                      className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Search size={16} aria-hidden="true" />
                  )}
                  <span>{busy ? "Translating" : "Translate"}</span>
                </button>
                <span className="hidden lg:inline font-mono text-[11px] text-[#7b8399]">
                  Ctrl + Enter
                </span>
              </div>

              {/* Target Cards */}
              <div className="flex flex-col gap-4">
                <ResultCard
                  language="Kiswahili"
                  native="Swahili"
                  code="SW"
                  text={sw}
                  busy={busy}
                  copied={copied === "sw"}
                  onCopy={() => void copyText(sw, "sw")}
                  onSpeak={() => speak(sw, "sw-KE")}
                />
                <ResultCard
                  language="English"
                  native="English"
                  code="EN"
                  text={en}
                  busy={busy}
                  copied={copied === "en"}
                  onCopy={() => void copyText(en, "en")}
                  onSpeak={() => speak(en, "en-GB")}
                />
              </div>
            </section>

            {error && (
              <div
                className="mt-5 px-4 py-3.5 rounded-xl bg-[#fff4f2] border border-[#f8d0ca] text-[#9e2c25] text-sm flex items-center justify-between gap-3"
                role="alert"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError("")}
                  aria-label="Dismiss error"
                  className="w-9 h-9 rounded-lg grid place-items-center hover:bg-[#fde3df] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e2c25]"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Examples */}
            <section ref={examplesRef} id="examples" className="mt-12">
              <div className="flex items-end justify-between gap-4 mb-4">
                <div>
                  <span className="block text-xs font-semibold text-[#4e55d9]">
                    Get started
                  </span>
                  <h3 className="text-xl font-bold text-[#18223a] mt-0.5">
                    Try a phrase
                  </h3>
                </div>
                <span className="text-xs text-[#6c758d]">
                  Tap an example to explore
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {EXAMPLES.map((example) => (
                  <button
                    type="button"
                    key={example.es}
                    onClick={() => loadExample(example)}
                    className="text-left bg-white border border-[#e5e7f1] hover:border-[#b7bcf4] rounded-2xl p-5 flex flex-col min-h-[156px] shadow-[0_4px_16px_rgba(32,45,80,0.03)] hover:shadow-[0_8px_24px_rgba(32,45,80,0.07)] hover:-translate-y-0.5 transition-[transform,border-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                  >
                    <span className="text-xs font-mono text-[#6c758d]">
                      ES · Español
                    </span>
                    <strong className="font-semibold text-[15px] leading-snug text-[#18223a] mt-2.5 mb-1.5">
                      {example.es}
                    </strong>
                    <span className="text-xs text-[#5c657e]">
                      {example.en}
                    </span>
                    <span className="inline-flex items-center gap-1.5 mt-auto pt-3 text-xs font-semibold text-[#4e55d9]">
                      Use phrase
                      <ArrowRightLeft size={13} aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Learning Note */}
            <section className="mt-7 mb-4 p-5 rounded-2xl bg-[#eff1ff] border border-[#dfe3fc] flex items-start gap-3.5 text-[#3b42a6]">
              <BookOpen
                size={20}
                className="shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h4 className="text-sm font-bold text-[#2b3185]">
                  A note for learners
                </h4>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#4f568c] mt-1">
                  Translations can vary by context and region. Compare both
                  Kiswahili and English results, read the full sentence, and
                  verify unfamiliar idioms before using them in important
                  conversations.
                </p>
              </div>
            </section>
          </>
        ) : (
          <section className="py-10 sm:py-12 min-h-[66vh]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="block text-xs font-semibold text-[#4e55d9]">
                  Your practice
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18223a] mt-1">
                  Translation history
                </h1>
                <p className="text-sm text-[#5c657e] mt-1">
                  Your recent translations are saved locally on this device
                  (up to 20 phrases).
                </p>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="self-start sm:self-auto min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#e5e7f1] hover:border-[#d5d8e8] text-xs font-semibold text-[#525b73] hover:text-[#9e2c25] inline-flex items-center gap-2 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Clear history</span>
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="bg-white border border-dashed border-[#d7dbe9] rounded-2xl py-16 px-6 text-center">
                <History
                  size={32}
                  className="mx-auto text-[#8a92a8]"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-bold text-[#18223a] mt-3">
                  No translations yet
                </h2>
                <p className="text-sm text-[#5c657e] mt-1">
                  Translate a Spanish phrase and it will appear here for review.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("translate")}
                  className="mt-5 min-h-[42px] px-5 py-2.5 rounded-xl bg-[#4e55d9] hover:bg-[#3f46c4] text-white text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                >
                  Start translating
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {history.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-[#e5e7f1] rounded-2xl p-5 shadow-[0_4px_16px_rgba(32,45,80,0.03)] flex flex-col"
                  >
                    <div className="flex items-center justify-between text-xs text-[#6c758d] gap-3">
                      <span className="font-mono font-medium">ES · Español</span>
                      <time className="tabular-nums text-[11px]">
                        {new Date(item.createdAt).toLocaleString()}
                      </time>
                    </div>

                    <h2 className="text-base font-bold text-[#18223a] mt-3 mb-3 leading-snug">
                      {item.source}
                    </h2>

                    <div className="border-t border-[#f0f2f7] pt-3 space-y-2 text-sm text-[#39425a] flex-1">
                      <p className="flex gap-2.5 leading-relaxed">
                        <span className="font-mono text-xs font-semibold text-[#4e55d9] w-7 shrink-0 pt-0.5">
                          SW
                        </span>
                        <span>{item.sw}</span>
                      </p>
                      <p className="flex gap-2.5 leading-relaxed">
                        <span className="font-mono text-xs font-semibold text-[#4e55d9] w-7 shrink-0 pt-0.5">
                          EN
                        </span>
                        <span>{item.en}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#f0f2f7]">
                      <button
                        type="button"
                        onClick={() => restore(item)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] text-xs font-semibold text-[#4e55d9] hover:text-[#393fb8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9] rounded"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Open translation</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => removeHistoryItem(item.id)}
                        aria-label="Remove translation from history"
                        className="w-9 h-9 rounded-lg grid place-items-center text-[#7b8399] hover:bg-[#fff0f0] hover:text-[#9e2c25] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-[#e6e8f1] bg-white/50">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6c758d]">
          <span>© {new Date().getFullYear()} Lugha Translator</span>
          <span>Built for curious language learners</span>
          <span>Translation service: MyMemory</span>
        </div>
      </footer>
    </div>
  );
}

function ResultCard({
  language,
  native,
  code,
  text,
  busy,
  copied,
  onCopy,
  onSpeak,
}: {
  language: string;
  native: string;
  code: string;
  text: string;
  busy: boolean;
  copied: boolean;
  onCopy: () => void;
  onSpeak: () => void;
}) {
  return (
    <article className="bg-white border border-[#e5e7f1] rounded-2xl shadow-[0_8px_28px_rgba(32,45,80,0.05)] p-5 min-h-[166px] flex flex-col">
      <div className="flex items-center justify-between pb-3 border-b border-[#eff1f6]">
        <div>
          <span className="block text-xs font-medium text-[#6c758d]">
            Translate to
          </span>
          <h2 className="text-base font-bold text-[#18223a] mt-0.5">
            {language}{" "}
            <span className="text-xs font-normal text-[#6c758d]">
              ({native})
            </span>
          </h2>
        </div>
        <span className="font-mono text-xs font-semibold text-[#5c657e]">
          {code}
        </span>
      </div>

      <div
        className={`flex-1 py-3.5 text-[15px] leading-relaxed break-words ${
          !text && !busy ? "text-[#8a92a8] text-sm" : "text-[#18223a]"
        }`}
        aria-live="polite"
      >
        {busy ? (
          <span className="loading-dots flex items-center gap-1.5 pt-2" aria-label="Translating">
            <i />
            <i />
            <i />
          </span>
        ) : (
          text || "Your translation will appear here…"
        )}
      </div>

      <div className="flex items-center justify-between pt-2.5 border-t border-[#f0f2f7] text-xs text-[#6c758d]">
        <span className="tabular-nums">
          {text ? `${text.length.toLocaleString()} characters` : "Ready when you are"}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSpeak}
            disabled={!text}
            title={`Listen to ${language}`}
            aria-label={`Listen to ${language}`}
            className="w-10 h-10 rounded-lg grid place-items-center text-[#5c657e] hover:bg-[#f0f2ff] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
          >
            <Volume2 size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCopy}
            disabled={!text}
            title="Copy translation"
            aria-label={`Copy ${language} translation`}
            className="w-10 h-10 rounded-lg grid place-items-center text-[#5c657e] hover:bg-[#f0f2ff] hover:text-[#4e55d9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e55d9]"
          >
            {copied ? (
              <Check size={18} className="text-[#059669]" aria-hidden="true" />
            ) : (
              <Copy size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
