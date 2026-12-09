import React from 'react';
import { ArrowRight, Gift, Trophy } from 'lucide-react';
import { TiltCard3D } from './TiltCard3D';

interface PrizeShowcaseCardProps {
  badgeFree: string;
  prizeSub: string;
  title: string;
  desc?: string;
  prizeAmount: string;
  headline?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  variant?: 'hero' | 'compact';
}

export const PrizeShowcaseCard: React.FC<PrizeShowcaseCardProps> = ({
  badgeFree,
  prizeSub,
  title,
  desc,
  prizeAmount,
  headline,
  ctaLabel,
  onCtaClick,
  variant = 'hero',
}) => {
  const isHero = variant === 'hero';

  const cardContent = (
    <div className="up-blue-trace-shell">
      <div aria-hidden="true" className="up-blue-trace-halo" />
      <div aria-hidden="true" className="up-blue-trace-track">
        <div className="up-blue-trace-beam" />
        <div className="up-blue-trace-beam-twin" />
      </div>

      <div className="relative z-10 rounded-[22px] bg-gradient-to-br from-[#071128] via-[#0E1E44] to-[#0A1838] text-white overflow-hidden up-neon-shimmer">
        {/* Luminous Top Neon Filament */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-cyan-400/85 via-50% to-transparent"
        />

        {/* Ambient Neon Radiance */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -bottom-20 w-56 h-56 rounded-full bg-cyan-500/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 w-56 h-56 rounded-full bg-amber-400/18 blur-3xl"
        />

        {/* Gently Rotating Neon Ashoka Chakra Architectural Watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 140 140"
          className="absolute -right-8 -top-8 w-44 h-44 text-cyan-300/[0.1] pointer-events-none select-none up-pie-orbit-ring"
          fill="none"
        >
          <circle cx="70" cy="70" r="54" stroke="currentColor" strokeWidth="1.2" />
          <circle
            cx="70"
            cy="70"
            r="40"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeDasharray="4 5"
          />
          <circle cx="70" cy="70" r="10" stroke="currentColor" strokeWidth="1.2" />
          {Array.from({ length: 12 }).map((_, idx) => {
            const deg = idx * 30;
            return (
              <line
                key={deg}
                x1="70"
                y1="16"
                x2="70"
                y2="124"
                stroke="currentColor"
                strokeWidth="0.8"
                transform={`rotate(${deg} 70 70)`}
              />
            );
          })}
        </svg>

        <div
          className={`relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
            isHero ? 'p-5 sm:p-6 md:p-7' : 'p-4 sm:p-5'
          }`}
        >
          {/* Left: 3D Floating Emblem + Crisp Editorial Copy */}
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`shrink-0 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-slate-950 flex items-center justify-center up-gold-rim up-prize-float ${
                isHero ? 'w-12 h-12 sm:w-13 sm:h-13' : 'w-11 h-11'
              }`}
            >
              {isHero ? (
                <Gift className="w-6 h-6" />
              ) : (
                <Trophy className="w-5 h-5" />
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold">
                <span className="text-amber-300 up-neon-text-gold">{badgeFree}</span>
                <span aria-hidden="true" className="text-cyan-300/45">
                  ·
                </span>
                <span className="text-cyan-200/90">{prizeSub}</span>
              </div>

              <h3
                className={`font-display font-bold tracking-tight leading-snug text-balance text-white ${
                  isHero ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
                }`}
              >
                {title}
              </h3>

              {isHero && desc && (
                <p className="text-xs sm:text-sm text-slate-200/90 max-w-2xl leading-relaxed">
                  {desc}
                </p>
              )}
            </div>
          </div>

          {/* Right: Luminous Prize Pool Figure + Material 3 CTA */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 shrink-0">
            <div
              className={`rounded-2xl bg-[#071128]/75 backdrop-blur-md border border-amber-300/45 text-center shrink-0 shadow-[0_0_22px_-6px_rgba(251,191,36,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] ${
                isHero ? 'px-5 py-3 min-w-[148px]' : 'px-4 py-2 min-w-[126px]'
              }`}
            >
              <div
                className={`font-display font-extrabold font-mono-num text-amber-300 up-neon-text-gold-strong leading-tight ${
                  isHero ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                }`}
              >
                {prizeAmount}
              </div>
              {headline && isHero && (
                <div className="text-[11px] font-medium text-cyan-100/90 mt-0.5 leading-snug">
                  {headline}
                </div>
              )}
            </div>

            {isHero && ctaLabel && onCtaClick && (
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:brightness-105 text-slate-950 font-display font-bold text-xs sm:text-sm up-gold-rim up-md3-ripple cursor-pointer whitespace-nowrap"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (isHero) {
    return (
      <TiltCard3D maxTilt={4.5} glowColor="rgba(251, 191, 36, 0.22)" scaleOnHover={1.008}>
        {cardContent}
      </TiltCard3D>
    );
  }

  return cardContent;
};
