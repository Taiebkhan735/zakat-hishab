import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Language } from '../types/zakat';

export type FooterTopic = 'terms' | 'faq' | 'docs' | 'contact' | null;

interface FooterModalProps {
  topic: FooterTopic;
  onClose: () => void;
  lang: Language;
}

export const FooterModal: React.FC<FooterModalProps> = ({ topic, onClose, lang }) => {
  useEffect(() => {
    if (!topic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topic, onClose]);

  if (!topic) return null;

  const content = {
    terms: {
      title: lang === 'bn' ? 'শর্তাবলী ও দায়মুক্তি' : 'Terms & Disclaimer',
      body:
        lang === 'bn'
          ? 'যাকাত হিসাব একটি গণনামূলক ও ব্যবস্থাপনা সহায়ক ওয়েব অ্যাপ্লিকেশন। আপনার সমস্ত তথ্য আপনার ব্রাউজারের localStorage-এ সংরক্ষিত হয় এবং কোনো সার্ভারে পাঠানো হয় না। জটিল পারিবারিক, ব্যবসায়িক বা মাজহাব-ভিত্তিক প্রশ্নের জন্য অনুগ্রহ করে একজন যোগ্য মুফতি বা আলেমের পরামর্শ নিন।'
          : 'Zakat Hishab is an informational calculation and record-keeping aid. All personal financial data remains strictly in your browser localStorage and is never transmitted to any server. For complex business, inheritance, or madhhab-specific rulings, please consult a qualified Islamic scholar.',
    },
    faq: {
      title: lang === 'bn' ? 'সাধারণ জিজ্ঞাসা (FAQ)' : 'Frequently Asked Questions',
      body:
        lang === 'bn'
          ? '১. বাংলাদেশে কোন নেসাব ব্যবহার করা হয়? উত্তর: হানাফি মাজহাব অনুযায়ী নগদ ও মিশ্র সম্পদে ৬১২.৩৬ গ্রাম রূপার নেসাব প্রচলিত।\n২. হাওল কী? উত্তর: সম্পদ নেসাব পরিমাণে পৌঁছানোর পর ১ হিজরি চান্দ্র বছর (প্রায় ৩৫৪ দিন) অতিক্রান্ত হওয়া।\n৩. নিকটাত্মীয়কে কি যাকাত দেওয়া যায়? উত্তর: পিতামাতা, দাদা-দাদি, সন্তান, নাতি-নাতনি ও স্বামী/স্ত্রীকে যাকাত দেওয়া যায় না; তবে দরিদ্র ভাই-বোন বা চাচা-মামাকে দেওয়া যায়।'
          : '1. Which Nisab is standard in Bangladesh? Silver Nisab (612.36g) is widely followed in Hanafi fiqh for cash and mixed wealth as it benefits more recipients.\n2. What is Hawl? One full Hijri lunar year (~354 days) after net wealth reaches Nisab.\n3. Can relatives receive Zakat? Ascendants (parents/grandparents), descendants (children/grandchildren), and spouses cannot; siblings, aunts, uncles, and cousins in need are eligible.',
    },
    docs: {
      title: lang === 'bn' ? 'হিসাবের নিয়মাবলী (Docs)' : 'Calculation & Eligibility Docs',
      body:
        lang === 'bn'
          ? '• যাকাত হার: নিট যাকাতযোগ্য সম্পদের ২.৫%।\n• স্বর্ণ ও রূপা: ক্যারেট বিশুদ্ধতা (২৪/২২/২১/১৮K) অনুযায়ী বাজারমূল্য নির্ণয় হয়।\n• ৮টি খাত (কুরআন ৯:৬০): ফুকারা, মাসাকিন, আমিল, মুয়াল্লাফাতুল কুলুব, রিকাব, গারিমিন, ফি সাবিলিল্লাহ, ইবনুস সাবিল।'
          : '• Rate: 2.5% of Net Zakatable Wealth (Gross Zakatable Assets minus immediate debts, due bills, and current-year loan obligations).\n• Gold Purity: Adjusted automatically by Karat (24K=100%, 22K=91.7%, 21K=87.5%, 18K=75%).\n• Eight Eligible Categories (Qur’an 9:60): Al-Fuqara, Al-Masakin, Amil, Muallafatul Qulub, Ar-Riqab, Al-Gharimin, Fi Sabilillah, Ibn as-Sabil.',
    },
    contact: {
      title: lang === 'bn' ? 'যোগাযোগ ও সহায়তা' : 'Contact & Community',
      body:
        lang === 'bn'
          ? 'যাকাত হিসাব ওপেন-সোর্স কমিউনিটি ব্যবহারের জন্য তৈরি। পরামর্শ বা বাগ রিপোর্টের জন্য স্থানীয় ডেভেলপমেন্ট দল বা মসজিদ যাকাত কমিটির সাথে যোগাযোগ করুন।'
          : 'Zakat Hishab is built for families, mosques, and community zakat committees. All calculations run offline in your browser. Reach out to your local mosque zakat committee or project maintainer for support.',
    },
  }[topic];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
    >
      <div className="glass-card bg-white/95 max-w-lg w-full p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-4">
          <h3 id="footer-modal-title" className="text-base font-bold text-slate-800">
            {content.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close dialog'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {content.body}
        </p>
      </div>
    </div>
  );
};
