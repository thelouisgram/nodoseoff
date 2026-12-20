"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search, Trash2, X } from "lucide-react";
import type { AiChatSummary } from "@/lib/ai/history";
import AmandaMark from "@/Layout/marketing/AmandaMark";

function dayBucket(iso: string): "Today" | "Yesterday" | "Earlier" {
  try {
    const d = new Date(iso);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startMsg = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startToday - startMsg) / 86_400_000);
    if (diffDays <= 0) return "Today";
    if (diffDays === 1) return "Yesterday";
  } catch {
    /* fall through */
  }
  return "Earlier";
}

function formatWhen(iso: string): string {
  try {
    const d = new Date(iso);
    const bucket = dayBucket(iso);
    if (bucket === "Today") {
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

type Props = {
  open: boolean;
  loading: boolean;
  chats: AiChatSummary[];
  activeChatId: string | null;
  onClose: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
};

export default function ChatHistoryPanel({
  open,
  loading,
  chats,
  activeChatId,
  onClose,
  onNewChat,
  onSelect,
  onDelete,
}: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Sync native <dialog> modal open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      const t = window.setTimeout(() => searchRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }

    setQuery("");
    if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Native close event + Safari light-dismiss fallback when `closedby` is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onCloseRef.current();
    };
    dialog.addEventListener("close", handleClose);

    const needsOutsideFallback =
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (needsOutsideFallback) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (needsOutsideFallback) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.preview.toLowerCase().includes(q)
    );
  }, [chats, query]);

  const groups = useMemo(() => {
    const order: Array<"Today" | "Yesterday" | "Earlier"> = [
      "Today",
      "Yesterday",
      "Earlier",
    ];
    const map = new Map<string, AiChatSummary[]>();
    for (const chat of filtered) {
      const b = dayBucket(chat.updatedAt);
      const list = map.get(b) ?? [];
      list.push(chat);
      map.set(b, list);
    }
    return order
      .map((label) => ({ label, items: map.get(label) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      className="am6-dialog m-auto mb-0 max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-black/[0.06] bg-white p-0 text-soft-ink shadow-[0_24px_60px_-20px_rgba(3,20,40,0.4)] open:flex ss:mb-auto ss:rounded-3xl"
    >
      <div className="flex items-center justify-between border-b border-black/[0.05] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <AmandaMark className="size-7" />
          <div>
            <h1
              id={titleId}
              className="text-[15px] font-bold leading-none tracking-tight text-soft-ink"
            >
              AMANDA 6 history
            </h1>
            <p className="mt-0.5 text-[11px] text-soft-muted">
              {chats.length} saved conversation{chats.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="ndo-press flex size-9 items-center justify-center rounded-xl text-soft-muted hover:bg-soft-canvas hover:text-soft-ink"
          aria-label="Close history"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="space-y-2 border-b border-black/[0.05] p-3">
        <div className="am6-composer-glow flex items-center gap-2 rounded-xl border border-black/[0.07] bg-[#f7f9fc] px-3 py-2">
          <Search className="size-4 shrink-0 text-soft-muted" strokeWidth={2} />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations…"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-soft-ink outline-none placeholder:text-soft-muted"
            aria-label="Search chat history"
          />
          {query.trim() ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="ndo-press grid size-6 place-items-center rounded-lg text-soft-muted hover:bg-white hover:text-soft-ink"
              aria-label="Clear search"
            >
              <X className="size-3.5" strokeWidth={2} />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="ndo-press flex w-full items-center justify-center gap-2 rounded-xl bg-[#002860] px-3 py-2.5 text-[13px] font-semibold text-white shadow-soft-sm hover:bg-[#1A4A8A]"
        >
          <Plus className="size-4 text-[#C5D8EC]" strokeWidth={2.3} />
          New conversation
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-soft-muted">
            <Loader2 className="size-4 animate-spin text-[#002860]" />
            Loading history…
          </div>
        ) : chats.length === 0 ? (
          <p className="px-4 py-12 text-center text-[13px] text-soft-muted">
            No past chats yet. Ask AMANDA 6 something and it will show up here.
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-12 text-center text-[13px] text-soft-muted">
            No conversations match “{query.trim()}”.
          </p>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <section key={group.label}>
                <p className="px-2.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-soft-muted">
                  {group.label}
                </p>
                <ul className="space-y-1">
                  {group.items.map((chat) => {
                    const active = chat.id === activeChatId;
                    return (
                      <li key={chat.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => onSelect(chat.id)}
                          className={`ndo-press w-full rounded-xl px-3 py-2.5 text-left ${
                            active
                              ? "border border-[#002860]/15 bg-[#E8EEF5]"
                              : "border border-transparent hover:bg-[#F4F6FA]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-soft-ink">
                              {active ? (
                                <span
                                  aria-hidden="true"
                                  className="size-1.5 shrink-0 rounded-full bg-[#002860]"
                                />
                              ) : null}
                              <span className="truncate">{chat.title}</span>
                            </p>
                            <span className="shrink-0 text-[11px] text-soft-muted">
                              {formatWhen(chat.updatedAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 pr-8 text-[12px] text-soft-muted">
                            {chat.preview}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(chat.id);
                          }}
                          className="ndo-press absolute bottom-2 right-2 flex size-8 items-center justify-center rounded-lg text-soft-muted opacity-100 hover:bg-white hover:text-red-600 ss:opacity-0 ss:group-hover:opacity-100 ss:focus-visible:opacity-100"
                          aria-label={`Delete ${chat.title}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
