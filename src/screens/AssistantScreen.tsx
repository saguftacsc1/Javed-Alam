import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquareText,
  Navigation,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type { ChatMessage, DashboardSummary, Language, MapsPlaceLink } from '../types';
import { containsSensitivePII, formatINR, t } from '../i18n/translations';

interface AssistantScreenProps {
  language: Language;
  todaySummary: DashboardSummary;
}

function FormattedResponseText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        // Render headings cleanly
        if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
          const clean = trimmed.replace(/^#{2,3}\s+/, '').replace(/\*\*/g, '');
          return (
            <p key={idx} className="font-bold text-slate-900 dark:text-slate-100 pt-1">
              {clean}
            </p>
          );
        }

        // Render bullet points cleanly without raw HTML injection
        const isBullet = /^[-*•]\s+/.test(trimmed);
        const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed;
        const segments = content.split(/(\*\*[^*]+\*\*)/g);

        const rendered = segments.map((seg, sIdx) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
              <strong key={sIdx} className="font-semibold">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          return <span key={sIdx}>{seg}</span>;
        });

        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
              <p className="flex-1">{rendered}</p>
            </div>
          );
        }

        return <p key={idx}>{rendered}</p>;
      })}
    </div>
  );
}

export function AssistantScreen({ language, todaySummary }: AssistantScreenProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'maps'>('chat');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'model',
      text: t(language, 'chatWelcome'),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [includeSummary, setIncludeSummary] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Maps Grounding state
  const [mapsQuery, setMapsQuery] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locStatus, setLocStatus] = useState<'idle' | 'locating' | 'ready' | 'denied'>('idle');
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsText, setMapsText] = useState<string>('');
  const [mapsPlaces, setMapsPlaces] = useState<MapsPlaceLink[]>([]);
  const [mapsError, setMapsError] = useState<string | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatLoading]);

  const buildAnonymizedSummary = (): string => {
    return `Date: ${todaySummary.date}
Total Applications: ${todaySummary.totalApplications} (Successful: ${todaySummary.successful}, Rejected: ${todaySummary.rejected}, Pending: ${todaySummary.pending})
Breakdown: Enrolments=${todaySummary.enrolments}, Aadhaar Updates=${todaySummary.aadhaarUpdates}, Mobile Updates=${todaySummary.mobileUpdates}, New Aadhaar=${todaySummary.newAadhaar}
Fees: Total=${formatINR(todaySummary.totalFees)}, Cash=${formatINR(todaySummary.cashCollection)}, UPI=${formatINR(todaySummary.upiCollection)}`;
  };

  const sendChatMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || chatLoading) return;

    if (containsSensitivePII(trimmed)) {
      setChatError(t(language, 'privacyBlockedError'));
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setChatError(t(language, 'offlineError'));
      return;
    }

    setChatError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: historyForApi,
          message: trimmed,
          language,
          centerSummary: includeSummary ? buildAnonymizedSummary() : undefined,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach assistant service.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply || '',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : t(language, 'offlineError'));
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendChatMessage(chatInput);
  };

  const handleResetChat = () => {
    setChatError(null);
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: t(language, 'chatWelcome'),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const requestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocStatus('denied');
      return;
    }
    setLocStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocStatus('ready');
      },
      () => {
        setLocStatus('denied');
      },
      { timeout: 8000, maximumAge: 120000 }
    );
  };

  const runMapsSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed || mapsLoading) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setMapsError(t(language, 'offlineError'));
      return;
    }

    setMapsQuery(trimmed);
    setMapsError(null);
    setMapsLoading(true);

    try {
      const res = await fetch('/api/maps/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          latitude: coords?.latitude,
          longitude: coords?.longitude,
          language,
        }),
      });
      const data = (await res.json()) as {
        text?: string;
        places?: MapsPlaceLink[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Maps search failed.');
      }
      setMapsText(data.text || '');
      setMapsPlaces(Array.isArray(data.places) ? data.places : []);
    } catch (err) {
      setMapsError(err instanceof Error ? err.message : t(language, 'offlineError'));
    } finally {
      setMapsLoading(false);
    }
  };

  const handleMapsSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runMapsSearch(mapsQuery);
  };

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'assistantTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t(language, 'onlineFeatureNote')}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'chat'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <MessageSquareText className="w-4 h-4" />
            <span>{t(language, 'tabChat')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('maps')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'maps'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>{t(language, 'tabMaps')}</span>
          </button>
        </div>
      </section>

      {/* TAB 1: Multi-turn Gemini Operations Chatbot */}
      {activeTab === 'chat' ? (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[620px] max-h-[72vh]">
          {/* Chat Toolbar */}
          <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/40">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSummary}
                onChange={(e) => setIncludeSummary(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>{t(language, 'chatShareSummary')}</span>
            </label>

            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t(language, 'chatClear')}</span>
            </button>
          </div>

          {/* Scrollable Thread */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <FormattedResponseText text={msg.text} />
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[11px] font-mono text-slate-400">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
                <span>Thinking...</span>
              </div>
            )}

            {chatError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{chatError}</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Quick Prompt Row + Input */}
          <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[t(language, 'chatQuick1'), t(language, 'chatQuick2'), t(language, 'chatQuick3')].map(
                (prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={chatLoading}
                    onClick={() => void sendChatMessage(prompt)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {prompt}
                  </button>
                )
              )}
            </div>

            <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t(language, 'chatInputPlaceholder')}
                className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="min-h-[46px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{t(language, 'chatSend')}</span>
              </button>
            </form>
          </div>
        </section>
      ) : (
        /* TAB 2: Nearby Centers via Google Maps Grounding (Gemini 4 Hydrogen) */
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <form onSubmit={handleMapsSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={mapsQuery}
                  onChange={(e) => setMapsQuery(e.target.value)}
                  placeholder={t(language, 'mapsSearchPlaceholder')}
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="button"
                onClick={requestLocation}
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  locStatus === 'ready'
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Navigation className="w-4 h-4" />
                <span>
                  {locStatus === 'ready'
                    ? t(language, 'mapsLocationActive')
                    : t(language, 'mapsUseLocation')}
                </span>
              </button>

              <button
                type="submit"
                disabled={mapsLoading || !mapsQuery.trim()}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {mapsLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MapPin className="w-4 h-4" />
                )}
                <span>{t(language, 'mapsSearchBtn')}</span>
              </button>
            </div>

            {locStatus === 'denied' && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                {t(language, 'mapsLocationDenied')}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {[t(language, 'mapsQuick1'), t(language, 'mapsQuick2'), t(language, 'mapsQuick3')].map(
                (q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={mapsLoading}
                    onClick={() => void runMapsSearch(q)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                )
              )}
            </div>
          </form>

          {mapsError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 text-xs font-medium text-red-700 dark:text-red-300">
              {mapsError}
            </div>
          )}

          {mapsText && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
              <div className="text-slate-800 dark:text-slate-200">
                <FormattedResponseText text={mapsText} />
              </div>

              {mapsPlaces.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t(language, 'mapsResultsSources')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mapsPlaces.map((place, idx) => (
                      <div
                        key={`${place.uri}-${idx}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {place.title}
                          </p>
                          {place.reviewSnippets.length > 0 && (
                            <div className="mt-1.5 space-y-1">
                              {place.reviewSnippets.slice(0, 2).map((snip, sIdx) => (
                                <p key={sIdx} className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                                  {snip.text}
                                  {snip.uri && (
                                    <>
                                      {' '}
                                      <a
                                        href={snip.uri}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-700 dark:text-blue-400 underline"
                                      >
                                        Review
                                      </a>
                                    </>
                                  )}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                        <a
                          href={place.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline self-start"
                        >
                          <span>{t(language, 'mapsOpenLink')}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
