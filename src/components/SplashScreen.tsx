import React, { useEffect, useRef, useState } from 'react';
import { Plush3DPortrait } from './Plush3DPortrait';

interface SplashScreenProps {
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 5000;
const FADE_START_MS = 4550;

const FLOATING_STARS = [
  { top: '8%', left: '10%', size: 'text-xl', delay: '0s', char: '✨', color: 'text-[#FACC15]' },
  { top: '14%', left: '84%', size: 'text-2xl', delay: '0.4s', char: '⭐', color: 'text-[#FACC15]' },
  { top: '24%', left: '18%', size: 'text-base', delay: '0.9s', char: '✦', color: 'text-[#38BDF8]' },
  { top: '28%', left: '88%', size: 'text-lg', delay: '1.2s', char: '✨', color: 'text-[#FACC15]' },
  { top: '42%', left: '7%', size: 'text-2xl', delay: '0.6s', char: '🌟', color: 'text-[#FACC15]' },
  { top: '48%', left: '91%', size: 'text-base', delay: '1.5s', char: '✦', color: 'text-[#38BDF8]' },
  { top: '66%', left: '12%', size: 'text-lg', delay: '1.1s', char: '✨', color: 'text-[#FACC15]' },
  { top: '72%', left: '85%', size: 'text-xl', delay: '0.3s', char: '⭐', color: 'text-[#FACC15]' },
  { top: '84%', left: '22%', size: 'text-base', delay: '0.8s', char: '✦', color: 'text-[#38BDF8]' },
  { top: '86%', left: '76%', size: 'text-lg', delay: '1.4s', char: '✨', color: 'text-[#FACC15]' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const startTime = performance.now();

    const intervalId = window.setInterval(() => {
      if (completedRef.current) return;
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, (elapsed / SPLASH_DURATION_MS) * 100);
      setProgress(pct);

      if (elapsed >= FADE_START_MS) {
        setFading(true);
      }
      if (elapsed >= SPLASH_DURATION_MS) {
        completedRef.current = true;
        window.clearInterval(intervalId);
        onCompleteRef.current();
      }
    }, 30);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const handleSkip = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setProgress(100);
    setFading(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 280);
  };

  return (
    <div
      className={`fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center p-5 overflow-hidden transition-opacity duration-400 ${
        fading ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        background: 'linear-gradient(160deg, #0A1128 0%, #1B263B 54%, #274C77 100%)',
      }}
    >
      {/* Subtle Skip Action in Top-Right */}
      <button
        type="button"
        onClick={handleSkip}
        className="pointer-events-auto absolute top-4 right-4 sm:top-6 sm:right-6 z-20 px-4 py-2 rounded-xl bg-[#0F1E36]/90 border-2 border-[#38BDF8] text-[#BAE6FD] hover:text-white hover:bg-[#162B4D] font-display font-bold text-xs sm:text-sm shadow-[0_3px_0_#060D1A] active:translate-y-0.5 cursor-pointer transition-colors"
      >
        Tap to Skip →
      </button>

      {/* Ambient Glowing Radial Highlights */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(56,189,248,0.42) 0%, rgba(10,17,40,0) 70%)',
        }}
      />

      {/* Floating Glowing Stars & Golden Sparkles */}
      <div className="pointer-events-none absolute inset-0">
        {FLOATING_STARS.map((star, idx) => (
          <span
            key={idx}
            style={{ top: star.top, left: star.left, animationDelay: star.delay }}
            className={`absolute ${star.size} ${star.color} animate-splash-twinkle drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]`}
            aria-hidden="true"
          >
            {star.char}
          </span>
        ))}
      </div>

      {/* Main Centered Showcase */}
      <div className="relative z-10 w-full max-w-[520px] flex flex-col items-center text-center gap-5">
        {/* Glossy 3D-Styled Cartoon Title */}
        <div className="flex flex-col items-center gap-2.5 animate-splash-bounce">
          <h1
            className="font-display font-bold text-4xl sm:text-6xl leading-none tracking-tight text-white select-none"
            style={{
              textShadow:
                '0 4px 0 #1E3A8A, 0 7px 0 #0A1128, 0 0 24px rgba(56, 189, 248, 0.75)',
            }}
          >
            <span className="text-[#FFFFFF]">MOCHI</span>{' '}
            <span className="text-[#FACC15]">&amp;</span>{' '}
            <span className="text-[#38BDF8]">SMOCHI</span>
          </h1>

          {/* Glowing Subtitle Badge */}
          <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-gradient-to-r from-[#FACC15] via-[#F59E0B] to-[#EC4899] border-3 border-[#FFFFFF] shadow-[0_4px_0_#0A1128,0_0_22px_rgba(250,204,21,0.55)]">
            <span className="font-display font-bold text-sm sm:text-lg tracking-wider text-[#0A1128]">
              SNACK ESCAPE!
            </span>
          </div>
        </div>

        {/* Side-by-Side Characters Bouncing & Waving */}
        <div className="relative flex items-end justify-center gap-3 sm:gap-6 px-6 py-4 rounded-[32px] bg-[#0F1E36]/80 border-3 border-[#38BDF8]/80 shadow-[0_10px_0_#060D1A,0_0_32px_rgba(56,189,248,0.28)]">
          <div className="flex flex-col items-center animate-splash-bounce">
            <Plush3DPortrait character="mochi" size={136} mood="happy" waving />
            <span className="mt-1 font-display font-bold text-sm text-[#FFFFFF] tracking-wide">
              Mochi
            </span>
          </div>

          <div
            className="flex flex-col items-center animate-splash-bounce"
            style={{ animationDelay: '0.28s' }}
          >
            <Plush3DPortrait character="smochi" size={136} mood="happy" waving />
            <span className="mt-1 font-display font-bold text-sm text-[#38BDF8] tracking-wide">
              Smochi
            </span>
          </div>
        </div>

        {/* Smooth 5-Second Progress Bar */}
        <div className="w-full max-w-[340px] flex flex-col items-center gap-2">
          <div className="w-full h-4 rounded-full bg-[#0A1128] border-2 border-[#38BDF8] p-0.5 shadow-[0_3px_0_#060D1A,0_0_16px_rgba(56,189,248,0.3)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FACC15] via-[#38BDF8] to-[#10B981]"
              style={{ width: `${progress}%`, transition: 'width 40ms linear' }}
            />
          </div>
          <span className="text-xs font-extrabold tracking-wide text-[#BAE6FD] tabular-nums">
            Warming up the Cozy House... {Math.min(100, Math.round(progress))}%
          </span>
        </div>
      </div>
    </div>
  );
};
