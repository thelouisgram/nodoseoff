"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  AudioLines,
  CalendarPlus,
  Clock,
  Pill,
  ShieldCheck,
} from "lucide-react";
import MarketingPage from "@/components/landing/MarketingPage";
import AmandaChatPreview, {
  type AmandaScenarioId,
} from "@/Layout/marketing/AmandaChatPreview";
import AmandaMark, { AmandaWordmark } from "@/Layout/marketing/AmandaMark";
import { m, useLandingVariants, viewOnce } from "@/components/landing/motion";

const bento = [
  {
    icon: Pill,
    eyebrow: "Memory",
    title: "Your regimen stays loaded",
    desc: "Active medications, doses, allergies, and side-effect notes sit behind every reply — no copying drug lists into a generic chatbot.",
    accent: "bg-[#E8EEF5] text-[#002860]",
  },
  {
    icon: CalendarPlus,
    eyebrow: "Actions",
    title: "Natural-language scheduling",
    desc: "Type or say “add rifampicin oral bd for 3 weeks.” AMANDA checks your allergy list first, then builds your daily reminders.",
    accent: "bg-[#E8EEF5] text-[#1A4A8A]",
  },
  {
    icon: AudioLines,
    eyebrow: "Voice",
    title: "Speak & listen hands-free",
    desc: "Dictate a question in bed or tap Hear on any answer for calm neural speech — cached so replays are instant.",
    accent: "bg-[#E8EEF5] text-[#002860]",
  },
  {
    icon: Activity,
    eyebrow: "Patterns",
    title: "Side-effect & mood awareness",
    desc: "Ask which symptom shows up most since starting a new prescription — answers draw directly from your logged journal.",
    accent: "bg-[#EEE8FF] text-[#4B3B7C]",
  },
  {
    icon: Clock,
    eyebrow: "Live clock",
    title: "Real-time dose countdowns",
    desc: "Ask “when is my next dose?” for an exact countdown synced to your local timezone and schedule.",
    accent: "bg-[#F6E7D8] text-[#6D4F32]",
  },
  {
    icon: ShieldCheck,
    eyebrow: "Guardrails",
    title: "Pharmacy lane, educational only",
    desc: "Focused tightly on medication clarity, timing, interactions, and storage — designed to complement your clinician, never replace one.",
    accent: "bg-[#E8EEF5] text-[#0B1A2E]",
  },
];

const tryPrompts: { label: string; id: AmandaScenarioId }[] = [
  { label: "Can I take my evening lisinopril with dinner?", id: "food" },
  { label: "Any issues taking ibuprofen with my current meds?", id: "interactions" },
  { label: "Add amoxicillin oral twice daily for 7 days", id: "add" },
  { label: "I forgot my morning metformin 3 hours ago.", id: "missed" },
  { label: "When is my next dose?", id: "next" },
];

export default function AmandaPage() {
  const { fadeUp, stagger, heroStagger, heroItem } = useLandingVariants();
  const [scenarioId, setScenarioId] = useState<AmandaScenarioId>("food");
  const previewRef = useRef<HTMLDivElement>(null);

  const runPrompt = (id: AmandaScenarioId) => {
    setScenarioId(id);
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <MarketingPage
      title="AMANDA 6 Medication AI Search"
      description="AMANDA 6 is NoDoseOff’s medication assistant — ask about interactions, missed doses, storage, and side effects, or add meds by voice and text."
      path="/amanda"
      jsonLd
      keywords="medication AI search, AI medication assistant, ask AI about drugs, medication chatbot, AMANDA 6"
    >
      {/* Navy Flagship Hero */}
      <section className="am6-mesh-stage relative overflow-hidden pb-16 pt-28 text-white ss:pb-24 ss:pt-32">
        <div
          aria-hidden="true"
          className="am6-dot-grid pointer-events-none absolute inset-0 opacity-60"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 ss:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-10 lg:gap-12">
          <m.div
            variants={heroStagger}
            initial="hidden"
            animate="show"
            className="max-w-xl"
          >
            <m.div variants={heroItem}>
              <AmandaWordmark
                onDark
                size="sm"
                pulse
                className="rounded-full border border-white/[0.12] bg-white/[0.06] py-1.5 pl-1.5 pr-3.5 backdrop-blur-sm"
              />
            </m.div>

            <m.h1
              variants={heroItem}
              className="mt-5 text-[2.35rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-white ss:text-[2.9rem] md:text-[3.1rem]"
            >
              Medication AI,{" "}
              <span className="text-[#9AB8DC]">built on your schedule.</span>
            </m.h1>

            <m.p
              variants={heroItem}
              className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70 ss:text-[16px]"
            >
              Ask about interactions, missed doses, storage, and side effects —
              or tell AMANDA 6 to add a new course by voice or text. Educational
              only. Included free in your account.
            </m.p>

            <m.div
              variants={heroItem}
              className="mt-8 flex flex-col gap-3 ss:flex-row ss:items-center"
            >
              <Link
                href="/signup"
                className="ndo-press group inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3.5 text-[15px] font-bold text-[#002860] hover:bg-[#E8EEF5]"
              >
                Start free with AMANDA 6
                <ArrowRight className="ndo-arrow size-4" />
              </Link>
              <Link
                href="/features"
                className="ndo-press inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-7 py-3.5 text-[14px] font-semibold text-white hover:bg-white/[0.16]"
              >
                All features
              </Link>
            </m.div>
          </m.div>

          <div
            ref={previewRef}
            className="w-full justify-self-center md:justify-self-end"
          >
            <AmandaChatPreview
              featured
              surface="dark"
              activeId={scenarioId}
              onSelectScenario={setScenarioId}
            />
          </div>
        </div>
      </section>

      {/* Capabilities Bento */}
      <section className="bg-white py-16 ss:py-24">
        <div className="mx-auto max-w-6xl px-4 ss:px-6">
          <m.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={viewOnce}
            className="max-w-2xl"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3A5F8C]">
              Capabilities
            </p>
            <h2 className="mt-3 text-[2rem] font-extrabold tracking-[-0.03em] text-soft-ink ss:text-[2.5rem]">
              More than chat — a real medication co-pilot
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-soft-muted">
              Every detail of AMANDA 6 is wired straight into your NoDoseOff
              schedule, allergy list, and voice tools.
            </p>
          </m.div>

          <m.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={viewOnce}
            className="mt-12 grid gap-4 ss:grid-cols-2 md:grid-cols-3"
          >
            {bento.map((item) => {
              const Icon = item.icon;
              return (
                <m.article
                  key={item.title}
                  variants={fadeUp}
                  className="ndo-lift group rounded-2xl border border-black/[0.06] bg-[#F4F6FA] p-6"
                >
                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ${item.accent}`}
                  >
                    <Icon className="size-[18px]" strokeWidth={1.85} />
                  </span>
                  <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-soft-muted">
                    {item.eyebrow}
                  </p>
                  <h3 className="mt-1.5 text-[1.15rem] font-bold tracking-tight text-soft-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-soft-muted">
                    {item.desc}
                  </p>
                </m.article>
              );
            })}
          </m.div>
        </div>
      </section>

      {/* Interactive Try-It Prompt Wall */}
      <section className="border-t border-black/[0.05] bg-soft-canvas py-16 ss:py-20">
        <div className="mx-auto max-w-6xl px-4 ss:px-6">
          <m.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={viewOnce}
            className="max-w-xl"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3A5F8C]">
              Try asking
            </p>
            <h2 className="mt-3 text-[2rem] font-extrabold tracking-[-0.03em] text-soft-ink ss:text-[2.4rem]">
              Tap a prompt to preview
            </h2>
            <p className="mt-2 text-[14px] text-soft-muted">
              Each question replays live inside the AMANDA 6 preview above.
            </p>
          </m.div>

          <m.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={viewOnce}
            className="mt-8 flex flex-wrap gap-2.5"
          >
            {tryPrompts.map((prompt) => {
              const active = scenarioId === prompt.id;
              return (
                <m.button
                  key={prompt.id}
                  type="button"
                  variants={fadeUp}
                  onClick={() => runPrompt(prompt.id)}
                  className={`ndo-press inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold shadow-soft-sm ${
                    active
                      ? "border-[#002860] bg-[#002860] text-white"
                      : "border-black/[0.06] bg-white text-soft-ink hover:border-[#002860]/30 hover:bg-[#E8EEF5]"
                  }`}
                >
                  <AmandaMark
                    className="size-4"
                    variant="face"
                    tone="current"
                  />
                  {prompt.label}
                </m.button>
              );
            })}
          </m.div>
        </div>
      </section>

      {/* Bottom Navy CTA Band */}
      <section className="bg-white py-16 ss:py-20">
        <div className="mx-auto max-w-6xl px-4 ss:px-6">
          <m.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={viewOnce}
            className="am6-mesh-stage relative overflow-hidden rounded-3xl border border-white/[0.08] px-7 py-10 text-white shadow-[0_24px_50px_-28px_rgba(3,20,40,0.65)] ss:px-10 ss:py-12"
          >
            <div className="relative flex flex-col items-center gap-8 ss:flex-row ss:items-center ss:justify-between ss:gap-10">
              <div className="flex w-full flex-col items-center gap-5 text-center ss:flex-row ss:items-center ss:text-left">
                <AmandaMark className="size-14 shrink-0" onDark pulse />
                <div className="max-w-md">
                  <h2 className="text-[1.75rem] font-extrabold tracking-tight">
                    Meet AMANDA 6 in your account
                  </h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/70">
                    Add your medications once. AMANDA 6 uses that context every
                    time you type or speak.
                  </p>
                </div>
              </div>
              <Link
                href="/signup"
                className="ndo-press group inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-[15px] font-bold text-[#002860] hover:bg-[#E8EEF5]"
              >
                Get started free
                <ArrowRight className="ndo-arrow size-4" />
              </Link>
            </div>
          </m.div>
        </div>
      </section>
    </MarketingPage>
  );
}
