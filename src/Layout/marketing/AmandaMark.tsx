"use client";

export type AmandaState = "idle" | "thinking" | "listening" | "speaking";

/**
 * AMANDA 6 mark — sibling to the NoDoseOff clock-pill emblem.
 * Two clean geometric shapes: a bold rounded arch ("A") paired with
 * a tilted capsule bar echoing the exact diagonal of the NoDoseOff logo.
 */
export default function AmandaMark({
  className = "size-12",
  pulse = false,
  onDark = false,
  state = "idle",
  /**
   * `brand` — flat navy/white rounded badge matching NoDoseOff's palette
   * `current` — monochrome currentColor mark (sidebar, dock, buttons)
   */
  tone = "brand",
  /**
   * `letter` — tight A6 monogram
   * `face` — clean icon-only mark (no container)
   * `badge` — rounded square brand mark
   */
  variant,
  /** @deprecated use variant="letter" */
  compact = false,
}: {
  className?: string;
  pulse?: boolean;
  onDark?: boolean;
  state?: AmandaState;
  tone?: "brand" | "current";
  variant?: "letter" | "face" | "badge";
  compact?: boolean;
}) {
  const mode = variant ?? (compact ? "letter" : "badge");
  const inherit = tone === "current";

  // Pure NoDoseOff navy / white / steel-blue palette — zero green
  const ground = onDark ? "#FFFFFF" : "#002860";
  const archColor = inherit ? "currentColor" : onDark ? "#002860" : "#FFFFFF";
  const pillColor = inherit ? "currentColor" : onDark ? "#1A4A8A" : "#9AB8DC";

  const showLiveRing =
    !inherit &&
    (state === "listening" ||
      state === "speaking" ||
      state === "thinking" ||
      pulse);

  const ringClass =
    state === "listening"
      ? "am6-aura-listen"
      : state === "thinking" || state === "speaking"
        ? "am6-aura-think"
        : pulse
          ? "am6-aura-idle"
          : "";

  const pillAnimClass =
    state === "thinking"
      ? "am6-pill-think"
      : state === "speaking"
        ? "am6-pill-speak"
        : "";

  // Bare icon mode (nav, buttons, inline chips) — bold enough to read at 16px
  const archStroke = inherit ? 7.6 : 7;
  const pillWidth = inherit ? 11.5 : 13.5;
  const pillHeight = inherit ? 6.2 : 6.8;
  const pillY = inherit ? 40.5 : 40;

  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center ${className}`}
      data-state={state}
      aria-hidden="true"
    >
      {showLiveRing && ringClass ? (
        <span
          className={`pointer-events-none absolute inset-[-12%] rounded-[30%] ${ringClass} ${
            onDark ? "bg-[#9AB8DC]/30" : "bg-[#1A4A8A]/22"
          }`}
        />
      ) : null}

      <svg
        viewBox="0 0 64 64"
        className={`relative size-full ${
          inherit ? "" : "am6-squircle shadow-[0_2px_10px_-4px_rgba(0,40,96,0.35)]"
        }`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {inherit ? null : (
          <rect width="64" height="64" rx="18" fill={ground} />
        )}

        {mode === "letter" ? (
          <text
            x="32"
            y="41"
            textAnchor="middle"
            fill={archColor}
            fontFamily="var(--font-manrope), Manrope, system-ui, sans-serif"
            fontWeight="800"
            fontSize="25"
            letterSpacing="-1.2"
          >
            A6
          </text>
        ) : (
          <g transform={inherit ? "translate(32 32) scale(1.18) translate(-32 -32)" : undefined}>
            {/* 1. Bold rounded A arch — same thick round-cap geometry as logo-blue.png */}
            <path
              d="M15.5 47.5 L28.4 17.6 C29.8 14.3 34.2 14.3 35.6 17.6 L48.5 47.5"
              stroke={archColor}
              strokeWidth={archStroke}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 2. Tilted capsule bar — echoes the diagonal slash of logo-blue.png */}
            <g className={pillAnimClass}>
              <rect
                x={32 - pillWidth / 2}
                y={pillY - pillHeight / 2}
                width={pillWidth}
                height={pillHeight}
                rx={pillHeight / 2}
                fill={pillColor}
                transform={`rotate(21 32 ${pillY})`}
              />
            </g>
          </g>
        )}
      </svg>
    </span>
  );
}

/** Crisp brand lockup: minimal emblem + AMANDA 6 wordmark. */
export function AmandaWordmark({
  onDark = false,
  size = "md",
  state = "idle",
  pulse = false,
  subtitle,
  className = "",
}: {
  onDark?: boolean;
  size?: "sm" | "md" | "lg";
  state?: AmandaState;
  pulse?: boolean;
  subtitle?: string;
  className?: string;
}) {
  const iconSize =
    size === "lg" ? "size-12" : size === "sm" ? "size-8" : "size-10";
  const textClass =
    size === "lg"
      ? "text-[1.4rem] tracking-[-0.03em]"
      : size === "sm"
        ? "text-[14px] tracking-[-0.02em]"
        : "text-[18px] tracking-[-0.025em]";

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <AmandaMark
        className={iconSize}
        onDark={onDark}
        state={state}
        pulse={pulse}
      />
      <div className="min-w-0">
        <div className="flex items-baseline gap-1">
          <span
            className={`font-extrabold leading-none ${textClass} ${
              onDark ? "text-white" : "text-soft-ink"
            }`}
          >
            AMANDA
          </span>
          <span
            className={`font-extrabold leading-none ${textClass} ${
              onDark ? "text-[#9AB8DC]" : "text-[#1A4A8A]"
            }`}
          >
            6
          </span>
        </div>
        {subtitle ? (
          <p
            className={`mt-0.5 truncate text-[12px] leading-snug ${
              onDark ? "text-white/60" : "text-soft-muted"
            }`}
          >
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
