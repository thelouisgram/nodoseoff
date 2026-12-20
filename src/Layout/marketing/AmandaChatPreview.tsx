"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUp,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Mic,
  Pill,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { m, useLandingVariants, viewOnce } from "@/components/landing/motion";
import AmandaMark, { AmandaWordmark } from "./AmandaMark";

export type AmandaScenarioId =
  | "food"
  | "interactions"
  | "missed"
  | "add"
  | "next";

export type AmandaScenario = {
  id: AmandaScenarioId;
  chip: string;
  user: string;
  thinking: string;
  reply: string;
  contextTag: string;
  toolCard?: {
    drug: string;
    detail: string;
    times: string[];
    range: string;
  };
};

export const AMANDA_SCENARIOS: AmandaScenario[] = [
  {
    id: "food",
    chip: "Food & timing",
    user: "Can I take my evening lisinopril with dinner?",
    thinking: "Checking your evening regimen…",
    reply:
      "Yes — lisinopril works fine with or without food. Taking it with dinner is a great anchor so you don’t miss your 8:00 PM slot.",
    contextTag: "Lisinopril · 8:00 PM",
  },
  {
    id: "interactions",
    chip: "Interactions",
    user: "Any issues taking ibuprofen with my current meds?",
    thinking: "Scanning active meds & allergies…",
    reply:
      "Better to check first — NSAIDs like ibuprofen can blunt lisinopril and raise kidney strain. Paracetamol is usually a gentler pick for occasional aches.",
    contextTag: "3 active meds scanned",
  },
  {
    id: "add",
    chip: "Add a med",
    user: "Add amoxicillin oral twice daily for 7 days",
    thinking: "Checking allergies & building schedule…",
    reply:
      "Done — I checked your allergy list and added amoxicillin to your schedule. Reminders are set for morning and evening.",
    contextTag: "Allergy check passed",
    toolCard: {
      drug: "Amoxicillin",
      detail: "Oral · Twice daily (BID)",
      times: ["08:00", "20:00"],
      range: "7-day course",
    },
  },
  {
    id: "missed",
    chip: "Missed dose",
    user: "I forgot my morning metformin 3 hours ago.",
    thinking: "Reviewing dose spacing…",
    reply:
      "Take it with a snack as soon as you remember — unless it’s almost time for your next dose. Don’t double up.",
    contextTag: "Metformin · 8:00 AM",
  },
  {
    id: "next",
    chip: "Next dose",
    user: "When is my next dose?",
    thinking: "Syncing live schedule clock…",
    reply:
      "Your next one is lisinopril at 8:00 PM — about 42 minutes from now. I’ll keep it ready in your Today list.",
    contextTag: "Live clock synced",
  },
];

type Props = {
  featured?: boolean;
  wide?: boolean;
  surface?: "dark" | "light";
  activeId?: AmandaScenarioId;
  onSelectScenario?: (id: AmandaScenarioId) => void;
};

export default function AmandaChatPreview({
  featured = false,
  wide = false,
  surface = "dark",
  activeId: controlledId,
  onSelectScenario,
}: Props) {
  const { fadeUp } = useLandingVariants();
  const reduce = useReducedMotion();
  const [internalId, setInternalId] = useState<AmandaScenarioId>("food");
  const activeId = controlledId ?? internalId;
  const scenario = useMemo(
    () =>
      AMANDA_SCENARIOS.find((s) => s.id === activeId) ?? AMANDA_SCENARIOS[0],
    [activeId]
  );

  const [phase, setPhase] = useState<"thinking" | "streaming" | "done">(
    reduce ? "done" : "thinking"
  );
  const [shownWords, setShownWords] = useState<number>(reduce ? 999 : 0);

  const words = useMemo(() => scenario.reply.split(" "), [scenario.reply]);

  useEffect(() => {
    if (reduce) {
      setPhase("done");
      setShownWords(words.length);
      return;
    }

    setPhase("thinking");
    setShownWords(0);

    const thinkTimer = window.setTimeout(() => {
      setPhase("streaming");
    }, 480);

    return () => window.clearTimeout(thinkTimer);
  }, [scenario.id, reduce, words.length]);

  useEffect(() => {
    if (reduce || phase !== "streaming") return;
    if (shownWords >= words.length) {
      setPhase("done");
      return;
    }
    const tick = window.setTimeout(() => {
      setShownWords((n) => Math.min(words.length, n + 2));
    }, 32);
    return () => window.clearTimeout(tick);
  }, [phase, shownWords, words.length, reduce]);

  const handleSelect = (id: AmandaScenarioId) => {
    setInternalId(id);
    onSelectScenario?.(id);
  };

  const dark = surface === "dark";
  const streamedText =
    phase === "done" ? scenario.reply : words.slice(0, shownWords).join(" ");

  const widthClass = wide
    ? "max-w-[780px]"
    : featured
      ? "max-w-[560px]"
      : "max-w-[520px]";

  return (
    <m.div
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={viewOnce}
      className={`relative mx-auto w-full ${widthClass}`}
    >
      <div
        className={`relative overflow-hidden rounded-3xl border ${
          dark
            ? "border-white/[0.1] bg-[#061c34] text-white shadow-[0_28px_64px_-28px_rgba(3,20,40,0.65)]"
            : "border-[#002860]/[0.08] bg-white text-soft-ink shadow-[0_20px_50px_-28px_rgba(0,40,96,0.22)]"
        }`}
      >
        {/* Top chrome */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-4 py-3.5 ss:px-6 ${
            dark ? "border-white/[0.08]" : "border-black/[0.06]"
          }`}
        >
          <AmandaWordmark
            onDark={dark}
            size="sm"
            state={
              phase === "thinking" || phase === "streaming"
                ? "thinking"
                : "idle"
            }
            pulse={phase === "done"}
            subtitle="Medication Assistant"
          />
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              dark
                ? "border-white/[0.14] bg-white/[0.07] text-[#C5D8EC]"
                : "border-[#002860]/12 bg-[#E8EEF5] text-[#002860]"
            }`}
          >
            <Pill className="size-3" strokeWidth={2} />
            3 meds synced
          </span>
        </div>

        {/* Scenario switcher */}
        <div
          role="tablist"
          aria-label="Preview AMANDA 6 scenarios"
          className={`flex gap-1.5 overflow-x-auto border-b px-4 py-2.5 [-ms-overflow-style:none] [scrollbar-width:none] ss:px-6 [&::-webkit-scrollbar]:hidden ${
            dark
              ? "border-white/[0.07] bg-white/[0.025]"
              : "border-black/[0.05] bg-[#F4F6FA]"
          }`}
        >
          {AMANDA_SCENARIOS.map((item) => {
            const active = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelect(item.id)}
                className={`ndo-press shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-colors ${
                  active
                    ? dark
                      ? "bg-white text-[#002860]"
                      : "bg-[#002860] text-white"
                    : dark
                      ? "border border-white/[0.12] bg-white/[0.04] text-white/75 hover:bg-white/[0.1] hover:text-white"
                      : "border border-black/[0.06] bg-white text-soft-muted hover:text-[#002860]"
                }`}
              >
                {item.chip}
              </button>
            );
          })}
        </div>

        {/* Live conversation stage */}
        <div
          className={`flex flex-col justify-between gap-5 px-4 py-5 ss:px-6 ${
            wide
              ? "min-h-[250px] ss:py-7"
              : featured
                ? "min-h-[260px] ss:py-6"
                : "min-h-[240px]"
          }`}
          aria-live="polite"
        >
          <div className="space-y-4">
            {/* User bubble */}
            <div className="flex justify-end">
              <p
                className={`max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[13.5px] font-medium leading-relaxed ${
                  dark
                    ? "bg-[#1A4A8A] text-white"
                    : "bg-[#002860] text-white"
                }`}
              >
                {scenario.user}
              </p>
            </div>

            {/* AMANDA reply */}
            <div className="flex items-start gap-3">
              <AmandaMark
                className="mt-0.5 size-7 shrink-0"
                onDark={dark}
                state={
                  phase === "thinking" || phase === "streaming"
                    ? "thinking"
                    : "idle"
                }
              />
              <div className="min-w-0 flex-1 space-y-2.5">
                {phase === "thinking" ? (
                  <p
                    className={`pt-1 text-[13.5px] font-semibold ${
                      dark ? "am6-shimmer-text--dark" : "am6-shimmer-text"
                    }`}
                  >
                    {scenario.thinking}
                  </p>
                ) : (
                  <>
                    <p
                      className={`text-[14px] leading-relaxed ${
                        dark ? "text-white/90" : "text-soft-ink/90"
                      }`}
                    >
                      {streamedText}
                      {phase === "streaming" ? (
                        <span
                          aria-hidden="true"
                          className={`ml-1 inline-block h-3.5 w-1.5 rounded-sm align-middle ${
                            dark ? "bg-[#9AB8DC]" : "bg-[#002860]"
                          }`}
                        />
                      ) : null}
                    </p>

                    {scenario.toolCard && phase === "done" ? (
                      <div
                        className={`rounded-2xl border p-3.5 ${
                          dark
                            ? "border-white/[0.14] bg-white/[0.06]"
                            : "border-[#002860]/12 bg-[#E8EEF5]/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] ${
                              dark ? "text-[#C5D8EC]" : "text-[#002860]"
                            }`}
                          >
                            <CheckCircle2
                              className="size-3.5"
                              strokeWidth={2.25}
                            />
                            Scheduled
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              dark ? "text-white/65" : "text-soft-muted"
                            }`}
                          >
                            <CalendarCheck2 className="size-3" />
                            {scenario.toolCard.range}
                          </span>
                        </div>
                        <p
                          className={`mt-1.5 text-[14.5px] font-bold ${
                            dark ? "text-white" : "text-soft-ink"
                          }`}
                        >
                          {scenario.toolCard.drug}
                        </p>
                        <p
                          className={`text-[12px] ${
                            dark ? "text-white/65" : "text-soft-muted"
                          }`}
                        >
                          {scenario.toolCard.detail}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {scenario.toolCard.times.map((t) => (
                            <span
                              key={t}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                dark
                                  ? "bg-white/10 text-white"
                                  : "border border-[#002860]/10 bg-white text-[#002860]"
                              }`}
                            >
                              <Clock
                                className={`size-3 ${
                                  dark ? "text-[#9AB8DC]" : "text-[#1A4A8A]"
                                }`}
                              />
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {phase === "done" ? (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            dark
                              ? "border-white/[0.12] bg-white/[0.05] text-white/70"
                              : "border-[#002860]/10 bg-[#F4F6FA] text-soft-muted"
                          }`}
                        >
                          <ShieldCheck
                            className={`size-3 ${
                              dark ? "text-[#9AB8DC]" : "text-[#002860]"
                            }`}
                          />
                          {scenario.contextTag}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            dark ? "text-white/50" : "text-soft-muted"
                          }`}
                        >
                          <Volume2 className="size-3" />
                          Voice ready
                        </span>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Interactive composer bar preview */}
          <div
            className={`flex items-center gap-2 rounded-2xl border py-1.5 pl-4 pr-1.5 ${
              dark
                ? "border-white/[0.1] bg-white/[0.04]"
                : "border-black/[0.07] bg-[#F4F6FA]"
            }`}
          >
            <p
              className={`min-w-0 flex-1 truncate text-[13px] ${
                dark ? "text-white/45" : "text-soft-muted/75"
              }`}
            >
              Ask about interactions, doses, or add a med…
            </p>
            <span
              className={`grid size-8 place-items-center rounded-xl ${
                dark ? "text-white/55" : "text-soft-muted"
              }`}
              aria-hidden="true"
            >
              <Mic className="size-3.5" strokeWidth={2} />
            </span>
            <span
              className={`grid size-8 place-items-center rounded-xl ${
                dark ? "bg-white text-[#002860]" : "bg-[#002860] text-white"
              }`}
              aria-hidden="true"
            >
              <ArrowUp className="size-4" strokeWidth={2.4} />
            </span>
          </div>
        </div>
      </div>
    </m.div>
  );
}
