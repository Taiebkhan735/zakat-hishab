import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import type { Language } from '../types/zakat';

interface WhyTooltipProps {
  text: string;
  lang?: Language;
  align?: 'left' | 'right' | 'center';
}

export const WhyTooltip: React.FC<WhyTooltipProps> = ({ text, lang = 'en', align = 'center' }) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;

  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'top',
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const tooltipId = useId();

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = Math.min(288, window.innerWidth - 24);
    let left =
      align === 'left'
        ? rect.left
        : align === 'right'
        ? rect.right - tooltipWidth
        : rect.left + rect.width / 2 - tooltipWidth / 2;

    left = Math.max(12, Math.min(left, window.innerWidth - tooltipWidth - 12));
    const showBelow = rect.top < 140;
    const top = showBelow ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left, placement: showBelow ? 'bottom' : 'top' });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setHovered(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, [open, align]);

  return (
    <span className="inline-flex items-center align-middle shrink-0">
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((v) => !v);
        }}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        aria-label={lang === 'bn' ? 'কেন এই ফলাফল?' : 'Why this result?'}
        className="inline-flex items-center justify-center gap-1 rounded-full bg-slate-100/90 hover:bg-sky-50 border border-slate-200/90 px-2.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[26px] text-[11px] font-medium text-slate-600 hover:text-sky-700 transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5 text-[#4A9FE0] shrink-0" aria-hidden="true" />
        <span>{lang === 'bn' ? 'কেন?' : 'Why?'}</span>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: Math.min(288, window.innerWidth - 24),
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
            }}
            className="z-[9999] rounded-xl bg-slate-900/95 text-white text-xs leading-relaxed p-3 shadow-2xl backdrop-blur-md pointer-events-none border border-white/10"
          >
            <p className="font-semibold text-sky-200 mb-1">
              {lang === 'bn' ? 'প্রযোজ্য যাকাত বিধান:' : 'Rule Applied:'}
            </p>
            <p className="text-slate-100">{text}</p>
          </div>,
          document.body
        )}
    </span>
  );
};
