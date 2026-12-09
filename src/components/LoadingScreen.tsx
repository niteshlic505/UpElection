import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppLanguage } from '../types/election';

interface LoadingScreenProps {
  visible: boolean;
  language: AppLanguage;
  authReady: boolean;
  onFinish: () => void;
}

const LOADING_MONTAGE_SRC =
  './assets/aistudio/file_00000000237c82118a0413328d5b5651_3f0a24ea.png';

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  visible,
  language,
  authReady,
  onFinish,
}) => {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  const authReadyRef = useRef(authReady);
  const onFinishRef = useRef(onFinish);
  const barFillRef = useRef<HTMLDivElement | null>(null);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    authReadyRef.current = authReady;
  }, [authReady]);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // Single unbroken 60fps GPU-composited progress loop
  useEffect(() => {
    if (!visible) return;

    let rafId = 0;
    let exitTimerId: number | null = null;
    let finished = false;
    let currentProgress = 0.06;
    let lastStage: 0 | 1 | 2 = 0;
    let lastPercentInt = 6;
    const startTime = performance.now();
    const minDurationMs = 1500;
    const maxDurationMs = 2600;

    const applyVisualProgress = (fraction: number) => {
      const clamped = Math.max(0.02, Math.min(1, fraction));
      if (barFillRef.current) {
        barFillRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
      const pctInt = Math.round(clamped * 100);
      if (pctInt !== lastPercentInt) {
        lastPercentInt = pctInt;
        if (percentTextRef.current) {
          percentTextRef.current.textContent = `${pctInt}%`;
        }
        const nextStage: 0 | 1 | 2 = pctInt < 45 ? 0 : pctInt < 85 ? 1 : 2;
        if (nextStage !== lastStage) {
          lastStage = nextStage;
          setStage(nextStage);
        }
      }
    };

    applyVisualProgress(currentProgress);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const isAuthDone = authReadyRef.current;

      const timeRatio = Math.min(1, elapsed / minDurationMs);
      const smoothCurve = 1 - Math.pow(1 - timeRatio, 2.2);
      const maxTarget = isAuthDone || elapsed >= maxDurationMs ? 1 : 0.92;
      const target = Math.min(maxTarget, 0.06 + smoothCurve * (maxTarget - 0.06));

      currentProgress += (target - currentProgress) * 0.16;
      if (target >= 1 && 1 - currentProgress < 0.006) {
        currentProgress = 1;
      }

      applyVisualProgress(currentProgress);

      const readyToExit =
        ((elapsed >= minDurationMs && isAuthDone) || elapsed >= maxDurationMs) &&
        currentProgress >= 0.995;

      if (readyToExit && !finished) {
        finished = true;
        applyVisualProgress(1);
        exitTimerId = window.setTimeout(() => {
          onFinishRef.current();
        }, 180);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (exitTimerId !== null) {
        window.clearTimeout(exitTimerId);
      }
    };
  }, [visible]);

  const statusText =
    language === 'hi'
      ? stage === 0
        ? '403 विधानसभा क्षेत्र लोड हो रहे हैं...'
        : stage === 1
        ? '75 जिलों व दलों का डेटा तैयार हो रहा है...'
        : 'यूपी 2027 पूर्वानुमान तैयार है'
      : stage === 0
      ? 'Loading 403 UP Assembly Constituencies...'
      : stage === 1
      ? 'Preparing 75 Districts & Alliance Data...'
      : 'Ready for UP Janmat 2027';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="up-loading-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#050A16] text-white overflow-hidden select-none pt-safe pb-safe px-4 sm:px-6 py-4 sm:py-6"
          role="status"
          aria-live="polite"
          aria-label="Loading UP Janmat 2027"
        >
          {/* Ambient Neon Halo & Blurred Backdrop */}
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
            <img
              src={LOADING_MONTAGE_SRC}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-110 blur-3xl opacity-25 saturate-110"
            />
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-cyan-500/18 blur-[110px] up-neon-core-pulse" />
            <div className="absolute -bottom-24 right-1/4 w-[420px] h-[420px] rounded-full bg-amber-500/14 blur-[110px]" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050A16]/84 via-[#08132B]/72 to-[#050A16]/94" />
          </div>

          {/* Top Brand + Quick Enter Action */}
          <div className="relative z-10 w-full max-w-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-display font-bold tracking-tight">
              <span className="text-white">
                UP <span className="text-amber-400 up-neon-text-gold">Janmat</span>
              </span>
              <span aria-hidden="true" className="text-cyan-400/50">
                ·
              </span>
              <span className="text-cyan-200/90 font-medium text-[11px] sm:text-xs">
                {language === 'hi' ? 'विधानसभा 2027' : 'Assembly 2027'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onFinishRef.current()}
              className="px-3.5 py-1.5 min-h-[36px] rounded-xl bg-white/10 hover:bg-cyan-400/20 border border-cyan-400/35 text-[11px] sm:text-xs font-semibold text-cyan-100 transition-colors up-md3-ripple cursor-pointer whitespace-nowrap"
            >
              {language === 'hi' ? 'प्रवेश करें →' : 'Enter →'}
            </button>
          </div>

          {/* Centerpiece: 3D Floating Poster with Animated Neon Light-Trace Perimeter */}
          <div className="relative z-10 flex-1 w-full flex items-center justify-center min-h-0 py-3 sm:py-4 up-stage-3d">
            <motion.div
              initial={{ opacity: 0, y: 18, rotateX: -10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="up-blue-trace-shell up-float-3d h-full max-h-[68dvh] sm:max-h-[70dvh] max-w-[92vw] aspect-[9/16]"
            >
              <div aria-hidden="true" className="up-blue-trace-halo" />
              <div aria-hidden="true" className="up-blue-trace-track">
                <div className="up-blue-trace-beam" />
                <div className="up-blue-trace-beam-twin" />
              </div>

              <div className="relative z-10 w-full h-full rounded-[22px] overflow-hidden bg-[#081228] ring-1 ring-inset ring-cyan-200/25">
                <img
                  src={LOADING_MONTAGE_SRC}
                  alt="Uttar Pradesh Assembly Election 2027 — All Party Leaders Montage"
                  referrerPolicy="no-referrer"
                  onLoad={() => setImgLoaded(true)}
                  className={`w-full h-full object-cover object-center transition-opacity duration-300 ${
                    imgLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#050A16]/55 via-transparent to-cyan-400/10 pointer-events-none"
                />
              </div>
            </motion.div>
          </div>

          {/* Bottom Material Design 3 + Neon Progress Dock */}
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#0B152C]/92 backdrop-blur-xl border border-cyan-400/25 px-4 py-3.5 up-neon-rim space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-100 truncate">{statusText}</span>
              <span
                ref={percentTextRef}
                className="font-mono-num font-bold text-cyan-300 up-neon-text-cyan shrink-0"
              >
                6%
              </span>
            </div>

            <div className="relative h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                ref={barFillRef}
                style={{
                  transform: 'scaleX(0.06)',
                  transformOrigin: 'left center',
                  willChange: 'transform',
                }}
                className="h-full w-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-amber-400 shadow-[0_0_16px_rgba(56,189,248,0.85)]"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium">
              <span>{language === 'hi' ? '403 सीटें · 75 जिले' : '403 Seats · 75 Districts'}</span>
              <span className="text-amber-300 font-semibold up-neon-text-gold">
                {language === 'hi' ? '100% निःशुल्क · ₹50 लाख पुरस्कार' : '100% Free · ₹50 Lakh Prizes'}
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
