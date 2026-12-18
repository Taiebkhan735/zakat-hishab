import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import type { Language } from '../types/zakat';

interface WhyTooltipProps {
  text: string;
  lang?: Language;
  align?: 'left' | 'right' | 'center';
}

export const WhyTooltip: React.FC<WhyTooltipProps> = ({ text, lang = 'en', align = 'center' }) => {
  const [open, setOpen] = useState(false);

  const posClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex items-center gap-1 rounded-full bg-slate-100/80 hover:bg-sky-50 border border-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:text-sky-700 transition-colors cursor-pointer"
        aria-label={lang === 'bn' ? 'কেন এই ফলাফল?' : 'Why this result?'}
      >
        <HelpCircle className="w-3 h-3 text-[#4A9FE0]" />
        <span>{lang === 'bn' ? 'কেন?' : 'Why?'}</span>
      </button>

      {open && (
        <div
          className={`absolute bottom-full mb-2 z-50 w-64 sm:w-72 rounded-xl bg-slate-900/95 text-white text-xs leading-relaxed p-3 shadow-xl backdrop-blur-md pointer-events-none ${posClass}`}
        >
          <p className="font-medium text-sky-200 mb-1">
            {lang === 'bn' ? 'প্রযোজ্য যাকাত বিধান:' : 'Rule Applied:'}
          </p>
          <p className="text-slate-100">{text}</p>
        </div>
      )}
    </span>
  );
};
