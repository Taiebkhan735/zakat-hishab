import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ASNAF_CATEGORIES,
  CURRENCY_META,
  PAYMENT_METHODS,
  TABLE_PAGE_SIZE,
} from '../constants/zakat';
import type {
  AsnafCategory,
  Currency,
  DistributionRecord,
  EvaluatedPerson,
  Language,
  PriceSettings,
} from '../types/zakat';
import { convertFromBDT, convertToBDT, formatMoney } from '../utils/currency';
import {
  computeDistributionSummary,
  validatePaymentAgainstPayer,
} from '../utils/distribution';
import { formatGregorianDate, getDhakaIsoDate, toBengaliDigits } from '../utils/hijri';
import { t, translateNeedLevel } from '../i18n/translations';
import { WhyTooltip } from '../components/WhyTooltip';

interface DistributionPageProps {
  evaluatedPeople: EvaluatedPerson[];
  distributions: DistributionRecord[];
  prices: PriceSettings;
  currency: Currency;
  lang: Language;
  onAddDistribution: (rec: DistributionRecord) => void;
  onDeleteDistribution: (id: string) => void;
}

export const DistributionPage: React.FC<DistributionPageProps> = ({
  evaluatedPeople,
  distributions,
  prices,
  currency,
  lang,
  onAddDistribution,
  onDeleteDistribution,
}) => {
  const summary = useMemo(
    () => computeDistributionSummary(evaluatedPeople, distributions),
    [evaluatedPeople, distributions]
  );

  const [selectedRecipientHistory, setSelectedRecipientHistory] = useState<string | null>(null);
  const [recipientPage, setRecipientPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const [payerId, setPayerId] = useState<string>('');
  const [recipientId, setRecipientId] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('5000');
  const [date, setDate] = useState<string>(() => getDhakaIsoDate());
  const [method, setMethod] = useState<DistributionRecord['method']>('Cash');
  const [note, setNote] = useState<string>('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const payersWithBalance = useMemo(
    () =>
      summary.payers.map((p) => {
        const bal = summary.payerBalances.get(p.person.id);
        return { payer: p, remaining: bal?.remaining ?? p.zakatDue };
      }),
    [summary]
  );

  const eligiblePayers = useMemo(
    () => payersWithBalance.filter((pb) => pb.remaining > 0.5),
    [payersWithBalance]
  );

  const perRecipientTotals = useMemo(() => {
    const map = new Map<string, number>();
    distributions.forEach((d) => {
      map.set(d.recipientId, (map.get(d.recipientId) || 0) + d.amount);
    });
    return map;
  }, [distributions]);

  const recipientTotalPages = Math.max(
    1,
    Math.ceil(summary.eligibleRecipients.length / TABLE_PAGE_SIZE)
  );
  const safeRecipientPage = Math.min(recipientPage, recipientTotalPages);
  const visibleRecipients = useMemo(() => {
    const start = (safeRecipientPage - 1) * TABLE_PAGE_SIZE;
    return summary.eligibleRecipients.slice(start, start + TABLE_PAGE_SIZE);
  }, [summary.eligibleRecipients, safeRecipientPage]);

  const openModalForRecipient = (recId?: string) => {
    const defaultPayer = eligiblePayers[0];
    setPayerId(defaultPayer?.payer.person.id || '');
    setRecipientId(recId || summary.eligibleRecipients[0]?.person.id || '');
    const suggestedBDT = Math.min(5000, defaultPayer?.remaining ?? 5000);
    const suggestedDisplay = convertFromBDT(suggestedBDT, currency, prices);
    setAmountInput(String(Number(suggestedDisplay.toFixed(currency === 'BDT' ? 0 : 2))));
    setDate(getDhakaIsoDate());
    setMethod('Cash');
    setNote('');
    setPaymentError(null);
    setModalOpen(true);
  };

  const handleRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const recipient = summary.eligibleRecipients.find((r) => r.person.id === recipientId);
    if (!recipient) return;

    const parsed = parseFloat(amountInput);
    const amountBDT = Number.isFinite(parsed)
      ? Math.round(convertToBDT(parsed, currency, prices))
      : 0;

    const check = validatePaymentAgainstPayer(amountBDT, payerId, summary.payerBalances);
    if (!check.valid) {
      if (check.reason === 'non_positive') {
        setPaymentError(
          lang === 'bn' ? 'পরিমাণ অবশ্যই ০-এর বেশি হতে হবে।' : 'Amount must be greater than 0.'
        );
      } else if (check.reason === 'exceeds_remaining') {
        const remStr = formatMoney(check.remaining ?? 0, currency, prices, lang);
        setPaymentError(
          lang === 'bn'
            ? `দাতার অবশিষ্ট যাকাতের (${remStr}) চেয়ে বেশি প্রদান করা যাবে না।`
            : `Payment cannot exceed the payer's remaining zakat due (${remStr}).`
        );
      } else {
        setPaymentError(
          lang === 'bn' ? 'একজন বৈধ যাকাতদাতা নির্বাচন করুন।' : 'Please select a valid payer.'
        );
      }
      return;
    }

    const payer = summary.payers.find((p) => p.person.id === payerId);
    const newRecord: DistributionRecord = {
      id: `d-${Date.now()}`,
      payerId: payer!.person.id,
      payerName: payer!.person.name,
      recipientId: recipient.person.id,
      recipientName: recipient.person.name,
      category: (recipient.person.asnafCategory === 'none'
        ? 'fuqara'
        : recipient.person.asnafCategory) as AsnafCategory,
      amount: amountBDT,
      date,
      method,
      note: note.trim(),
    };

    onAddDistribution(newRecord);
    setPaymentError(null);
    setModalOpen(false);
  };

  const visibleHistory = useMemo(() => {
    const sorted = [...distributions].sort((a, b) => b.date.localeCompare(a.date));
    if (!selectedRecipientHistory) return sorted;
    return sorted.filter((d) => d.recipientId === selectedRecipientHistory);
  }, [distributions, selectedRecipientHistory]);

  const symbol = CURRENCY_META[currency].symbol;
  const canRecordPayment =
    summary.eligibleRecipients.length > 0 && eligiblePayers.length > 0;

  const translateMethod = (m: DistributionRecord['method']) => {
    if (lang === 'en') return m;
    return PAYMENT_METHODS.find((pm) => pm.id === m)?.labelBn || m;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">{t(lang, 'distTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t(lang, 'distSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => openModalForRecipient()}
          disabled={!canRecordPayment}
          title={
            !canRecordPayment
              ? lang === 'bn'
                ? 'দাতার অবশিষ্ট যাকাত ও যোগ্য গ্রহীতা প্রয়োজন'
                : 'Requires at least one payer with remaining zakat due and one eligible recipient'
              : undefined
          }
          className="rounded-xl bg-[#F0A060] hover:bg-[#e58c45] disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'recordPayment')}</span>
        </button>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'মোট সংগৃহীত / প্রদেয় তহবিল' : 'Total Zakat Pool Due'}
          </p>
          <p className="text-xl font-bold text-[#1f6fb0] mt-1">
            {formatMoney(summary.totalCollected, currency, prices, lang)}
          </p>
        </div>
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'মোট বণ্টনকৃত' : 'Total Distributed'}
          </p>
          <p className="text-xl font-bold text-[#b45d1a] mt-1">
            {formatMoney(summary.totalDistributed, currency, prices, lang)}
          </p>
        </div>
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'বণ্টন বাকি (পেন্ডিং)' : 'Remaining Pending Pool'}
          </p>
          <p className="text-xl font-bold text-slate-800 mt-1">
            {formatMoney(summary.totalPending, currency, prices, lang)}
          </p>
        </div>
      </div>

      {/* Category Progress Grid (8 Asnaf from Qur'an 9:60) */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-3.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-800">
            {lang === 'bn'
              ? '৮টি খাত অনুযায়ী বণ্টন ও অবশিষ্ট বরাদ্দ (কুরআন ৯:৬০)'
              : 'Distributed vs. Pending Share by Asnaf Category (Qur’an 9:60)'}
          </h2>
          <WhyTooltip
            lang={lang}
            text={
              lang === 'bn'
                ? 'সুরা আত-তাওবাহ (৯:৬০) অনুযায়ী ৮টি খাত; বাকি তহবিল যোগ্য গ্রহীতার সংখ্যা অনুযায়ী আনুপাতিকভাবে দেখানো হয়েছে।'
                : 'Remaining Pending Pool is allocated proportionally across categories with eligible recipients so Paid + Pending reconciles cleanly.'
            }
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {summary.categoryStats.map((cat) => {
            const totalCat = cat.distributed + cat.pending;
            const pct =
              totalCat > 0
                ? Math.min(100, Math.round((cat.distributed / totalCat) * 100))
                : cat.distributed > 0
                ? 100
                : 0;
            return (
              <div key={cat.id} className="glass-subcard p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">
                      {lang === 'bn' ? cat.nameBn : cat.nameEn}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {lang === 'bn'
                        ? `${toBengaliDigits(cat.recipientCount)} জন গ্রহীতা`
                        : `${cat.recipientCount} eligible`}
                    </p>
                  </div>
                  <span className="text-[11px] font-serif text-slate-500 shrink-0" lang="ar">
                    {cat.arabic}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/75 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F0A060]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>
                    {lang === 'bn' ? 'প্রদত্ত: ' : 'Paid: '}
                    <strong>
                      {formatMoney(cat.distributed, currency, prices, lang, { compact: true })}
                    </strong>
                  </span>
                  <span>
                    {lang === 'bn' ? 'বাকি: ' : 'Pending: '}
                    <strong>
                      {formatMoney(cat.pending, currency, prices, lang, { compact: true })}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Eligible Recipients Prioritized List */}
        <div className="lg:col-span-7 glass-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-semibold text-slate-800">
              {lang === 'bn' ? 'যোগ্য গ্রহীতা ও অগ্রাধিকার স্কোর' : 'Eligible Recipients & Priority'}
            </h2>
            <span className="text-xs text-slate-500">
              {lang === 'bn'
                ? `${toBengaliDigits(summary.eligibleRecipients.length)} জন`
                : `${summary.eligibleRecipients.length} eligible`}
            </span>
          </div>
          <div className="overflow-x-auto max-h-[540px] custom-scroll">
            <table className="w-full text-left min-w-[600px]">
              <thead className="sticky top-0 z-10 bg-white/90 backdrop-blur-md">
                <tr className="border-b border-slate-200/70 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4 font-semibold">
                    {lang === 'bn' ? 'গ্রহীতা' : 'Recipient'}
                  </th>
                  <th className="py-3 px-3 font-semibold">{lang === 'bn' ? 'খাত' : 'Category'}</th>
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn' ? 'প্রয়োজন / স্কোর' : 'Need & Score'}
                  </th>
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn' ? 'প্রাপ্ত অর্থ' : 'Received'}
                  </th>
                  <th className="py-3 px-4 text-right font-semibold">
                    {lang === 'bn' ? 'পদক্ষেপ' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 text-xs">
                {visibleRecipients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {lang === 'bn'
                        ? 'কোনো যোগ্য গ্রহীতা নেই।'
                        : 'No eligible recipients currently listed.'}
                    </td>
                  </tr>
                ) : (
                  visibleRecipients.map((ev) => {
                    const p = ev.person;
                    const cat = ASNAF_CATEGORIES.find((c) => c.id === p.asnafCategory);
                    const received = perRecipientTotals.get(p.id) || 0;
                    const isSelected = selectedRecipientHistory === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-orange-50/70' : 'hover:bg-white/50'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{p.name}</div>
                          <div className="text-[11px] text-slate-500">{p.area || '—'}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-block rounded-full bg-orange-100/90 text-[#b45d1a] px-2.5 py-0.5 text-[11px] font-medium">
                            {lang === 'bn'
                              ? cat?.nameBn.split(' (')[0]
                              : cat?.nameEn.split(' (')[0]}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                ev.needLevel === 'Critical'
                                  ? 'bg-rose-100 text-rose-800'
                                  : ev.needLevel === 'High'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {translateNeedLevel(ev.needLevel, lang)} (
                              {lang === 'bn'
                                ? toBengaliDigits(ev.priorityScore)
                                : ev.priorityScore}
                              )
                            </span>
                            <WhyTooltip
                              lang={lang}
                              text={lang === 'bn' ? ev.whySummaryBn : ev.whySummary}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          {formatMoney(received, currency, prices, lang)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedRecipientHistory(isSelected ? null : p.id)
                              }
                              className="rounded-xl px-3 min-h-[44px] sm:min-h-[30px] bg-white/85 hover:bg-white border border-slate-200 text-slate-700 text-[11px] font-medium cursor-pointer"
                            >
                              {isSelected
                                ? lang === 'bn'
                                  ? 'সব'
                                  : 'All'
                                : lang === 'bn'
                                ? 'ইতিহাস'
                                : 'History'}
                            </button>
                            <button
                              type="button"
                              disabled={eligiblePayers.length === 0}
                              onClick={() => openModalForRecipient(p.id)}
                              className="rounded-xl px-3 min-w-[48px] min-h-[44px] sm:min-w-[44px] sm:min-h-[30px] bg-[#F0A060]/25 hover:bg-[#F0A060]/35 disabled:opacity-40 text-[#9c4c11] text-[11px] font-semibold cursor-pointer"
                            >
                              {lang === 'bn' ? 'দিন' : 'Pay'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {recipientTotalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-600 bg-white/40">
              <span>
                {lang === 'bn'
                  ? `পৃষ্ঠা ${toBengaliDigits(safeRecipientPage)} / ${toBengaliDigits(
                      recipientTotalPages
                    )}`
                  : `Page ${safeRecipientPage} of ${recipientTotalPages}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeRecipientPage <= 1}
                  onClick={() => setRecipientPage((p) => Math.max(1, p - 1))}
                  aria-label={lang === 'bn' ? 'আগের পৃষ্ঠা' : 'Previous page'}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/80 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={safeRecipientPage >= recipientTotalPages}
                  onClick={() => setRecipientPage((p) => Math.min(recipientTotalPages, p + 1))}
                  aria-label={lang === 'bn' ? 'পরের পৃষ্ঠা' : 'Next page'}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/80 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Per-Recipient & Overall Payment History */}
        <div className="lg:col-span-5 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#b45d1a]" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-semibold text-slate-800">
                {selectedRecipientHistory
                  ? lang === 'bn'
                    ? 'গ্রহীতার পেমেন্ট ইতিহাস'
                    : 'Recipient Payment History'
                  : lang === 'bn'
                  ? 'সাম্প্রতিক যাকাত বণ্টন'
                  : 'Recent Disbursements'}
              </h3>
            </div>
            {selectedRecipientHistory && (
              <button
                type="button"
                onClick={() => setSelectedRecipientHistory(null)}
                className="text-xs font-semibold text-[#1f6fb0] hover:underline min-h-[44px] sm:min-h-[28px] px-2 cursor-pointer"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'Show all'}
              </button>
            )}
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto custom-scroll pr-1">
            {visibleHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {lang === 'bn'
                  ? 'এখনো কোনো বণ্টন রেকর্ড করা হয়নি।'
                  : 'No disbursements recorded yet.'}
              </p>
            ) : (
              visibleHistory.map((rec) => {
                const cat = ASNAF_CATEGORIES.find((c) => c.id === rec.category);
                return (
                  <div
                    key={rec.id}
                    className="glass-subcard p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#b45d1a] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {rec.recipientName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {lang === 'bn' ? 'দাতা: ' : 'From: '}
                        <span className="font-medium text-slate-700">{rec.payerName}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                        <span className="rounded bg-white/85 px-1.5 py-0.5 border border-slate-200/70">
                          {formatGregorianDate(rec.date, lang)}
                        </span>
                        <span className="rounded bg-white/85 px-1.5 py-0.5 border border-slate-200/70">
                          {translateMethod(rec.method)}
                        </span>
                        <span className="rounded bg-orange-50 text-[#b45d1a] px-1.5 py-0.5 font-medium">
                          {lang === 'bn'
                            ? cat?.nameBn.split(' (')[0]
                            : cat?.nameEn.split(' (')[0]}
                        </span>
                      </div>
                      {rec.note && <p className="text-[11px] text-slate-500 italic">{rec.note}</p>}
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span className="text-xs sm:text-sm font-bold text-slate-800">
                        {formatMoney(rec.amount, currency, prices, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteDistribution(rec.id)}
                        aria-label={
                          lang === 'bn'
                            ? `${rec.recipientName}-এর পেমেন্ট মুছুন`
                            : `Remove payment to ${rec.recipientName}`
                        }
                        className="min-w-[44px] min-h-[44px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Record Zakat Payment Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
        >
          <div className="glass-card bg-white/95 max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-4">
              <h3 id="payment-modal-title" className="text-base font-bold text-slate-800">
                {t(lang, 'recordPayment')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close dialog'}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleRecordSubmit} className="space-y-3.5 text-xs sm:text-sm">
              {paymentError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700"
                >
                  {paymentError}
                </div>
              )}

              <label className="block">
                <span className="font-medium text-slate-700">
                  {lang === 'bn' ? 'যাকাতদাতা (অবশিষ্ট প্রদেয়)' : 'From Payer (Remaining Due)'}
                </span>
                <select
                  value={payerId}
                  onChange={(e) => {
                    setPayerId(e.target.value);
                    setPaymentError(null);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                >
                  {eligiblePayers.map(({ payer, remaining }) => (
                    <option key={payer.person.id} value={payer.person.id}>
                      {payer.person.name} —{' '}
                      {lang === 'bn' ? 'বাকি ' : 'Remaining '}
                      {formatMoney(remaining, currency, prices, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">
                  {lang === 'bn' ? 'গ্রহীতা (যোগ্য তালিকা)' : 'To Eligible Recipient'}
                </span>
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                >
                  {summary.eligibleRecipients.map((r) => (
                    <option key={r.person.id} value={r.person.id}>
                      {r.person.name} — {translateNeedLevel(r.needLevel, lang)} (
                      {lang === 'bn' ? toBengaliDigits(r.priorityScore) : r.priorityScore})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? `পরিমাণ (${symbol})` : `Amount (${symbol})`}
                  </span>
                  <input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setPaymentError(null);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'তারিখ' : 'Date'}
                  </span>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-slate-700">
                  {lang === 'bn' ? 'মাধ্যম' : 'Payment Method'}
                </span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as DistributionRecord['method'])}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {lang === 'bn' ? pm.labelBn : pm.labelEn}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">
                  {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: চিকিৎসা সহায়তা'
                      : 'e.g. Monthly stipend / medical relief'
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl px-5 min-h-[44px] bg-[#F0A060] hover:bg-[#e58c45] text-white font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
