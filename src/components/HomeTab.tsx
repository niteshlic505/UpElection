import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  Gift,
  GitMerge,
  Lock,
  MapPin,
  PieChart,
  ShieldCheck,
  Smartphone,
  Trophy,
} from 'lucide-react';
import {
  AppLanguage,
  AppTab,
  ElectionConfigData,
  PartyConfig,
  UserPredictionData,
  UserProfileData,
} from '../types/election';
import { TOTAL_UP_SEATS, getBandByStart, getBandDisplaySeats } from '../data/upParties';
import { TRANSLATIONS } from '../i18n/translations';
import { getPublicContestantId } from '../utils/uniqueId';
import upVidhanTwilightImg from '../assets/images/up_vidhan_twilight_1794969822354.jpg';
import { PWAInstallButton } from './PWAInstallButton';
import { PrizeShowcaseCard } from './PrizeShowcaseCard';
import { TiltCard3D } from './TiltCard3D';

const UP_MONTAGE_ART = './assets/aistudio/UP_Election_App_Icon_1024_d13a55bb.jpg';

interface HomeTabProps {
  userProfile: UserProfileData | null;
  isSignedIn: boolean;
  isSyncing: boolean;
  language: AppLanguage;
  prediction: UserPredictionData;
  parties: PartyConfig[];
  electionConfig: ElectionConfigData;
  countdownText: string;
  userRankDisplay: string;
  civicPoints: number;
  onOpenAuthModal: () => void;
  onGoogleSignIn: () => void;
  onNavigate: (tab: AppTab, subView?: 'leaderboard' | 'summary') => void;
  onOpenLegal: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  userProfile,
  isSignedIn,
  isSyncing,
  language,
  prediction,
  parties,
  electionConfig,
  countdownText,
  userRankDisplay,
  civicPoints,
  onOpenAuthModal,
  onGoogleSignIn,
  onNavigate,
  onOpenLegal,
}) => {
  const [bgImgError, setBgImgError] = useState(false);
  const t = TRANSLATIONS[language];

  const allocated = parties.reduce(
    (sum, p) => (p.active ? sum + getBandDisplaySeats(prediction.partyBands[p.code] ?? 0) : sum),
    0,
  );
  const completedSeats = Object.keys(prediction.constituencyPicks).length;
  const overallPercent = Math.min(
    100,
    Math.round(((completedSeats / TOTAL_UP_SEATS) * 0.7 + (allocated > 0 ? 0.3 : 0)) * 100),
  );

  const initials = (userProfile?.publicAlias || userProfile?.displayName || 'UP')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="relative">
      {/* Subtle Atmospheric Backdrop Tint */}
      {!bgImgError && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
        >
          <img
            src={UP_MONTAGE_ART}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgImgError(true)}
            className="w-full h-full object-cover object-center scale-105 opacity-[0.045] dark:opacity-[0.095] saturate-90"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F4F6FB]/94 via-[#F4F6FB]/90 to-[#F4F6FB] dark:from-[#050A16]/90 dark:via-[#050A16]/86 dark:to-[#050A16]" />
        </div>
      )}

      <div className="relative z-10 space-y-6">
        {/* Legal Blackout Banner (Section 126 RP Act) */}
        {electionConfig.blackoutActive && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300/80 dark:border-amber-500/45 p-4 flex items-start gap-3 up-md3-elev-1">
            <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                {t.home.blackoutTitle}
              </h3>
              <p className="text-xs text-amber-900/90 dark:text-amber-300 mt-1 leading-relaxed">
                {electionConfig.blackoutMessage ||
                  'In compliance with Section 126 of the Representation of the People Act, 1951 and ECI directions, public opinion forecasts are restricted during the 48-hour silence window.'}
              </p>
            </div>
          </div>
        )}

        {/* Signed-Out Welcome & Mobile OTP / Google Sign-In 3D Neon Card */}
        {!isSignedIn && (
          <TiltCard3D maxTilt={4} glowColor="rgba(56, 189, 248, 0.2)" scaleOnHover={1.006}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl overflow-hidden bg-gradient-to-br from-[#071127] via-[#0E1E44] to-[#112B63] text-white p-6 sm:p-7 md:p-8 border border-cyan-400/25 up-neon-rim up-neon-edge relative"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-cyan-400/18 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-amber-400/14 blur-3xl"
              />

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-8 space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="p-[1.5px] rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-amber-400 shadow-[0_0_20px_rgba(56,189,248,0.45)] shrink-0">
                      <img
                        src={UP_MONTAGE_ART}
                        alt="UP Janmat 2027 Emblem"
                        referrerPolicy="no-referrer"
                        className="w-13 h-13 sm:w-14 sm:h-14 rounded-[14.5px] object-cover block"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate">
                        UP <span className="text-amber-400 up-neon-text-gold">Janmat</span>
                      </h2>
                      <p className="text-xs sm:text-sm text-cyan-100/85 truncate">{t.home.tagline}</p>
                    </div>
                  </div>
                  <p className="text-sm sm:text-[15px] text-slate-200/95 leading-relaxed max-w-2xl">
                    {t.home.splashDesc}
                  </p>
                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="inline-flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:brightness-105 text-slate-950 font-display font-bold text-sm transition-all up-gold-rim up-md3-ripple cursor-pointer whitespace-nowrap"
                    >
                      <Smartphone className="w-4 h-4 shrink-0" />
                      <span>{t.auth.continuePhone}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="inline-flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] rounded-xl bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 active:scale-[0.99] transition-all shadow-md up-md3-ripple cursor-pointer whitespace-nowrap"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>{t.auth.continueGoogle}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenLegal}
                      className="px-4 py-3 min-h-[44px] rounded-xl border border-cyan-300/30 bg-white/5 hover:bg-cyan-400/15 text-xs font-medium text-cyan-100 transition-colors up-md3-ripple cursor-pointer whitespace-nowrap text-center"
                    >
                      {t.home.termsPrivacy}
                    </button>
                  </div>
                </div>

                <div className="md:col-span-4 hidden md:flex justify-end">
                  <div className="rounded-2xl bg-white/[0.07] backdrop-blur-md border border-cyan-300/25 p-5 w-full max-w-[280px] space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 up-neon-text-gold">
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>{t.home.civicTiers}</span>
                    </div>
                    <div className="text-xs text-slate-200 leading-relaxed">{t.home.civicTiersDesc}</div>
                    <div className="pt-2.5 border-t border-cyan-300/15 text-[11px] text-cyan-200 font-mono-num">
                      {t.home.splashMeta}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </TiltCard3D>
        )}

        {/* Material Design 3 Overview Row: User Identity + 3 Crisp 3D KPIs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 up-stage-3d">
          {/* User Identity Card */}
          <div className="lg:col-span-5 rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 up-card-3d">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              {userProfile?.photoURL ? (
                <div className="p-[1.5px] rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-[0_0_14px_rgba(56,189,248,0.4)] shrink-0">
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.publicAlias}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-[10.5px] object-cover block"
                  />
                </div>
              ) : (
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-[#0F2350] via-[#1D4ED8] to-[#0891B2] text-amber-300 font-display font-bold text-sm sm:text-base flex items-center justify-center shrink-0 shadow-[0_6px_18px_-4px_rgba(29,78,216,0.5)]">
                  {initials || 'UP'}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                    {isSignedIn ? userProfile?.publicAlias || userProfile?.displayName : t.auth.guestCitizen}
                  </h2>
                  {isSignedIn && userProfile && (
                    <span className="text-[11px] font-mono-num font-semibold text-blue-700 dark:text-cyan-300 shrink-0">
                      · {getPublicContestantId(userProfile)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSignedIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <span className="truncate">
                    {isSyncing
                      ? t.auth.syncingCloud
                      : isSignedIn
                      ? t.auth.syncedCloud
                      : t.auth.localDraft}
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold font-mono-num text-amber-700 dark:text-amber-300">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>{userRankDisplay}</span>
            </div>
          </div>

          {/* 3 Tactile Material Design 3 + 3D KPI Cards */}
          <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-4 up-stage-3d">
            <div className="rounded-2xl up-md3-surface p-3 sm:p-4 flex flex-col items-center justify-center text-center up-card-3d">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-500/25 dark:to-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mb-1.5 shadow-[0_0_14px_rgba(245,158,11,0.22)]">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white font-mono-num">
                {civicPoints}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                {t.home.civicPoints}
              </div>
            </div>

            <div className="rounded-2xl up-md3-surface p-3 sm:p-4 flex flex-col items-center justify-center text-center up-card-3d">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-500/25 dark:to-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-1.5 shadow-[0_0_14px_rgba(16,185,129,0.24)]">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white font-mono-num">
                {overallPercent}%
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                {t.home.completed}
              </div>
            </div>

            <div className="rounded-2xl up-md3-surface p-3 sm:p-4 flex flex-col items-center justify-center text-center up-card-3d">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-100 to-blue-50 dark:from-cyan-500/25 dark:to-blue-950/60 text-blue-700 dark:text-cyan-300 flex items-center justify-center mb-1.5 shadow-[0_0_14px_rgba(56,189,248,0.26)]">
                <Clock className="w-4 h-4" />
              </div>
              <div className="font-display font-bold text-sm sm:text-2xl text-slate-900 dark:text-white font-mono-num whitespace-nowrap">
                {electionConfig.isLocked ? t.home.locked : countdownText}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                {t.home.untilLock}
              </div>
            </div>
          </div>
        </div>

        {/* 3D Neon-Traced Awards & Free Civic Entry Showcase */}
        <PrizeShowcaseCard
          badgeFree={t.rewards.badgeFree}
          prizeSub={t.rewards.prizeSub}
          title={t.rewards.title}
          desc={t.rewards.desc}
          prizeAmount={t.rewards.prizeAmount}
          headline={t.rewards.headline}
          ctaLabel={t.rewards.ctaLeaderboard}
          onCtaClick={() => onNavigate('leaderboard', 'leaderboard')}
          variant="hero"
        />

        {/* Interactive 3D Forecast Hero & Current 2027 Allocation Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <TiltCard3D
              maxTilt={6}
              glowColor="rgba(56, 189, 248, 0.28)"
              scaleOnHover={1.01}
              className="h-full"
            >
              <div className="rounded-3xl bg-[#071128] text-white p-6 sm:p-8 relative overflow-hidden border border-cyan-400/30 up-neon-rim up-neon-pulse flex flex-col justify-between min-h-[340px] h-full">
                {/* Vidhan Bhawan Twilight Editorial Photography */}
                <img
                  src={upVidhanTwilightImg}
                  alt="Uttar Pradesh Vidhan Bhawan and Rumi Darwaza at Twilight"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-55 pointer-events-none select-none"
                />
                {/* Measured 4.5:1 Contrast Scrim with Subtle Neon Ambient Wash */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#050C1F]/96 via-[#081533]/86 to-[#08193D]/55"
                />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-24 right-8 w-64 h-64 rounded-full bg-cyan-400/22 blur-3xl pointer-events-none up-neon-core-pulse"
                />
                <div className="up-tiranga-bar absolute top-0 inset-x-0" aria-hidden="true" />

                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center flex-1 pt-2">
                  <div className="sm:col-span-7 order-2 sm:order-1 flex flex-col justify-between h-full space-y-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-cyan-300 up-neon-text-cyan">
                        <span>{t.home.forecastTag}</span>
                        <span aria-hidden="true" className="text-white/40">·</span>
                        <span className="text-amber-300">
                          {language === 'hi'
                            ? 'उत्तर प्रदेश · 75 जिले · 403 सीटें'
                            : '75 Districts · 403 Seats'}
                        </span>
                      </div>
                      <h1 className="font-display text-2xl sm:text-3xl xl:text-[34px] font-bold leading-[1.15] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
                        {t.home.heroTitle}
                      </h1>
                      <p className="text-sm text-slate-200/95 leading-relaxed max-w-md">
                        {t.home.heroDesc}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate('parties')}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:brightness-105 text-slate-950 font-display font-bold text-sm transition-all up-gold-rim up-md3-ripple cursor-pointer whitespace-nowrap"
                      >
                        <span>{t.home.predictSeatsNow}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('constituencies')}
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-white/12 hover:bg-cyan-400/20 text-white font-semibold text-sm border border-cyan-300/35 backdrop-blur-md transition-colors up-md3-ripple cursor-pointer whitespace-nowrap"
                      >
                        <span>{t.home.browse403Seats}</span>
                      </button>
                      <PWAInstallButton language={language} compact />
                    </div>
                  </div>

                  {/* 3D Floating Emblem with Animated Neon Light-Trace Shell */}
                  <div
                    className="sm:col-span-5 order-1 sm:order-2 flex items-center justify-center sm:justify-end up-stage-3d"
                    style={{ transform: 'translateZ(26px)' }}
                  >
                    <div className="relative w-36 h-36 sm:w-44 sm:h-44 lg:w-48 lg:h-48 up-float-3d">
                      <div
                        aria-hidden="true"
                        className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-cyan-500/35 via-blue-500/20 to-amber-400/35 blur-xl pointer-events-none up-neon-core-pulse"
                      />
                      <div className="up-blue-trace-shell-sm w-full h-full rounded-2xl">
                        <div aria-hidden="true" className="up-blue-trace-track">
                          <div className="up-blue-trace-beam" />
                          <div className="up-blue-trace-beam-twin" />
                        </div>
                        <div className="relative z-10 w-full h-full rounded-[14.5px] overflow-hidden bg-[#08132B] ring-1 ring-inset ring-cyan-200/30">
                          <img
                            src={UP_MONTAGE_ART}
                            alt="Uttar Pradesh Assembly Election 2027 Emblem"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#050C1F]/45 via-transparent to-cyan-300/10 pointer-events-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </TiltCard3D>
          </div>

          {/* Material Design 3 Current 2027 Seat Allocation Preview */}
          <div className="lg:col-span-5 rounded-3xl up-md3-surface p-5 sm:p-6 flex flex-col justify-between up-neon-edge">
            <div className="flex items-start justify-between gap-3 mb-4 pb-3.5 border-b border-slate-200/70 dark:border-cyan-400/15">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {t.home.currentAllocationTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.home.allocationSub(completedSeats)}
                </p>
              </div>
              <span
                className={`text-sm font-bold font-mono-num whitespace-nowrap ${
                  allocated === TOTAL_UP_SEATS
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : allocated > TOTAL_UP_SEATS
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[#1D4ED8] dark:text-cyan-300'
                }`}
              >
                {allocated} / {TOTAL_UP_SEATS}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
              {parties
                .filter((p) => p.active)
                .sort((a, b) => {
                  const diff =
                    getBandDisplaySeats(prediction.partyBands[b.code] ?? 0) -
                    getBandDisplaySeats(prediction.partyBands[a.code] ?? 0);
                  return diff !== 0 ? diff : a.order - b.order;
                })
                .map((party) => {
                  const bandStart = prediction.partyBands[party.code] ?? 0;
                  const band = getBandByStart(bandStart);
                  const val = getBandDisplaySeats(bandStart);
                  const pct = Math.min(100, Math.round((val / TOTAL_UP_SEATS) * 100));
                  return (
                    <div key={party.code} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium gap-1">
                        <span className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                            style={{
                              backgroundColor: party.color,
                              boxShadow: val > 0 ? `0 0 8px ${party.color}` : undefined,
                            }}
                          />
                          <span className="truncate">{party.shortName || party.code}</span>
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                          {band.label} ({val})
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: party.color,
                            boxShadow: val > 0 ? `0 0 10px ${party.color}99` : undefined,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('parties')}
              className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-[#0F2350] via-[#1D4ED8] to-[#0891B2] hover:brightness-110 text-white text-xs font-display font-bold tracking-wide transition-all up-neon-cyan up-md3-ripple cursor-pointer"
            >
              {t.home.adjustBands}
            </button>
          </div>
        </div>

        {/* Material Design 3 + 3D Neon Quick Access Grid */}
        <section>
          <div className="flex items-baseline justify-between mb-3.5">
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
              {t.home.quickAccess}
            </h3>
            <span className="text-xs text-slate-500 dark:text-cyan-300/80 font-mono-num">
              {t.home.districtsSub}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 up-stage-3d">
            <button
              type="button"
              onClick={() => onNavigate('parties')}
              className="group rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-col items-center gap-2.5 hover:border-amber-400/75 dark:hover:border-amber-400/75 up-card-3d up-md3-ripple cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-500/25 dark:to-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(245,158,11,0.35)] group-hover:scale-110 transition-transform duration-200">
                <PieChart className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.home.quickPartySeats}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('alliances')}
              className="group rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-col items-center gap-2.5 hover:border-orange-400/75 dark:hover:border-orange-400/75 up-card-3d up-md3-ripple cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 dark:from-orange-500/25 dark:to-orange-950/60 text-orange-700 dark:text-orange-300 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(249,115,22,0.35)] group-hover:scale-110 transition-transform duration-200">
                <GitMerge className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.home.quickAlliances}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('constituencies')}
              className="group rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-col items-center gap-2.5 hover:border-cyan-400/80 dark:hover:border-cyan-400/80 up-card-3d up-md3-ripple cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-100 to-blue-50 dark:from-cyan-500/25 dark:to-blue-950/60 text-[#1D4ED8] dark:text-cyan-300 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(56,189,248,0.4)] group-hover:scale-110 transition-transform duration-200">
                <MapPin className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.home.quickSeats403}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard', 'leaderboard')}
              className="group rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-col items-center gap-2.5 hover:border-amber-400/75 dark:hover:border-amber-400/75 up-card-3d up-md3-ripple cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 to-yellow-50 dark:from-amber-500/25 dark:to-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(245,158,11,0.35)] group-hover:scale-110 transition-transform duration-200">
                <Trophy className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.home.quickRankings}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard', 'summary')}
              className="group col-span-2 sm:col-span-1 rounded-2xl up-md3-surface p-4 sm:p-5 flex flex-col items-center gap-2.5 hover:border-emerald-400/80 dark:hover:border-emerald-400/80 up-card-3d up-md3-ripple cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-500/25 dark:to-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(16,185,129,0.38)] group-hover:scale-110 transition-transform duration-200">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.home.quickSummary}
              </span>
            </button>
          </div>
        </section>

        {/* Independent Civic Compliance Footer Card */}
        <div className="rounded-2xl up-md3-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {language === 'hi'
                ? 'सुरक्षित एन्क्रिप्टेड खाता'
                : 'Encrypted Private Accounts'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span>
              {language === 'hi'
                ? '403 सत्यापित ECI विधानसभा क्षेत्र'
                : '403 Verified ECI Constituencies'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span>
              {language === 'hi'
                ? 'धारा 126 RP Act अनुपालन'
                : 'Section 126 RP Act Compliant'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span>
              {language === 'hi'
                ? '100% निःशुल्क भागीदारी'
                : '100% Free Civic Participation'}
            </span>
          </div>

          <div className="pt-3 border-t border-slate-200/70 dark:border-cyan-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <span>{t.home.footerNotice}</span>
            <button
              type="button"
              onClick={onOpenLegal}
              className="text-[#1D4ED8] dark:text-cyan-300 font-semibold hover:underline whitespace-nowrap flex items-center gap-1 cursor-pointer shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              {t.home.legalScoringBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
