import React, { useMemo, useState } from 'react';
import { CheckCircle2, History, Plus, Trash2, X } from 'lucide-react';
import type {
  AsnafCategory,
  Currency,
  DistributionRecord,
  EvaluatedPerson,
  Language,
  PriceSettings,
} from '../types/zakat';
import { ASNAF_CATEGORIES } from '../utils/zakatRules';
import { convertToBDT, CURRENCY_META, formatMoney } from '../utils/currency';
import { formatIsoDate, toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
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
  const payers = useMemo(
    () => evaluatedPeople.filter((p) => p.status === 'must_give'),
    [evaluatedPeople]
  );
  const eligibleRecipients = useMemo(
    () =>
      evaluatedPeople
        .filter((p) => p.status === 'eligible_receive')
        .sort((a, b) => b.priorityScore - a.priorityScore),
    [evaluatedPeople]
  );

  const [selectedRecipientHistory, setSelectedRecipientHistory] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [payerId, setPayerId] = useState<string>(payers[0]?.person.id || '');
  const [recipientId, setRecipientId] = useState<string>(eligibleRecipients[0]?.person.id || '');
  const [amountInput, setAmountInput] = useState<string>('5000');
  const [date, setDate] = useState<string>(formatIsoDate(new Date()));
  const [method, setMethod] = useState<DistributionRecord['method']>('Cash');
  const [note, setNote] = useState<string>('');

  const totalZakatDue = payers.reduce((s, p) => s + p.zakatDue, 0);
  const totalDistributed = distributions.reduce((s, d) => s + d.amount, 0);
  const totalPending = Math.max(0, totalZakatDue - totalDistributed);

  // Per-category summary across all 8 Qur'an 9:60 Asnaf categories
  const categoryStats = useMemo(() => {
    const shareTarget = eligibleRecipients.length > 0 ? totalZakatDue / Math.max(1, eligibleRecipients.length) : 0;
    return ASNAF_CATEGORIES.map((cat) => {
      const catRecipients = eligibleRecipients.filter((r) => r.person.asnafCategory === cat.id);
      const distributed = distributions
        .filter((d) => d.category === cat.id)
        .reduce((acc, d) => acc + d.amount, 0);
      const target = catRecipients.length * shareTarget;
      const pending = Math.max(0, target - distributed);
      return {
        ...cat,
        recipientCount: catRecipients.length,
        distributed,
        pending,
      };
    });
  }, [eligibleRecipients, distributions, totalZakatDue]);

  const perRecipientTotals = useMemo(() => {
    const map = new Map<string, number>();
    distributions.forEach((d) => {
      map.set(d.recipientId, (map.get(d.recipientId) || 0) + d.amount);
    });
    return map;
  }, [distributions]);

  const openModalForRecipient = (recId?: string) => {
    setPayerId(payers[0]?.person.id || 'external');
    setRecipientId(recId || eligibleRecipients[0]?.person.id || '');
    setAmountInput(currency === 'BDT' ? '5000' : '50');
    setDate(formatIsoDate(new Date()));
    setMethod('Cash');
    setNote('');
    setModalOpen(true);
  };

  const handleRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const recipient = eligibleRecipients.find((r) => r.person.id === recipientId);
    if (!recipient) return;

    const payer = payers.find((p) => p.person.id === payerId);
    const amountBDT = Math.round(
      convertToBDT(Math.max(0, parseFloat(amountInput) || 0), currency, prices)
    );
    if (amountBDT <= 0) return;

    const newRecord: DistributionRecord = {
      id: `d-${Date.now()}`,
      payerId: payer ? payer.person.id : 'external',
      payerName: payer ? payer.person.name : lang === 'bn' ? 'স্বতন্ত্র যাকাতদাতা' : 'Individual Payer',
      recipientId: recipient.person.id,
      recipientName: recipient.person.name,
      category: (recipient.person.asnafCategory === 'none' ? 'fuqara' : recipient.person.asnafCategory) as AsnafCategory,
      amount: amountBDT,
      date,
      method,
      note,
    };

    onAddDistribution(newRecord);
    setModalOpen(false);
  };

  const visibleHistory = useMemo(() => {
    const sorted = [...distributions].sort((a, b) => b.date.localeCompare(a.date));
    if (!selectedRecipientHistory) return sorted;
    return sorted.filter((d) => d.recipientId === selectedRecipientHistory);
  }, [distributions, selectedRecipientHistory]);

  const symbol = CURRENCY_META[currency].symbol;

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
          disabled={eligibleRecipients.length === 0}
          className="rounded-xl bg-[#F0A060] hover:bg-[#e58c45] disabled:opacity-50 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'recordPayment')}</span>
        </button>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট সংগৃহীত / প্রদেয় তহবিল' : 'Total Zakat Pool Due'}</p>
          <p className="text-xl font-bold text-[#2d82c4] mt-1">
            {formatMoney(totalZakatDue, currency, prices, lang)}
          </p>
        </div>
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট বণ্টনকৃত' : 'Total Distributed'}</p>
          <p className="text-xl font-bold text-[#c9722c] mt-1">
            {formatMoney(totalDistributed, currency, prices, lang)}
          </p>
        </div>
        <div className="glass-card p-4 sm:p-5">
          <p className="text-xs text-slate-500">{lang === 'bn' ? 'বণ্টন বাকি (পেন্ডিং)' : 'Remaining Pending Pool'}</p>
          <p className="text-xl font-bold text-slate-800 mt-1">
            {formatMoney(totalPending, currency, prices, lang)}
          </p>
        </div>
      </div>

      {/* Category Progress Grid (8 Asnaf from Qur'an 9:60) */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-3.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-800">
            {lang === 'bn' ? '৮টি খাত অনুযায়ী বণ্টন ও বাকি (কুরআন ৯:৬০)' : 'Pending vs. Distributed by Asnaf Category (Qur’an 9:60)'}
          </h2>
          <WhyTooltip
            lang={lang}
            text={
              lang === 'bn'
                ? 'সুরা আত-তাওবাহ (৯:৬০) অনুযায়ী যাকাত বণ্টনের ৮টি নির্ধারিত খাত।'
                : 'Zakat may only be disbursed across these 8 categories specified in Surah At-Tawbah 9:60.'
            }
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {categoryStats.map((cat) => {
            const totalCat = cat.distributed + cat.pending;
            const pct = totalCat > 0 ? Math.min(100, Math.round((cat.distributed / totalCat) * 100)) : cat.distributed > 0 ? 100 : 0;
            return (
              <div key={cat.id} className="glass-subcard p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {lang === 'bn' ? cat.nameBn : cat.nameEn}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {lang === 'bn'
                        ? `${toBengaliDigits(cat.recipientCount)} জন গ্রহীতা`
                        : `${cat.recipientCount} eligible`}
                    </p>
                  </div>
                  <span className="text-[11px] font-serif text-slate-500">{cat.arabic}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F0A060]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>
                    {lang === 'bn' ? 'প্রদত্ত: ' : 'Paid: '}
                    <strong>{formatMoney(cat.distributed, currency, prices, lang, { compact: true })}</strong>
                  </span>
                  <span>
                    {lang === 'bn' ? 'বাকি: ' : 'Pending: '}
                    <strong>{formatMoney(cat.pending, currency, prices, lang, { compact: true })}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Section: Eligible Recipients Prioritized List + Ledger History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Eligible Recipients Prioritized List */}
        <div className="lg:col-span-7 glass-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-semibold text-slate-800">
              {lang === 'bn' ? 'যোগ্য গ্রহীতা ও অগ্রাধিকার স্কোর' : 'Eligible Recipients & Priority'}
            </h2>
            <span className="text-xs text-slate-500">
              {lang === 'bn'
                ? `${toBengaliDigits(eligibleRecipients.length)} জন`
                : `${eligibleRecipients.length} eligible`}
            </span>
          </div>
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200/60 text-[11px] uppercase text-slate-400 bg-white/40">
                  <th className="py-3 px-4 font-semibold">{lang === 'bn' ? 'গ্রহীতা' : 'Recipient'}</th>
                  <th className="py-3 px-3 font-semibold">{lang === 'bn' ? 'খাত' : 'Category'}</th>
                  <th className="py-3 px-3 font-semibold">{lang === 'bn' ? 'প্রয়োজন / স্কোর' : 'Need & Score'}</th>
                  <th className="py-3 px-3 font-semibold">{lang === 'bn' ? 'প্রাপ্ত অর্থ' : 'Received'}</th>
                  <th className="py-3 px-4 text-right font-semibold">{lang === 'bn' ? 'পদক্ষেপ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 text-xs">
                {eligibleRecipients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      {lang === 'bn' ? 'কোনো যোগ্য গ্রহীতা নেই।' : 'No eligible recipients currently listed.'}
                    </td>
                  </tr>
                ) : (
                  eligibleRecipients.map((ev) => {
                    const p = ev.person;
                    const cat = ASNAF_CATEGORIES.find((c) => c.id === p.asnafCategory);
                    const received = perRecipientTotals.get(p.id) || 0;
                    const isSelected = selectedRecipientHistory === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${isSelected ? 'bg-orange-50/60' : 'hover:bg-white/45'}`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{p.name}</div>
                          <div className="text-[11px] text-slate-500">{p.area}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-block rounded-full bg-orange-100/80 text-[#c26a22] px-2.5 py-0.5 text-[11px] font-medium">
                            {lang === 'bn' ? cat?.nameBn.split(' (')[0] : cat?.nameEn.split(' (')[0]}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                ev.needLevel === 'Critical'
                                  ? 'bg-rose-100 text-rose-700'
                                  : ev.needLevel === 'High'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-700'
                              }`}
                            >
                              {ev.needLevel} ({lang === 'bn' ? toBengaliDigits(ev.priorityScore) : ev.priorityScore})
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
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRecipientHistory(isSelected ? null : p.id)
                            }
                            className="rounded-lg px-2.5 py-1 bg-white/80 hover:bg-white border border-slate-200 text-slate-600 text-[11px] font-medium cursor-pointer"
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
                            onClick={() => openModalForRecipient(p.id)}
                            className="rounded-lg px-2.5 py-1 bg-[#F0A060]/20 hover:bg-[#F0A060]/30 text-[#c26a22] text-[11px] font-semibold cursor-pointer"
                          >
                            {lang === 'bn' ? 'দিন' : 'Pay'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Per-Recipient & Overall Payment History */}
        <div className="lg:col-span-5 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#F0A060]" />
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
                className="text-xs text-[#4A9FE0] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'Show all'}
              </button>
            )}
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto custom-scroll pr-1">
            {visibleHistory.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                {lang === 'bn' ? 'এখনো কোনো বণ্টন রেকর্ড করা হয়নি।' : 'No disbursements recorded yet.'}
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
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#F0A060] shrink-0" />
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {rec.recipientName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {lang === 'bn' ? 'দাতা: ' : 'From: '}
                        <span className="font-medium text-slate-700">{rec.payerName}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                        <span className="rounded bg-white/80 px-1.5 py-0.5 border border-slate-200/70">
                          {rec.date}
                        </span>
                        <span className="rounded bg-white/80 px-1.5 py-0.5 border border-slate-200/70">
                          {rec.method}
                        </span>
                        <span className="rounded bg-orange-50 text-[#c26a22] px-1.5 py-0.5">
                          {lang === 'bn' ? cat?.nameBn.split(' (')[0] : cat?.nameEn.split(' (')[0]}
                        </span>
                      </div>
                      {rec.note && <p className="text-[11px] text-slate-500 italic">{rec.note}</p>}
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                      <span className="text-xs sm:text-sm font-bold text-slate-800">
                        {formatMoney(rec.amount, currency, prices, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteDistribution(rec.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4">
          <div className="glass-card bg-white/95 max-w-md w-full p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-4">
              <h3 className="text-base font-bold text-slate-800">{t(lang, 'recordPayment')}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordSubmit} className="space-y-3.5 text-xs sm:text-sm">
              <label className="block">
                <span className="font-medium text-slate-600">
                  {lang === 'bn' ? 'যাকাতদাতা (উৎস)' : 'From Payer'}
                </span>
                <select
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  {payers.map((p) => (
                    <option key={p.person.id} value={p.person.id}>
                      {p.person.name} ({formatMoney(p.zakatDue, currency, prices, lang)})
                    </option>
                  ))}
                  <option value="external">
                    {lang === 'bn' ? 'অন্যান্য / নগদ তহবিল' : 'External / Cash Pool'}
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-600">
                  {lang === 'bn' ? 'গ্রহীতা (যোগ্য তালিকা)' : 'To Eligible Recipient'}
                </span>
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  {eligibleRecipients.map((r) => (
                    <option key={r.person.id} value={r.person.id}>
                      {r.person.name} — {r.needLevel} ({r.priorityScore})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? `পরিমাণ (${symbol})` : `Amount (${symbol})`}
                  </span>
                  <input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'তারিখ' : 'Date'}</span>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-slate-600">{lang === 'bn' ? 'মাধ্যম' : 'Payment Method'}</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as DistributionRecord['method'])}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="Cash">Cash</option>
                  <option value="bKash / Nagad">bKash / Nagad</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="In-Kind">In-Kind (Food/Goods)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-600">{lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: চিকিৎসা সহায়তা' : 'e.g. Monthly stipend / medical relief'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl px-5 py-2 bg-[#F0A060] hover:bg-[#e58c45] text-white font-semibold cursor-pointer"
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
