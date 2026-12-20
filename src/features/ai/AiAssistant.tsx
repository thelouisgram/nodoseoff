"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  type UIMessage,
} from "ai";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  AudioLines,
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  History,
  Loader2,
  Mic,
  Pill,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { getAccessToken } from "@/lib/auth/client";
import { toast } from "@/lib/notify";
import ChatHistoryPanel from "./ChatHistoryPanel";
import type { AiChatSummary } from "@/lib/ai/history";
import { AMANDA_PREFILL_KEY } from "@/utils/dashboard/homeInsights";
import { AnimatePresence, motion } from "framer-motion";
import {
  ndoEase,
  useDashboardSectionMotion,
} from "@/components/landing/motion";
import AmandaMark, {
  AmandaWordmark,
  type AmandaState,
} from "@/Layout/marketing/AmandaMark";
import { useAppDispatch, useAppSelector } from "@/store";
import { setActiveTab } from "@/store/appSlice";
import { fetchDashboardData } from "@/store/dashboardSlice";
import { useSpeechInput } from "@/hooks/useSpeechInput";
import { useSpeechOutput } from "@/hooks/useSpeechOutput";
import { isDashboardTabActive } from "@/utils/dashboard/nav";

const ACTIVE_CHAT_KEY = "nodoseoff_ai_chat_id";
const AUTO_SPEAK_KEY = "nodoseoff_amanda_autospeak";

const THINKING_PHRASES = [
  "Checking your regimen…",
  "Reviewing timing & interactions…",
  "Drafting a clear answer…",
];

type AiUsage = {
  limit: number;
  used: number;
  remaining: number;
  day: string;
  drugNames: string[];
};

type AddMedOutput =
  | {
      ok: true;
      drug: string;
      frequency: string;
      route: string;
      start: string;
      end: string;
      time: string[];
      drugId: string;
      summary: string;
    }
  | {
      ok: false;
      error: string;
      needsAllergyOverride?: boolean;
    };

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

type QuickAction = {
  id: string;
  icon: typeof Pill;
  eyebrow: string;
  title: string;
  prompt: string;
  prefillOnly?: boolean;
  tint: string;
};

function buildQuickActions(drugNames: string[]): QuickAction[] {
  const first = drugNames[0];
  const second = drugNames[1];
  if (drugNames.length === 0) {
    return [
      {
        id: "add",
        icon: CalendarPlus,
        eyebrow: "Schedule",
        title: "Add a medication by text",
        prompt: "Add ",
        prefillOnly: true,
        tint: "bg-[#E8EEF5] text-[#002860]",
      },
      {
        id: "tips",
        icon: Clock,
        eyebrow: "Routine",
        title: "Tips for remembering evening doses",
        prompt: "Tips for remembering evening doses",
        tint: "bg-[#e4eef8] text-[#002860]",
      },
      {
        id: "side-effect",
        icon: Activity,
        eyebrow: "Safety",
        title: "When to call a doctor about a rash",
        prompt: "When should I call a doctor about a rash from a new drug?",
        tint: "bg-[#eee8ff] text-[#4b3b7c]",
      },
      {
        id: "pharmacist",
        icon: ShieldCheck,
        eyebrow: "Checklist",
        title: "Questions for a new prescription",
        prompt: "What should I ask my pharmacist about a new prescription?",
        tint: "bg-[#f6e7d8] text-[#6d4f32]",
      },
    ];
  }

  return [
    {
      id: "interactions",
      icon: ShieldCheck,
      eyebrow: "Interactions",
      title: second
        ? `Check ${first} + ${second} together`
        : "Check interactions on my list",
      prompt: second
        ? `Can I take ${first} and ${second} together?`
        : "Any interactions among my medications?",
      tint: "bg-[#E8EEF5] text-[#002860]",
    },
    {
      id: "next",
      icon: Clock,
      eyebrow: "Countdown",
      title: "When is my next dose?",
      prompt: "When is my next dose?",
      tint: "bg-[#e4eef8] text-[#002860]",
    },
    {
      id: "side-effects",
      icon: Activity,
      eyebrow: "Side effects",
      title: first ? `Common effects of ${first}` : "Common side effects",
      prompt: first
        ? `Common side effects of ${first}?`
        : "Common side effects of my medications?",
      tint: "bg-[#eee8ff] text-[#4b3b7c]",
    },
    {
      id: "add",
      icon: CalendarPlus,
      eyebrow: "Schedule",
      title: "Add another medication",
      prompt: "Add ",
      prefillOnly: true,
      tint: "bg-[#f6e7d8] text-[#6d4f32]",
    },
  ];
}

function buildFollowUps(lastText: string, drugNames: string[]): string[] {
  const lower = lastText.toLowerCase();
  const chips: string[] = [];
  if (!/next dose|countdown|minutes|hours/i.test(lower) && drugNames.length > 0) {
    chips.push("When is my next dose?");
  }
  if (!/food|meal|empty stomach/i.test(lower)) {
    chips.push("Should I take this with food?");
  }
  if (!/miss(ed)?|forgot/i.test(lower)) {
    chips.push("What if I miss a dose?");
  }
  if (!/pharmacist|doctor|call/i.test(lower)) {
    chips.push("When should I call a clinician?");
  }
  return chips.slice(0, 3);
}

function messageText(m: UIMessage): string {
  return m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function getAddMedParts(m: UIMessage) {
  return (m.parts ?? []).filter((part) => {
    if (!isToolUIPart(part)) return false;
    return getToolName(part) === "addMedication";
  });
}

function messagesAddedMedication(msgs: UIMessage[]): boolean {
  for (const m of msgs) {
    for (const part of getAddMedParts(m)) {
      const state = (part as { state?: string }).state;
      const output = (part as { output?: { ok?: boolean } }).output;
      if (state === "output-available" && output?.ok) return true;
      if ("result" in part) {
        const result = (part as { result?: { ok?: boolean } }).result;
        if (result?.ok) return true;
      }
    }
  }
  return false;
}

function AcousticWave({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-3.5 items-center gap-[2px] ${className}`}
      aria-hidden="true"
    >
      <span className="am6-wave-bar" />
      <span className="am6-wave-bar" />
      <span className="am6-wave-bar" />
    </span>
  );
}

function AddMedicationToolCard({
  state,
  output,
  onViewDrugs,
}: {
  state: string;
  output?: AddMedOutput;
  onViewDrugs: () => void;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-[#002860]/12 bg-[#E8EEF5]/60 px-3.5 py-3 text-[13px]">
        <Loader2 className="size-4 shrink-0 animate-spin text-[#002860]" />
        <span className="am6-shimmer-text font-semibold">
          Checking allergies &amp; adding to your schedule…
        </span>
      </div>
    );
  }

  if (!output) return null;

  if (output.ok) {
    return (
      <div className="mb-3 rounded-2xl border border-[#002860]/15 bg-[#E8EEF5]/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#002860]">
            <CheckCircle2 className="size-3.5" strokeWidth={2.25} />
            Added to schedule
          </span>
          <button
            type="button"
            onClick={onViewDrugs}
            className="ndo-press inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#002860] shadow-soft-sm hover:bg-[#002860] hover:text-white"
          >
            View in Drugs
          </button>
        </div>
        <p className="mt-1.5 text-[15px] font-bold capitalize tracking-tight text-soft-ink">
          {output.drug}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#3A5F8C]">
          <span className="capitalize">{output.route}</span>
          <span aria-hidden="true">·</span>
          <span>{output.frequency}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <CalendarCheck2 className="size-3" />
            {output.start} → {output.end}
          </span>
        </p>
        {output.time?.length ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {output.time.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 rounded-md border border-[#002860]/12 bg-white px-2 py-0.5 text-[11px] font-semibold text-soft-ink"
              >
                <Clock className="size-3 text-[#1A4A8A]" />
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`mb-3 flex items-start gap-2.5 rounded-2xl border p-3 text-[12.5px] leading-relaxed ${
        output.needsAllergyOverride
          ? "border-[#e6b36c]/45 bg-[#fdf5e6] text-[#6d4512]"
          : "border-soft-pink-ink/20 bg-soft-pink text-soft-pink-ink"
      }`}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
      <p className="min-w-0 font-medium">{output.error}</p>
    </div>
  );
}

export default function AiAssistant() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const persistEnabled = useRef(false);
  const chatIdRef = useRef<string | null>(null);

  const [input, setInput] = useState("");
  const [interim, setInterim] = useState("");
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [historyReady, setHistoryReady] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chatList, setChatList] = useState<AiChatSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const autoSpeakRef = useRef(false);

  const { reduce, stagger, rise } = useDashboardSectionMotion();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((s) => s.app.userId);
  const activeTab = useAppSelector((s) => s.app.activeTab);
  const amandaActive = isDashboardTabActive("AMANDA 6", activeTab);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(AUTO_SPEAK_KEY) === "1";
      setAutoSpeak(saved);
      autoSpeakRef.current = saved;
    } catch {
      /* ignore */
    }
  }, []);

  const toggleAutoSpeak = () => {
    setAutoSpeak((prev) => {
      const next = !prev;
      autoSpeakRef.current = next;
      try {
        localStorage.setItem(AUTO_SPEAK_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      toast.success(next ? "Auto-speak turned on" : "Auto-speak turned off");
      return next;
    });
  };

  const speechOut = useSpeechOutput();
  const prefetchSpeechRef = useRef(speechOut.prefetch);
  prefetchSpeechRef.current = speechOut.prefetch;
  const speakRef = useRef(speechOut.speak);
  speakRef.current = speechOut.speak;

  const speechIn = useSpeechInput({
    onFinal: (chunk) => {
      const piece = chunk.trim();
      if (!piece) return;
      setInput((prev) => {
        const base = prev.trim();
        return base ? `${base} ${piece}` : piece;
      });
      setInterim("");
    },
    onInterim: (chunk) => setInterim(chunk.trim()),
  });

  // AI stays mounted across tabs — mute speaker/mic whenever AMANDA isn’t visible.
  useEffect(() => {
    if (amandaActive) return;
    speechOut.stop();
    speechIn.stop();
    setInterim("");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to tab visibility
  }, [amandaActive]);

  const refreshUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/usage", {
        headers: await authHeaders(),
        credentials: "include",
      });
      if (!res.ok) return;
      setUsage((await res.json()) as AiUsage);
    } catch {
      /* non-blocking */
    }
  }, []);

  const refreshChatList = useCallback(async () => {
    setListLoading(true);
    try {
      const res = await fetch("/api/ai/history", {
        headers: await authHeaders(),
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { chats?: AiChatSummary[] };
      setChatList(Array.isArray(data.chats) ? data.chats : []);
    } catch {
      /* non-blocking */
    } finally {
      setListLoading(false);
    }
  }, []);

  const persistMessages = useCallback(
    async (next: UIMessage[]) => {
      if (!next.length) return;
      let id = chatIdRef.current;
      try {
        if (!id) {
          const created = await fetch("/api/ai/history", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(await authHeaders()),
            },
            credentials: "include",
            body: JSON.stringify({ messages: next }),
          });
          if (!created.ok) return;
          const data = (await created.json()) as { chat?: { id: string } };
          id = data.chat?.id ?? null;
          if (!id) return;
          chatIdRef.current = id;
          setActiveChatId(id);
          try {
            localStorage.setItem(ACTIVE_CHAT_KEY, id);
          } catch {
            /* ignore */
          }
          void refreshChatList();
          return;
        }

        await fetch(`/api/ai/history/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(await authHeaders()),
          },
          credentials: "include",
          body: JSON.stringify({ messages: next }),
        });
        void refreshChatList();
      } catch {
        /* non-blocking */
      }
    },
    [refreshChatList]
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/chat",
        headers: async (): Promise<Record<string, string>> => authHeaders(),
        prepareSendMessagesRequest: ({
          messages: chatMessages,
          id,
          body,
          trigger,
          messageId,
        }) => ({
          body: {
            ...body,
            id,
            messages: chatMessages,
            trigger,
            messageId,
            clientNow: new Date().toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        }),
      }),
    []
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
  } = useChat({
    transport,
    onFinish: ({ messages: finished }) => {
      if (persistEnabled.current) {
        void persistMessages(finished);
      }
      if (messagesAddedMedication(finished) && userId) {
        void dispatch(fetchDashboardData(userId));
        void refreshUsage();
        toast.success("Medication added to your schedule");
      }
      const last = [...finished].reverse().find((m) => m.role === "assistant");
      const spoken = last ? messageText(last) : "";
      if (last && spoken.trim()) {
        if (autoSpeakRef.current) {
          void speakRef.current(last.id, spoken);
        } else {
          void prefetchSpeechRef.current(spoken);
        }
      }
    },
  });

  const busy = status === "submitted" || status === "streaming";
  const remaining = usage?.remaining ?? null;
  const outOfPrompts = remaining === 0;

  const amandaState: AmandaState = speechIn.listening
    ? "listening"
    : speechOut.speakingId
      ? "speaking"
      : busy
        ? "thinking"
        : "idle";

  // Cycle shimmer thinking phrases while waiting for first token
  useEffect(() => {
    if (!busy) {
      setThinkingIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingIdx((i) => (i + 1) % THINKING_PHRASES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [busy]);

  useEffect(() => {
    if (busy) speechOut.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stop only when busy flips on
  }, [busy]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      toast.error("Could not copy text");
    }
  };

  const toggleMic = () => {
    if (!amandaActive) return;
    if (!speechIn.supported) {
      toast.error("Voice input isn’t supported in this browser. Try Chrome.");
      return;
    }
    if (outOfPrompts || busy || !historyReady || switching) return;
    if (speechIn.listening) {
      speechIn.stop();
      setInterim("");
      return;
    }
    speechOut.stop();
    const started = speechIn.start();
    if (!started) {
      toast.error("Couldn’t start the microphone. Check permissions.");
    }
  };

  const toggleSpeak = async (id: string, text: string) => {
    if (!amandaActive) return;
    if (!speechOut.supported) {
      toast.error("Spoken answers aren’t supported in this browser.");
      return;
    }
    speechIn.stop();
    setInterim("");
    if (speechOut.speakingId === id || speechOut.loadingId === id) {
      speechOut.stop();
      return;
    }
    try {
      const ok = await speechOut.speak(id, text);
      if (!ok && speechOut.speakingId !== id) {
        toast.error("Couldn’t play that answer. Check your sound and try again.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Couldn’t play that answer. Check your sound and try again.");
    }
  };

  // Boot: restore last active chat or start empty
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let savedId: string | null = null;
        try {
          savedId = localStorage.getItem(ACTIVE_CHAT_KEY);
        } catch {
          savedId = null;
        }

        const listRes = await fetch("/api/ai/history", {
          headers: await authHeaders(),
          credentials: "include",
        });
        if (listRes.ok) {
          const data = (await listRes.json()) as { chats?: AiChatSummary[] };
          if (!cancelled) {
            setChatList(Array.isArray(data.chats) ? data.chats : []);
          }
        }

        if (savedId) {
          const res = await fetch(`/api/ai/history/${savedId}`, {
            headers: await authHeaders(),
            credentials: "include",
          });
          if (res.ok) {
            const data = (await res.json()) as {
              chat?: { id: string; messages: UIMessage[] };
            };
            if (!cancelled && data.chat) {
              chatIdRef.current = data.chat.id;
              setActiveChatId(data.chat.id);
              if (data.chat.messages?.length) {
                setMessages(data.chat.messages);
              }
            }
          } else {
            try {
              localStorage.removeItem(ACTIVE_CHAT_KEY);
            } catch {
              /* ignore */
            }
          }
        }
      } catch {
        /* start empty */
      } finally {
        if (!cancelled) {
          requestAnimationFrame(() => {
            persistEnabled.current = true;
            setHistoryReady(true);
          });
        }
      }
    })();
    void refreshUsage();
    return () => {
      cancelled = true;
      persistEnabled.current = false;
    };
  }, [setMessages, refreshUsage]);

  useEffect(() => {
    if (!historyReady || !persistEnabled.current || busy) return;
    if (messages.length === 0) return;
    const t = setTimeout(() => {
      void persistMessages(messages);
    }, 500);
    return () => clearTimeout(t);
  }, [messages, busy, historyReady, persistMessages]);

  useEffect(() => {
    if (!showScrollBtn) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, status, showScrollBtn]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distanceFromBottom > 140);
  };

  const scrollToBottom = () => {
    setShowScrollBtn(false);
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  };

  useEffect(() => {
    if (status === "ready" && messages.length > 0) {
      void refreshUsage();
    }
  }, [status, messages.length, refreshUsage]);

  // Home shortcuts: consume a one-shot prefilled prompt whenever AMANDA opens
  useEffect(() => {
    if (
      !amandaActive ||
      !historyReady ||
      switching ||
      busy ||
      outOfPrompts
    ) {
      return;
    }
    let prompt: string | null = null;
    try {
      prompt = sessionStorage.getItem(AMANDA_PREFILL_KEY);
      if (prompt) sessionStorage.removeItem(AMANDA_PREFILL_KEY);
    } catch {
      prompt = null;
    }
    if (!prompt?.trim()) return;
    void sendMessage({ text: prompt.trim() });
  }, [amandaActive, historyReady, switching, busy, outOfPrompts, sendMessage]);

  useEffect(() => {
    if (error) {
      const raw = error.message || "AI request failed";
      let message = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed?.error) message = parsed.error;
      } catch {
        /* plain text */
      }
      toast.error(message);
      clearError();
      void refreshUsage();
    }
  }, [error, clearError, refreshUsage]);

  const openHistory = () => {
    setHistoryOpen(true);
    void refreshChatList();
  };

  const startNewChat = async () => {
    if (busy || switching) return;
    setSwitching(true);
    try {
      if (messages.length > 0 && chatIdRef.current) {
        await persistMessages(messages);
      }
      chatIdRef.current = null;
      setActiveChatId(null);
      setMessages([]);
      setShowScrollBtn(false);
      try {
        localStorage.removeItem(ACTIVE_CHAT_KEY);
      } catch {
        /* ignore */
      }
      setHistoryOpen(false);
      window.setTimeout(() => textareaRef.current?.focus(), 60);
    } finally {
      setSwitching(false);
    }
  };

  const openChat = async (id: string) => {
    if (busy || switching || id === chatIdRef.current) {
      setHistoryOpen(false);
      return;
    }
    setSwitching(true);
    persistEnabled.current = false;
    try {
      if (messages.length > 0 && chatIdRef.current) {
        await persistMessages(messages);
      }
      const res = await fetch(`/api/ai/history/${id}`, {
        headers: await authHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to open chat");
      const data = (await res.json()) as {
        chat?: { id: string; messages: UIMessage[] };
      };
      if (!data.chat) throw new Error("Chat missing");
      chatIdRef.current = data.chat.id;
      setActiveChatId(data.chat.id);
      setMessages(data.chat.messages ?? []);
      setShowScrollBtn(false);
      try {
        localStorage.setItem(ACTIVE_CHAT_KEY, data.chat.id);
      } catch {
        /* ignore */
      }
      setHistoryOpen(false);
    } catch {
      toast.error("Could not open that chat");
    } finally {
      requestAnimationFrame(() => {
        persistEnabled.current = true;
        setSwitching(false);
      });
    }
  };

  const deleteChat = async (id: string) => {
    try {
      const res = await fetch(`/api/ai/history/${id}`, {
        method: "DELETE",
        headers: await authHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("delete failed");
      setChatList((prev) => prev.filter((c) => c.id !== id));
      if (chatIdRef.current === id) {
        chatIdRef.current = null;
        setActiveChatId(null);
        setMessages([]);
        try {
          localStorage.removeItem(ACTIVE_CHAT_KEY);
        } catch {
          /* ignore */
        }
      }
      toast.success("Chat deleted");
    } catch {
      toast.error("Could not delete chat");
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    speechIn.stop();
    const text = `${input}${interim ? ` ${interim}` : ""}`.trim();
    if (!text || busy || outOfPrompts || !historyReady || switching) return;
    setInput("");
    setInterim("");
    setShowScrollBtn(false);
    speechOut.stop();
    await sendMessage({ text });
  };

  const ask = async (text: string) => {
    if (busy || outOfPrompts || !historyReady || switching) return;
    speechIn.stop();
    setInput("");
    setInterim("");
    setShowScrollBtn(false);
    speechOut.stop();
    await sendMessage({ text });
  };

  const handleQuickAction = (action: QuickAction) => {
    if (action.prefillOnly) {
      setInput(action.prompt);
      window.setTimeout(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }, 20);
      return;
    }
    void ask(action.prompt);
  };

  const drugNames = usage?.drugNames ?? [];
  const quickActions = useMemo(() => buildQuickActions(drugNames), [drugNames]);
  const hideComposer = outOfPrompts && messages.length === 0;

  const lastMessage = messages[messages.length - 1];
  const lastAssistantText =
    lastMessage?.role === "assistant" ? messageText(lastMessage) : "";
  const followUps = useMemo(
    () =>
      !busy && lastMessage?.role === "assistant" && lastAssistantText.trim()
        ? buildFollowUps(lastAssistantText, drugNames)
        : [],
    [busy, lastMessage?.role, lastAssistantText, drugNames]
  );

  const statusLabel = speechIn.listening
    ? "Listening…"
    : speechOut.speakingId
      ? "Speaking…"
      : busy
        ? "Thinking…"
        : drugNames.length
          ? "Regimen synced"
          : "Medication Intelligence";

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={stagger}
      className="relative flex h-full w-full flex-col overflow-hidden bg-soft-canvas px-3 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-5 font-jakarta text-soft-ink ss:px-7 md:px-10 md:pb-8 md:pt-8"
    >
      {/* Top intelligence bar */}
      <motion.header
        variants={rise}
        className="relative z-10 mb-3 flex items-center justify-between gap-2"
      >
        <AmandaWordmark
          size="md"
          state={amandaState}
          pulse={amandaState === "idle"}
          subtitle={statusLabel}
          className="min-w-0"
        />

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleAutoSpeak}
            aria-pressed={autoSpeak}
            title={
              autoSpeak
                ? "Auto-speak enabled — replies read aloud"
                : "Enable auto-speak for replies"
            }
            aria-label={autoSpeak ? "Disable auto-speak" : "Enable auto-speak"}
            className={`ndo-press inline-flex size-9 items-center justify-center rounded-xl border text-[12px] font-semibold shadow-soft-sm ${
              autoSpeak
                ? "border-[#002860] bg-[#002860] text-white"
                : "border-black/[0.06] bg-white text-soft-muted hover:text-soft-ink"
            }`}
          >
            <AudioLines className="size-4" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={() => void startNewChat()}
            disabled={busy || switching}
            className="ndo-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.06] bg-white px-3 text-[12px] font-semibold text-soft-ink shadow-soft-sm hover:bg-[#f7f9fc] disabled:opacity-45"
          >
            <Plus className="size-3.5" strokeWidth={2.25} />
            <span className="hidden ss:inline">New</span>
          </button>

          <button
            type="button"
            onClick={openHistory}
            className="ndo-press inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#002860] px-3 text-[12px] font-semibold text-white shadow-soft-sm hover:bg-[#1A4A8A]"
          >
            <History className="size-3.5 text-[#C5D8EC]" strokeWidth={2.1} />
            <span className="hidden ss:inline">History</span>
          </button>
        </div>
      </motion.header>

      {/* Expandable Regimen Context Strip */}
      <motion.div variants={rise} className="mb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setContextOpen((v) => !v)}
            aria-expanded={contextOpen}
            className="ndo-press inline-flex items-center gap-1.5 rounded-full border border-[#002860]/12 bg-white px-3 py-1 text-[11.5px] font-semibold text-soft-ink shadow-soft-sm hover:border-[#002860]/30"
          >
            <span
              className={`size-1.5 rounded-full ${
                drugNames.length ? "bg-[#002860]" : "bg-soft-muted/50"
              }`}
              aria-hidden="true"
            />
            <Pill className="size-3 text-[#002860]" strokeWidth={2} />
            <span>
              {drugNames.length
                ? `${drugNames.length} med${drugNames.length === 1 ? "" : "s"} in context`
                : "No meds synced yet"}
            </span>
            <ChevronDown
              className={`size-3 text-soft-muted transition-transform duration-200 ${
                contextOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {outOfPrompts ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe4ee] px-2.5 py-1 text-[11px] font-semibold text-[#8a3d5a]">
              Resting today
            </span>
          ) : null}
        </div>

        <AnimatePresence initial={false}>
          {contextOpen ? (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: ndoEase }}
              className="mt-2 flex flex-wrap items-center gap-1.5 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-soft-sm"
            >
              {drugNames.length ? (
                <>
                  {drugNames.map((name) => (
                    <span
                      key={name}
                      className="rounded-full bg-[#E8EEF5] px-2.5 py-1 text-[11.5px] font-semibold capitalize text-[#002860]"
                    >
                      {name}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => dispatch(setActiveTab("Drugs"))}
                    className="ml-auto text-[11.5px] font-semibold text-soft-primary hover:underline"
                  >
                    Manage meds
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[12px] text-soft-muted">
                  <span>
                    Ask AMANDA to add one right here, or add from your Drugs
                    tab.
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch(setActiveTab("Drugs"))}
                    className="font-semibold text-soft-primary hover:underline"
                  >
                    Open Drugs
                  </button>
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>

      {/* Main chat canvas */}
      <motion.div
        variants={rise}
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-soft"
      >
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 ss:px-7 ss:py-6"
        >
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
            {!historyReady || switching ? (
              <div className="flex flex-1 items-center justify-center gap-3 text-[13px] text-soft-muted">
                <AmandaMark className="size-8" state="thinking" />
                <span className="am6-shimmer-text font-semibold">
                  {switching ? "Opening conversation…" : "Warming up AMANDA 6…"}
                </span>
              </div>
            ) : messages.length === 0 ? (
              <motion.div
                className="my-auto flex flex-col items-center py-6 text-center"
                initial="hidden"
                animate="show"
                variants={stagger}
              >
                <motion.div variants={rise} className="relative mb-5">
                  <AmandaMark className="size-16" pulse />
                </motion.div>

                {outOfPrompts ? (
                  <motion.div variants={rise} className="max-w-md">
                    <h2 className="text-[20px] font-extrabold tracking-tight text-soft-ink">
                      AMANDA 6 is resting for today
                    </h2>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-soft-muted">
                      Come back tomorrow, or revisit an earlier conversation in
                      your history.
                    </p>
                    <button
                      type="button"
                      onClick={openHistory}
                      className="ndo-press mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#002860] px-4 py-2.5 text-[13px] font-semibold text-white shadow-soft-sm hover:bg-[#1A4A8A]"
                    >
                      <History className="size-4 text-[#C5D8EC]" />
                      Open history
                    </button>
                  </motion.div>
                ) : (
                  <>
                    <motion.div variants={rise} className="max-w-lg">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#3A5F8C]">
                        Medication Assistant
                      </p>
                      <h2 className="mt-2 text-[22px] font-extrabold tracking-[-0.03em] text-soft-ink ss:text-[26px]">
                        How can I help with your meds?
                      </h2>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-soft-muted">
                        Ask about interactions, missed doses, or side effects —
                        or type a prescription to schedule it. Educational only.
                      </p>
                    </motion.div>

                    <div className="mt-7 grid w-full max-w-2xl gap-2.5 ss:grid-cols-2">
                      {quickActions.map((action, i) => {
                        const Icon = action.icon;
                        return (
                          <motion.button
                            key={action.id}
                            type="button"
                            disabled={busy}
                            onClick={() => handleQuickAction(action)}
                            initial={reduce ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: reduce ? 0 : 0.26,
                              delay: reduce ? 0 : 0.06 + i * 0.045,
                              ease: ndoEase,
                            }}
                            className="ndo-press group flex items-start gap-3 rounded-2xl border border-black/[0.06] bg-[#F4F6FA] p-3.5 text-left transition-colors hover:border-[#002860]/25 hover:bg-white hover:shadow-soft-sm disabled:opacity-45"
                          >
                            <span
                              className={`grid size-9 shrink-0 place-items-center rounded-xl ${action.tint}`}
                            >
                              <Icon className="size-4" strokeWidth={2} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-soft-muted">
                                {action.eyebrow}
                              </p>
                              <p className="mt-0.5 text-[13px] font-semibold leading-snug text-soft-ink">
                                {action.title}
                              </p>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </>
                )}
              </motion.div>
            ) : (
              <div className="space-y-6 pb-2">
                <AnimatePresence initial={false}>
                  {messages.map((m, idx) => {
                    const text = messageText(m);
                    const isUser = m.role === "user";
                    const isLast = idx === messages.length - 1;
                    const speaking = speechOut.speakingId === m.id;
                    const loadingSpeech = speechOut.loadingId === m.id;
                    const toolParts = !isUser ? getAddMedParts(m) : [];
                    const isStreamingThis =
                      busy && isLast && m.role === "assistant";

                    return (
                      <motion.div
                        key={m.id}
                        initial={reduce ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: reduce ? 0 : 0.24,
                          ease: ndoEase,
                        }}
                        className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                      >
                        {isUser ? (
                          <div className="max-w-[88%] rounded-2xl rounded-br-md bg-[#072244] px-4 py-3 text-[14px] leading-relaxed text-white shadow-soft-sm ss:max-w-[74%]">
                            <p className="whitespace-pre-wrap">{text}</p>
                          </div>
                        ) : (
                          <div className="flex w-full max-w-2xl items-start gap-3">
                            <AmandaMark
                              className="mt-0.5 size-7 shrink-0"
                              state={
                                speaking
                                  ? "speaking"
                                  : isStreamingThis
                                    ? "thinking"
                                    : "idle"
                              }
                            />
                            <div className="min-w-0 flex-1">
                              {toolParts.map((part, pIdx) => {
                                const state = (part as { state?: string }).state || "";
                                const output = (
                                  part as { output?: AddMedOutput; result?: AddMedOutput }
                                ).output ?? (part as { result?: AddMedOutput }).result;
                                return (
                                  <AddMedicationToolCard
                                    key={`${m.id}-tool-${pIdx}`}
                                    state={state}
                                    output={output}
                                    onViewDrugs={() => dispatch(setActiveTab("Drugs"))}
                                  />
                                );
                              })}

                              {text.trim() ? (
                                <div className="ai-md text-[14.5px] leading-[1.65] text-soft-ink [&_a]:font-medium [&_a]:text-[#002860] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[#002860]/30 [&_blockquote]:pl-3 [&_blockquote]:text-soft-muted [&_code]:rounded-md [&_code]:bg-[#E8EEF5] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[12.5px] [&_h1]:mb-2 [&_h1]:mt-3 [&_h1]:text-[16px] [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-[15px] [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:mt-2.5 [&_h3]:text-[14px] [&_h3]:font-semibold [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_strong]:text-[#031428] [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5">
                                  <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    rehypePlugins={[rehypeSanitize]}
                                    components={{
                                      a: ({ href, children, ...props }) => (
                                        <a
                                          {...props}
                                          href={href}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                        >
                                          {children}
                                        </a>
                                      ),
                                    }}
                                  >
                                    {text}
                                  </ReactMarkdown>
                                </div>
                              ) : null}

                              {text.trim() && !isStreamingThis ? (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void toggleSpeak(m.id, text)}
                                    className={`ndo-press inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold ${
                                      speaking || loadingSpeech
                                        ? "bg-[#002860] text-white"
                                        : "text-soft-muted hover:bg-soft-canvas hover:text-soft-ink"
                                    }`}
                                    aria-label={
                                      speaking || loadingSpeech
                                        ? "Stop speaking"
                                        : "Hear answer"
                                    }
                                  >
                                    {loadingSpeech ? (
                                      <Loader2
                                        className="size-3.5 animate-spin"
                                        strokeWidth={2.2}
                                      />
                                    ) : speaking ? (
                                      <>
                                        <AcousticWave />
                                        <VolumeX className="size-3.5" strokeWidth={2.1} />
                                      </>
                                    ) : (
                                      <Volume2 className="size-3.5" strokeWidth={2.1} />
                                    )}
                                    {loadingSpeech
                                      ? "Preparing…"
                                      : speaking
                                        ? "Stop"
                                        : "Hear"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleCopy(m.id, text)}
                                    className="ndo-press inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-soft-muted hover:bg-soft-canvas hover:text-soft-ink"
                                    aria-label="Copy answer"
                                  >
                                    {copiedId === m.id ? (
                                      <>
                                        <Check className="size-3.5 text-[#002860]" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="size-3.5" />
                                        Copy
                                      </>
                                    )}
                                  </button>

                                  {isLast && !outOfPrompts ? (
                                    <button
                                      type="button"
                                      onClick={() => void regenerate()}
                                      className="ndo-press inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-soft-muted hover:bg-soft-canvas hover:text-soft-ink"
                                      aria-label="Regenerate answer"
                                    >
                                      <RefreshCw className="size-3" strokeWidth={2.1} />
                                      Retry
                                    </button>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Thinking indicator when waiting for first token */}
                {(() => {
                  const last = messages[messages.length - 1];
                  const lastText = last ? messageText(last) : "";
                  const hasRunningTool =
                    last &&
                    getAddMedParts(last).some((p) => {
                      const st = (p as { state?: string }).state;
                      return st === "input-streaming" || st === "input-available";
                    });
                  const waiting =
                    busy &&
                    !hasRunningTool &&
                    (messages.length === 0 ||
                      last?.role === "user" ||
                      (last?.role === "assistant" && !lastText.trim()));
                  return waiting ? (
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-3"
                    >
                      <AmandaMark className="size-7 shrink-0" state="thinking" />
                      <span className="am6-shimmer-text text-[13.5px] font-semibold">
                        {THINKING_PHRASES[thinkingIdx]}
                      </span>
                    </motion.div>
                  ) : null;
                })()}

                {/* Smart follow-up chips */}
                {followUps.length > 0 && !outOfPrompts ? (
                  <div className="flex flex-wrap gap-1.5 pl-10 pt-1">
                    {followUps.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => void ask(chip)}
                        className="ndo-press rounded-full border border-[#002860]/12 bg-[#F4F6FA] px-3 py-1.5 text-[12px] font-semibold text-[#002860] hover:border-[#002860]/30 hover:bg-[#E8EEF5]"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Scroll-to-bottom floating button */}
        <AnimatePresence>
          {showScrollBtn ? (
            <motion.button
              type="button"
              onClick={scrollToBottom}
              aria-label="Scroll to latest message"
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.94 }}
              transition={{ duration: 0.18, ease: ndoEase }}
              className="ndo-press absolute bottom-[88px] right-5 z-20 grid size-9 place-items-center rounded-full border border-black/[0.08] bg-white text-soft-ink shadow-soft-float hover:bg-[#f4f7fb]"
            >
              <ArrowDown className="size-4" strokeWidth={2.2} />
            </motion.button>
          ) : null}
        </AnimatePresence>

        {/* Floating Glass Composer */}
        {!hideComposer ? (
          <form
            onSubmit={onSubmit}
            className="shrink-0 border-t border-black/[0.05] bg-white/95 px-3 py-3 backdrop-blur-md ss:px-5"
          >
            <div className="mx-auto max-w-3xl">
              {outOfPrompts ? (
                <p className="mb-2 rounded-xl bg-[#ffe4ee] px-3 py-2 text-center text-[12px] font-semibold text-[#8a3d5a]">
                  AMANDA 6 is resting for today — check back tomorrow.
                </p>
              ) : null}

              {speechIn.listening ? (
                <div className="mb-2 flex items-center justify-center gap-2.5 rounded-xl border border-[#002860]/15 bg-[#E8EEF5] px-3 py-2 text-[12px] font-semibold text-[#002860]">
                  <AcousticWave />
                  <span className="truncate">
                    {interim || "Listening… tap mic when you’re done"}
                  </span>
                </div>
              ) : null}

              <div className="am6-composer-glow flex items-end gap-1.5 rounded-2xl border border-black/[0.09] bg-[#f7f9fc] p-1.5 pl-3">
                <label htmlFor="amanda-composer" className="sr-only">
                  Message AMANDA 6
                </label>
                <textarea
                  id="amanda-composer"
                  ref={textareaRef}
                  value={
                    speechIn.listening && interim
                      ? `${input}${input.trim() ? " " : ""}${interim}`
                      : input
                  }
                  onChange={(e) => {
                    setInterim("");
                    setInput(e.target.value);
                  }}
                  rows={1}
                  disabled={outOfPrompts || !historyReady || switching}
                  placeholder={
                    outOfPrompts
                      ? "Back tomorrow…"
                      : speechIn.listening
                        ? "Speak your question…"
                        : drugNames.length
                          ? "Ask about your meds, or add one…"
                          : "Ask about a drug, or type “add …”"
                  }
                  className="am6-autogrow resize-none bg-transparent py-2 text-[14px] text-soft-ink outline-none placeholder:text-soft-muted/80 disabled:cursor-not-allowed disabled:opacity-60"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      const native = e.nativeEvent;
                      if (native.isComposing || native.keyCode === 229) return;
                      speechIn.stop();
                      void onSubmit(e);
                    }
                  }}
                />

                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={outOfPrompts || busy || !historyReady || switching}
                  className={`ndo-press flex size-10 shrink-0 items-center justify-center rounded-xl disabled:cursor-not-allowed disabled:opacity-40 ${
                    speechIn.listening
                      ? "bg-[#ffe4ee] text-[#8a3d5a] shadow-soft-sm"
                      : "text-soft-muted hover:bg-white hover:text-[#002860]"
                  }`}
                  aria-label={
                    speechIn.listening ? "Stop voice input" : "Start voice input"
                  }
                  aria-pressed={speechIn.listening}
                  title={
                    speechIn.supported
                      ? speechIn.listening
                        ? "Stop recording"
                        : "Speak your question"
                      : "Voice input not supported here"
                  }
                >
                  <Mic className="size-4" strokeWidth={2.2} />
                </button>

                {busy ? (
                  <button
                    type="button"
                    onClick={() => stop()}
                    className="ndo-press flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#002860] text-white shadow-soft-sm hover:bg-[#1A4A8A]"
                    aria-label="Stop generating"
                    title="Stop generating"
                  >
                    <Square className="size-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={
                      !(input.trim() || interim.trim()) ||
                      outOfPrompts ||
                      !historyReady ||
                      switching
                    }
                    className="ndo-press flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#002860] text-white shadow-soft-sm hover:bg-[#1A4A8A] disabled:cursor-not-allowed disabled:opacity-35"
                    aria-label="Send message"
                  >
                    <ArrowUp className="size-[18px]" strokeWidth={2.4} />
                  </button>
                )}
              </div>

              <p className="mt-1.5 text-center text-[10.5px] text-soft-muted/75">
                Educational guidance only — confirm personal changes with a
                pharmacist or clinician.
              </p>
            </div>
          </form>
        ) : null}
      </motion.div>

      <ChatHistoryPanel
        open={historyOpen}
        loading={listLoading}
        chats={chatList}
        activeChatId={activeChatId}
        onClose={() => setHistoryOpen(false)}
        onNewChat={() => void startNewChat()}
        onSelect={(id) => void openChat(id)}
        onDelete={(id) => void deleteChat(id)}
      />
    </motion.div>
  );
}
