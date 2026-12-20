"use client";

import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import type { DrugProps } from "@/types/dashboard";
import {
  AMANDA_PREFILL_KEY,
  buildAmandaShortcuts,
} from "@/utils/dashboard/homeInsights";
import { uniqueDrugDisplayNames } from "@/utils/drugs";
import { useAppDispatch } from "@/store";
import { setActiveTab } from "@/store/appSlice";
import { AmandaWordmark } from "@/Layout/marketing/AmandaMark";

type Props = {
  drugs: DrugProps[];
};

export default function AmandaShortcuts({ drugs }: Props) {
  const dispatch = useAppDispatch();
  const drugNames = useMemo(() => uniqueDrugDisplayNames(drugs), [drugs]);
  const prompts = useMemo(() => buildAmandaShortcuts(drugNames), [drugNames]);

  const openWithPrompt = (prompt: string) => {
    try {
      sessionStorage.setItem(AMANDA_PREFILL_KEY, prompt);
    } catch {
      /* ignore */
    }
    dispatch(setActiveTab("AMANDA 6"));
  };

  return (
    <section className="mx-4 mb-3 ss:mx-8 md:mx-0">
      <div className="am6-mesh-stage relative overflow-hidden rounded-2xl border border-white/[0.08] p-4 text-white shadow-[0_14px_34px_-22px_rgba(3,20,40,0.65)] ss:p-5">
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <AmandaWordmark
              onDark
              size="sm"
              pulse
              subtitle={
                drugNames.length
                  ? `${drugNames.length} med${drugNames.length === 1 ? "" : "s"} synced · ready to ask`
                  : "Medication Assistant · ask or add a med"
              }
            />
            <button
              type="button"
              onClick={() => dispatch(setActiveTab("AMANDA 6"))}
              className="ndo-press inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#002860] hover:bg-[#E8EEF5]"
            >
              Open
              <ArrowUpRight className="size-3.5" strokeWidth={2.2} />
            </button>
          </div>

          <div className="mt-3.5 flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => openWithPrompt(prompt)}
                className="ndo-press max-w-[250px] shrink-0 rounded-xl border border-white/[0.14] bg-white/[0.07] px-3.5 py-2.5 text-left text-[12px] font-medium leading-snug text-white/90 hover:bg-white/[0.14] hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
