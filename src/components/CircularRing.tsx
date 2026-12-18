import React from 'react';
import { toBengaliDigits } from '../utils/hijri';
import type { Language } from '../types/zakat';

interface CircularRingProps {
  percentage: number;
  color: string;
  trackColor?: string;
  size?: number;
  strokeWidth?: number;
  lang?: Language;
  label?: string;
}

export const CircularRing: React.FC<CircularRingProps> = ({
  percentage,
  color,
  trackColor = 'rgba(148, 163, 184, 0.16)',
  size = 92,
  strokeWidth = 7.5,
  lang = 'en',
  label,
}) => {
  const safe = Number.isFinite(percentage) ? percentage : 0;
  const clamped = Math.max(0, Math.min(100, safe));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const formatted = `${clamped.toFixed(2)}%`;
  const display = lang === 'bn' ? toBengaliDigits(formatted) : formatted;
  const ariaLabel = label ? `${display} — ${label}` : display;

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="absolute text-[15px] font-semibold text-slate-800 tracking-tight">
        {display}
      </span>
    </div>
  );
};
