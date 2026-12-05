import { useState, type FormEvent } from 'react';
import {
  Languages,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import {
  formatShortNumber,
  getReachStats,
  type SimplePlatform,
} from '../data/reachData';

interface AILanguagesSectionProps {
  activeHandle: string;
  activePlatform: SimplePlatform;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const TARGET_LANGUAGES = [
  { label: 'English', speechLang: 'en-US' },
  { label: 'Urdu', speechLang: 'ur-PK' },
  { label: 'Hindi', speechLang: 'hi-IN' },
  { label: 'Spanish', speechLang: 'es-ES' },
  { label: 'Arabic', speechLang: 'ar-SA' },
  { label: 'French', speechLang: 'fr-FR' },
];

const QUICK_QUESTIONS = [
  'Explain my reach and views in simple words.',
  'What does my TikTok account need most right now?',
  'How can I get more viewers from my top countries?',
];

export function AILanguagesSection({
  activeHandle,
  activePlatform,
}: AILanguagesSectionProps) {
  const stats = getReachStats(activeHandle, activePlatform);

  const [selectedLang, setSelectedLang] = useState(TARGET_LANGUAGES[0]);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [translatedLines, setTranslatedLines] = useState<string[] | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const baseInsightLines = [
    `Channel ${stats.handle} on ${stats.platform}: ${formatShortNumber(stats.reach)} people reached and ${formatShortNumber(stats.views)} total views.`,
    `Top country: ${stats.countries[0].country} with ${stats.countries[0].percent}% of views.`,
    `Top viewer language: ${stats.languages[0].language} (${stats.languages[0].percent}%).`,
    `Top traffic source: ${stats.trafficSources[0].name} (${stats.trafficSources[0].percent}%).`,
    `Account tip: ${stats.tiktokInsights.needs[0].advice}`,
  ];

  const speakText = (text: string, langCode: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleVoiceQuestion = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setChatError(
        'Voice microphone input is not supported in this browser. Type your question below.'
      );
      return;
    }

    setChatError(null);
    const rec = new Recognition();
    rec.lang = selectedLang.speechLang;
    rec.interimResults = false;
    setIsListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setQuestion(transcript);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  };

  const sendQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;
    setChatError(null);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setQuestion('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          language: selectedLang.label,
          context: {
            handle: stats.handle,
            platform: stats.platform,
            reach: stats.reach,
            views: stats.views,
            topCountry: stats.countries[0].country,
            topLanguage: stats.languages[0].language,
          },
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not get an answer from AI.');
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply! },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to reach AI Helper.'
      );
    } finally {
      setChatLoading(false);
    }
  };

  const handleSubmitChat = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  const handleTranslateInsights = async () => {
    setTranslateError(null);
    if (selectedLang.label === 'English') {
      setTranslatedLines(baseInsightLines);
      return;
    }

    setTranslating(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLanguage: selectedLang.label,
          items: baseInsightLines,
        }),
      });
      const data = (await res.json()) as {
        translatedItems?: string[];
        error?: string;
      };
      if (!res.ok || !data.translatedItems) {
        throw new Error(data.error || 'Could not translate insights.');
      }
      setTranslatedLines(data.translatedItems);
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : 'Translation request failed.'
      );
    } finally {
      setTranslating(false);
    }
  };

  const displayLines = translatedLines ?? baseInsightLines;

  return (
    <section className="w-full max-w-5xl mx-auto pt-4 md:pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight">
            AI Helper &amp; Multi-Language Voice
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Ask the AI helper to explain your stats in simple words, translate
            your insights, and listen aloud in your chosen language.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="ai-language-select"
            className="text-xs text-slate-300 whitespace-nowrap"
          >
            Language:
          </label>
          <select
            id="ai-language-select"
            value={selectedLang.label}
            onChange={(e) => {
              const found =
                TARGET_LANGUAGES.find((l) => l.label === e.target.value) ??
                TARGET_LANGUAGES[0];
              setSelectedLang(found);
              setTranslatedLines(null);
            }}
            className="px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option
                key={lang.label}
                value={lang.label}
                className="bg-slate-950"
              >
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Built-in AI Helper Chat */}
        <div className="lg:col-span-7 calm-card-elevated rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">
              AI Creator Helper ({selectedLang.label})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Explains Reach, Views, Countries, Languages, and TikTok needs in
              simple everyday words for {stats.handle}.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={chatLoading}
                onClick={() => void sendQuestion(q)}
                className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/15 text-xs text-slate-200 hover:border-sky-400/50 hover:text-white transition-colors text-left"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="min-h-56 max-h-80 overflow-y-auto rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="text-xs text-slate-400 leading-relaxed">
                Ask any question below—for example, &ldquo;Why do Suggested Videos
                bring more views?&rdquo; or &ldquo;What should I post next on
                TikTok?&rdquo;
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-sky-400/15 border border-sky-400/30 text-white ml-6'
                      : 'bg-white/5 border border-white/10 text-slate-200 mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-[11px] text-slate-400">
                      {msg.role === 'user' ? 'You' : 'AudienceOS AI Helper'}
                    </span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() =>
                          speakText(msg.text, selectedLang.speechLang)
                        }
                        className="text-[11px] text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </button>
                    )}
                  </div>
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                </div>
              ))
            )}
            {chatLoading && (
              <div className="text-xs text-sky-300">Thinking...</div>
            )}
          </div>

          {chatError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {chatError}
            </div>
          )}

          <form onSubmit={handleSubmitChat} className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVoiceQuestion}
              aria-label="Speak your question"
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                isListening
                  ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                  : 'border-white/15 bg-black/30 text-slate-300 hover:text-white'
              }`}
            >
              {isListening ? (
                <MicOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Ask in ${selectedLang.label}...`}
              maxLength={1000}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
            />

            <button
              type="submit"
              disabled={chatLoading || !question.trim()}
              className="px-4 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <span>Ask</span>
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>

        {/* Multi-Language Translation & Speech Playback */}
        <div className="lg:col-span-5 calm-card rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Languages className="w-4 h-4 text-sky-300" aria-hidden="true" />
              <span>Translate &amp; Listen</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Translate your channel summary into {selectedLang.label} and hear
              it spoken aloud.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={translating}
              onClick={handleTranslateInsights}
              className="flex-1 py-2.5 px-4 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {translating
                ? 'Translating...'
                : `Translate to ${selectedLang.label}`}
            </button>

            {isSpeaking ? (
              <button
                type="button"
                onClick={stopSpeaking}
                className="py-2.5 px-4 rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop Voice</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  speakText(displayLines.join(' '), selectedLang.speechLang)
                }
                className="py-2.5 px-4 rounded-xl border border-white/15 text-xs font-semibold text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>Listen Aloud</span>
              </button>
            )}
          </div>

          {translateError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {translateError}
            </div>
          )}

          <div className="space-y-2.5 pt-2 border-t border-white/10">
            {displayLines.map((line, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-black/25 border border-white/10 text-xs text-slate-200 leading-relaxed"
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
