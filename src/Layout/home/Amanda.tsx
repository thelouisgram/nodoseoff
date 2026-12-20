"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { m, useLandingVariants, viewOnce } from "@/components/landing/motion";
import AmandaChatPreview from "@/Layout/marketing/AmandaChatPreview";
import { AmandaWordmark } from "@/Layout/marketing/AmandaMark";

const pillars = [
  {
    n: "01",
    title: "Regimen memory",
    desc: "Active medications, allergies, timing, and side-effect notes are already loaded — no re-explaining.",
  },
  {
    n: "02",
    title: "Plain-English scheduling",
    desc: "Type or say “add amoxicillin twice daily for 7 days.” She checks allergies and sets reminders.",
  },
  {
    n: "03",
    title: "Voice & clinical guardrails",
    desc: "Dictate hands-free or listen aloud — strictly focused on dosing, timing, interactions, and storage.",
  },
];

export default function Amanda() {
  const { fadeUp, stagger } = useLandingVariants();

  return (
    <section
      id="amanda"
      className="landing-section relative border-y border-[#002860]/[0.06] bg-[#F4F6FA] py-20 text-soft-ink ss:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 ss:px-6">
        {/* Centered Editorial Header */}
        <m.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={viewOnce}
          className="mx-auto flex max-w-2xl flex-col items-center text-center"
        >
          <AmandaWordmark size="sm" pulse />

          <h2 className="mt-5 text-[2.15rem] font-extrabold leading-[1.06] tracking-[-0.035em] text-soft-ink ss:text-[2.75rem] md:text-[3.1rem]">
            Knows your pillbox{" "}
            <span className="text-[#002860]">before you ask.</span>
          </h2>

          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-soft-muted ss:text-[16.5px]">
            Missed a dose? Food with your evening BP med? Need to log a new
            prescription fast? AMANDA 6 answers directly from your schedule —
            not a generic web search.
          </p>

          <div className="mt-7 flex flex-col gap-3 ss:flex-row ss:items-center">
            <Link
              href="/signup"
              className="ndo-press group inline-flex items-center justify-center gap-2 rounded-xl bg-[#002860] px-7 py-3.5 text-[14px] font-bold text-white shadow-soft-sm hover:bg-[#1A4A8A]"
            >
              Try AMANDA 6 free
              <ArrowRight className="ndo-arrow size-4" />
            </Link>
            <Link
              href="/amanda"
              className="ndo-press inline-flex items-center justify-center gap-2 rounded-xl border border-[#002860]/15 bg-white px-7 py-3.5 text-[14px] font-semibold text-[#002860] hover:bg-[#E8EEF5]"
            >
              Explore capabilities
            </Link>
          </div>
        </m.div>

        {/* Centerpiece Interactive Preview Window */}
        <div className="mt-12 ss:mt-14">
          <AmandaChatPreview wide surface="dark" />
        </div>

        {/* Clean Hairline 3-Column Editorial Pillars */}
        <m.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={viewOnce}
          className="mx-auto mt-14 grid max-w-4xl gap-8 border-t border-[#002860]/10 pt-10 sm:grid-cols-3 sm:gap-10"
        >
          {pillars.map((item) => (
            <m.div key={item.n} variants={fadeUp}>
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#3A5F8C]">
                {item.n}
              </p>
              <h3 className="mt-2 text-[16px] font-bold tracking-tight text-soft-ink">
                {item.title}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-soft-muted">
                {item.desc}
              </p>
            </m.div>
          ))}
        </m.div>
      </div>
    </section>
  );
}
