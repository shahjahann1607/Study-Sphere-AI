import React from 'react';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-500/35 bg-[#0C1329] shadow-[0_0_24px_-6px_rgba(139,92,246,0.65)]">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke="url(#ss-grad)" strokeWidth="1.75" strokeDasharray="4 2.5" />
          <ellipse
            cx="16"
            cy="16"
            rx="12"
            ry="5"
            transform="rotate(-28 16 16)"
            stroke="#38BDF8"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <circle cx="16" cy="16" r="3.4" fill="url(#ss-grad)" />
          <circle cx="24.5" cy="10.5" r="1.8" fill="#38BDF8" />
          <defs>
            <linearGradient id="ss-grad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop stopColor="#A855F7" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
            StudySphere <span className="text-violet-400">AI</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-[var(--text-muted)]">
            ACADEMIC INTELLIGENCE
          </span>
        </div>
      )}
    </div>
  );
};
