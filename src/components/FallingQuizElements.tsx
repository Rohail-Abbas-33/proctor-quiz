import type { CSSProperties } from 'react';
import {
  Check,
  GraduationCap,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';

type FallingItem = {
  id: string;
  left: string;
  size: string;
  iconSize: string;
  duration: string;
  delay: string;
  opacity: number;
  rotateStart: string;
  rotateEnd: string;
  driftX: string;
  tone: 'gold' | 'blue' | 'emerald' | 'violet';
  shape: 'squircle' | 'sphere';
  depth: 'near' | 'mid' | 'far';
  kind: 'question' | 'keycap' | 'check' | 'trophy' | 'grad' | 'sparkles' | 'timer';
  label?: string;
};

const VIEWPORT_ITEMS: FallingItem[] = [
  // Foreground & Midground sculpted 3D objects
  { id: 'vp-q1', left: '1.5%', size: 'w-14 h-14 text-[26px]', iconSize: 'w-6.5 h-6.5', duration: '18s', delay: '-2s', opacity: 0.78, rotateStart: '-14deg', rotateEnd: '18deg', driftX: '34px', tone: 'gold', shape: 'sphere', depth: 'near', kind: 'question', label: '?' },
  { id: 'vp-a1', left: '6%', size: 'w-12 h-12 text-base', iconSize: 'w-5.5 h-5.5', duration: '21s', delay: '-9s', opacity: 0.74, rotateStart: '12deg', rotateEnd: '-16deg', driftX: '24px', tone: 'blue', shape: 'squircle', depth: 'near', kind: 'keycap', label: 'A' },
  { id: 'vp-ck1', left: '14%', size: 'w-11 h-11', iconSize: 'w-5.5 h-5.5', duration: '20s', delay: '-4s', opacity: 0.68, rotateStart: '-10deg', rotateEnd: '16deg', driftX: '28px', tone: 'emerald', shape: 'sphere', depth: 'mid', kind: 'check' },
  { id: 'vp-sp1', left: '22%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '26s', delay: '-13s', opacity: 0.52, rotateStart: '12deg', rotateEnd: '-14deg', driftX: '20px', tone: 'violet', shape: 'sphere', depth: 'far', kind: 'sparkles' },
  { id: 'vp-b1', left: '31%', size: 'w-12 h-12 text-base', iconSize: 'w-5.5 h-5.5', duration: '22s', delay: '-7s', opacity: 0.66, rotateStart: '-12deg', rotateEnd: '16deg', driftX: '24px', tone: 'gold', shape: 'squircle', depth: 'mid', kind: 'keycap', label: 'B' },
  { id: 'vp-gr1', left: '41%', size: 'w-10.5 h-10.5', iconSize: 'w-5 h-5', duration: '27s', delay: '-11s', opacity: 0.5, rotateStart: '8deg', rotateEnd: '-16deg', driftX: '20px', tone: 'blue', shape: 'squircle', depth: 'far', kind: 'grad' },
  { id: 'vp-tm1', left: '51%', size: 'w-11 h-11', iconSize: 'w-5.5 h-5.5', duration: '22s', delay: '-5s', opacity: 0.66, rotateStart: '-12deg', rotateEnd: '14deg', driftX: '26px', tone: 'violet', shape: 'sphere', depth: 'mid', kind: 'timer' },
  { id: 'vp-c1', left: '61%', size: 'w-12 h-12 text-base', iconSize: 'w-5.5 h-5.5', duration: '21s', delay: '-15s', opacity: 0.68, rotateStart: '10deg', rotateEnd: '-14deg', driftX: '28px', tone: 'emerald', shape: 'squircle', depth: 'mid', kind: 'keycap', label: 'C' },
  { id: 'vp-q2', left: '70%', size: 'w-9.5 h-9.5 text-lg', iconSize: 'w-4.5 h-4.5', duration: '28s', delay: '-8s', opacity: 0.48, rotateStart: '-8deg', rotateEnd: '14deg', driftX: '18px', tone: 'gold', shape: 'sphere', depth: 'far', kind: 'question', label: '?' },
  { id: 'vp-tr1', left: '79%', size: 'w-13 h-13', iconSize: 'w-6 h-6', duration: '20s', delay: '-3s', opacity: 0.76, rotateStart: '12deg', rotateEnd: '-16deg', driftX: '28px', tone: 'gold', shape: 'squircle', depth: 'near', kind: 'trophy' },
  { id: 'vp-d1', left: '86%', size: 'w-12 h-12 text-base', iconSize: 'w-5.5 h-5.5', duration: '19s', delay: '-10s', opacity: 0.74, rotateStart: '-14deg', rotateEnd: '16deg', driftX: '22px', tone: 'violet', shape: 'squircle', depth: 'near', kind: 'keycap', label: 'D' },
  { id: 'vp-gr2', left: '92%', size: 'w-13 h-13', iconSize: 'w-6 h-6', duration: '22s', delay: '-12s', opacity: 0.78, rotateStart: '-10deg', rotateEnd: '18deg', driftX: '-26px', tone: 'blue', shape: 'squircle', depth: 'near', kind: 'grad' },
  { id: 'vp-ck2', left: '95%', size: 'w-10.5 h-10.5', iconSize: 'w-5 h-5', duration: '24s', delay: '-6s', opacity: 0.62, rotateStart: '8deg', rotateEnd: '-14deg', driftX: '-22px', tone: 'emerald', shape: 'sphere', depth: 'mid', kind: 'check' },
  { id: 'vp-sp2', left: '4%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '25s', delay: '-16s', opacity: 0.54, rotateStart: '-8deg', rotateEnd: '14deg', driftX: '20px', tone: 'violet', shape: 'sphere', depth: 'far', kind: 'sparkles' },
  { id: 'vp-tr2', left: '89%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '26s', delay: '-1s', opacity: 0.5, rotateStart: '12deg', rotateEnd: '-12deg', driftX: '-18px', tone: 'emerald', shape: 'squircle', depth: 'far', kind: 'trophy' },
  { id: 'vp-tm2', left: '10%', size: 'w-11 h-11', iconSize: 'w-5 h-5', duration: '23s', delay: '-14s', opacity: 0.66, rotateStart: '10deg', rotateEnd: '-14deg', driftX: '24px', tone: 'gold', shape: 'sphere', depth: 'mid', kind: 'timer' },
];

const BANNER_ITEMS: FallingItem[] = [
  { id: 'bn-q1', left: '4%', size: 'w-11 h-11 text-xl', iconSize: 'w-5.5 h-5.5', duration: '12s', delay: '-2s', opacity: 0.68, rotateStart: '-12deg', rotateEnd: '16deg', driftX: '20px', tone: 'gold', shape: 'sphere', depth: 'near', kind: 'question', label: '?' },
  { id: 'bn-a1', left: '14%', size: 'w-10 h-10 text-sm', iconSize: 'w-4.5 h-4.5', duration: '14s', delay: '-6s', opacity: 0.58, rotateStart: '10deg', rotateEnd: '-14deg', driftX: '18px', tone: 'blue', shape: 'squircle', depth: 'mid', kind: 'keycap', label: 'A' },
  { id: 'bn-sp1', left: '25%', size: 'w-8.5 h-8.5', iconSize: 'w-4 h-4', duration: '16s', delay: '-9s', opacity: 0.45, rotateStart: '-8deg', rotateEnd: '14deg', driftX: '14px', tone: 'violet', shape: 'sphere', depth: 'far', kind: 'sparkles' },
  { id: 'bn-ck1', left: '36%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '13s', delay: '-4s', opacity: 0.58, rotateStart: '-10deg', rotateEnd: '16deg', driftX: '16px', tone: 'emerald', shape: 'sphere', depth: 'mid', kind: 'check' },
  { id: 'bn-b1', left: '49%', size: 'w-9.5 h-9.5 text-sm', iconSize: 'w-4 h-4', duration: '15s', delay: '-8s', opacity: 0.5, rotateStart: '12deg', rotateEnd: '-14deg', driftX: '16px', tone: 'violet', shape: 'squircle', depth: 'far', kind: 'keycap', label: 'B' },
  { id: 'bn-gr1', left: '60%', size: 'w-11 h-11', iconSize: 'w-5.5 h-5.5', duration: '12.5s', delay: '-1s', opacity: 0.64, rotateStart: '-12deg', rotateEnd: '14deg', driftX: '18px', tone: 'blue', shape: 'squircle', depth: 'near', kind: 'grad' },
  { id: 'bn-tr1', left: '72%', size: 'w-12 h-12', iconSize: 'w-5.5 h-5.5', duration: '13.5s', delay: '-5s', opacity: 0.72, rotateStart: '8deg', rotateEnd: '-16deg', driftX: '-18px', tone: 'gold', shape: 'squircle', depth: 'near', kind: 'trophy' },
  { id: 'bn-c1', left: '81%', size: 'w-9.5 h-9.5 text-sm', iconSize: 'w-4 h-4', duration: '14.5s', delay: '-3s', opacity: 0.58, rotateStart: '-10deg', rotateEnd: '14deg', driftX: '-16px', tone: 'emerald', shape: 'squircle', depth: 'mid', kind: 'keycap', label: 'C' },
  { id: 'bn-tm1', left: '88%', size: 'w-10 h-10', iconSize: 'w-4.5 h-4.5', duration: '12.2s', delay: '-7s', opacity: 0.66, rotateStart: '12deg', rotateEnd: '-14deg', driftX: '-18px', tone: 'violet', shape: 'sphere', depth: 'near', kind: 'timer' },
  { id: 'bn-d1', left: '94%', size: 'w-10 h-10 text-sm', iconSize: 'w-4.5 h-4.5', duration: '13.8s', delay: '-10s', opacity: 0.64, rotateStart: '-12deg', rotateEnd: '14deg', driftX: '-18px', tone: 'gold', shape: 'squircle', depth: 'near', kind: 'keycap', label: 'D' },
];

const CELEBRATION_ITEMS: FallingItem[] = [
  { id: 'cb-sp1', left: '6%', size: 'w-9 h-9', iconSize: 'w-4.5 h-4.5', duration: '12s', delay: '-1s', opacity: 0.5, rotateStart: '-12deg', rotateEnd: '16deg', driftX: '16px', tone: 'gold', shape: 'sphere', depth: 'mid', kind: 'sparkles' },
  { id: 'cb-ck1', left: '19%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '13.5s', delay: '-5s', opacity: 0.48, rotateStart: '10deg', rotateEnd: '-14deg', driftX: '14px', tone: 'emerald', shape: 'sphere', depth: 'mid', kind: 'check' },
  { id: 'cb-tr1', left: '36%', size: 'w-10.5 h-10.5', iconSize: 'w-5 h-5', duration: '12.8s', delay: '-3s', opacity: 0.54, rotateStart: '-10deg', rotateEnd: '16deg', driftX: '16px', tone: 'gold', shape: 'squircle', depth: 'near', kind: 'trophy' },
  { id: 'cb-sp2', left: '54%', size: 'w-8 h-8', iconSize: 'w-4 h-4', duration: '15s', delay: '-7s', opacity: 0.42, rotateStart: '8deg', rotateEnd: '-14deg', driftX: '-12px', tone: 'emerald', shape: 'sphere', depth: 'far', kind: 'sparkles' },
  { id: 'cb-ck2', left: '71%', size: 'w-9.5 h-9.5', iconSize: 'w-4.5 h-4.5', duration: '13s', delay: '-4s', opacity: 0.5, rotateStart: '-10deg', rotateEnd: '14deg', driftX: '-16px', tone: 'emerald', shape: 'sphere', depth: 'mid', kind: 'check' },
  { id: 'cb-tr2', left: '84%', size: 'w-10.5 h-10.5', iconSize: 'w-5 h-5', duration: '11.8s', delay: '-6s', opacity: 0.56, rotateStart: '12deg', rotateEnd: '-14deg', driftX: '-18px', tone: 'gold', shape: 'squircle', depth: 'near', kind: 'trophy' },
  { id: 'cb-sp3', left: '93%', size: 'w-9 h-9', iconSize: 'w-4.5 h-4.5', duration: '14s', delay: '-2s', opacity: 0.48, rotateStart: '-10deg', rotateEnd: '14deg', driftX: '-14px', tone: 'violet', shape: 'sphere', depth: 'far', kind: 'sparkles' },
];

const TONE_CLASS: Record<FallingItem['tone'], string> = {
  gold: 'quiz-tile-gold',
  blue: 'quiz-tile-blue',
  emerald: 'quiz-tile-emerald',
  violet: 'quiz-tile-violet',
};

const DEPTH_CLASS: Record<FallingItem['depth'], string> = {
  near: 'z-20',
  mid: 'z-10',
  far: 'z-0 blur-[1.2px]',
};

interface FallingQuizElementsProps {
  variant?: 'viewport' | 'banner' | 'celebration';
}

export function FallingQuizElements({ variant = 'viewport' }: FallingQuizElementsProps) {
  const isBannerLike = variant === 'banner' || variant === 'celebration';
  const items =
    variant === 'celebration'
      ? CELEBRATION_ITEMS
      : variant === 'banner'
        ? BANNER_ITEMS
        : VIEWPORT_ITEMS;

  return (
    <div
      aria-hidden="true"
      className={
        isBannerLike
          ? 'pointer-events-none absolute inset-0 z-0 overflow-hidden select-none rounded-[inherit]'
          : 'pointer-events-none fixed inset-0 z-0 overflow-hidden select-none'
      }
    >
      {items.map((item) => {
        const style = {
          left: item.left,
          top: 0,
          animationDuration: item.duration,
          animationDelay: item.delay,
          '--item-opacity': item.opacity,
          '--r-start': item.rotateStart,
          '--r-end': item.rotateEnd,
          '--drift-x': item.driftX,
        } as CSSProperties;

        const isGold = item.tone === 'gold' || item.tone === 'violet';
        const iconShadow = isGold ? 'quiz-icon-shadow-gold' : 'quiz-icon-shadow';
        const shapeClass = item.shape === 'sphere' ? 'rounded-full' : 'rounded-2xl';

        return (
          <div
            key={item.id}
            style={style}
            className={`absolute flex items-center justify-center font-bold quiz-tile-3d ${shapeClass} ${
              isBannerLike ? 'animate-quiz-fall-banner' : 'animate-quiz-fall'
            } ${item.size} ${TONE_CLASS[item.tone]} ${DEPTH_CLASS[item.depth]}`}
          >
            {item.kind === 'keycap' && (
              <span
                className={`relative z-10 w-[76%] h-[76%] rounded-xl flex items-center justify-center font-bold tracking-tight ${
                  isGold ? 'quiz-keycap-dish-dark' : 'quiz-keycap-dish'
                }`}
              >
                <span className={iconShadow}>{item.label}</span>
              </span>
            )}
            {item.kind === 'question' && (
              <span className={`relative z-10 font-bold leading-none ${iconShadow}`}>
                {item.label}
              </span>
            )}
            {item.kind === 'check' && (
              <Check className={`relative z-10 stroke-[2.8] ${item.iconSize} ${iconShadow}`} />
            )}
            {item.kind === 'trophy' && (
              <Trophy className={`relative z-10 stroke-[2.1] ${item.iconSize} ${iconShadow}`} />
            )}
            {item.kind === 'grad' && (
              <GraduationCap className={`relative z-10 stroke-[2.3] ${item.iconSize} ${iconShadow}`} />
            )}
            {item.kind === 'sparkles' && (
              <Sparkles className={`relative z-10 stroke-[2.3] ${item.iconSize} ${iconShadow}`} />
            )}
            {item.kind === 'timer' && (
              <Timer className={`relative z-10 stroke-[2.4] ${item.iconSize} ${iconShadow}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
