import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ASNAF_CATEGORIES, MAX_MONETARY_INPUT, TABLE_PAGE_SIZE } from '../constants/zakat';
import type {
  AsnafCategory,
  Currency,
  EvaluatedPerson,
  Language,
  PersonRecord,
  PersonStatus,
  PriceSettings,
  RelationToPayer,
} from '../types/zakat';
import { convertFromBDT, convertToBDT, CURRENCY_META, formatMoney } from '../utils/currency';
import { exportPeopleToCsv, importPeopleFromCsv } from '../utils/csv';
import { getDhakaIsoDate, toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
import { WhyTooltip } from '../components/WhyTooltip';

interface PeoplePageProps {
  evaluatedPeople: EvaluatedPerson[];
  prices: PriceSettings;
  currency: Currency;
  lang: Language;
  onAddPerson: (person: PersonRecord) => void;
  onUpdatePerson: (person: PersonRecord) => void;
  onDeletePerson: (id: string) => void;
  onImportPeople: (people: PersonRecord[]) => void;
}

type SortKey = 'name' | 'netWealth' | 'status' | 'zakatDue';

const EMPTY_PERSON: Omit<PersonRecord, 'id'> = {
  name: '',
  familySize: 4,
  monthlyIncome: 15000,
  totalAssets: 50000,
  debts: 0,
  dependents: 2,
  isSayyidHashimi: false,
  isMuslim: true,
  isAdultSaneFree: true,
  relationToPayer: 'none',
  asnafCategory: 'fuqara',
  hawlStartDate: '',
  occupation: '',
  area: '',
  notes: '',
};

export const PeoplePage: React.FC<PeoplePageProps> = ({
  evaluatedPeople,
  prices,
  currency,
  lang,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
  onImportPeople,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PersonStatus>('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AsnafCategory | 'none'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PersonRecord, 'id'>>(EMPTY_PERSON);
  const [formError, setFormError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const uniqueAreas = useMemo(() => {
    const set = new Set<string>();
    evaluatedPeople.forEach((ev) => {
      if (ev.person.area.trim()) set.add(ev.person.area.trim());
    });
    return Array.from(set).sort();
  }, [evaluatedPeople]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = evaluatedPeople.filter((ev) => {
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (areaFilter !== 'all' && ev.person.area.trim() !== areaFilter) return false;
      if (categoryFilter !== 'all' && ev.person.asnafCategory !== categoryFilter) return false;
      if (!q) return true;
      return (
        ev.person.name.toLowerCase().includes(q) ||
        ev.person.area.toLowerCase().includes(q) ||
        ev.person.occupation.toLowerCase().includes(q) ||
        ev.person.notes.toLowerCase().includes(q)
      );
    });

    const statusOrder: Record<PersonStatus, number> = {
      must_give: 1,
      eligible_receive: 2,
      neither: 3,
    };

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.person.name.localeCompare(b.person.name);
      else if (sortKey === 'netWealth') cmp = a.netWealth - b.netWealth;
      else if (sortKey === 'status') cmp = statusOrder[a.status] - statusOrder[b.status];
      else if (sortKey === 'zakatDue') cmp = a.zakatDue - b.zakatDue;
      return sortAsc ? cmp : -cmp;
    });
  }, [evaluatedPeople, statusFilter, areaFilter, categoryFilter, search, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / TABLE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * TABLE_PAGE_SIZE;
    return filteredAndSorted.slice(start, start + TABLE_PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, areaFilter, categoryFilter]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'status');
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormError(null);
    setForm({ ...EMPTY_PERSON, hawlStartDate: getDhakaIsoDate() });
    setModalOpen(true);
  };

  const openEditModal = (person: PersonRecord) => {
    setEditingId(person.id);
    setFormError(null);
    const { id: _id, ...rest } = person;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError(lang === 'bn' ? 'অনুগ্রহ করে নাম লিখুন।' : 'Please enter a full name.');
      return;
    }
    if (
      form.monthlyIncome < 0 ||
      form.totalAssets < 0 ||
      form.debts < 0 ||
      form.totalAssets > MAX_MONETARY_INPUT ||
      form.debts > MAX_MONETARY_INPUT
    ) {
      setFormError(
        lang === 'bn'
          ? 'আয়, সম্পদ এবং ঋণের মান ০ থেকে সীমার মধ্যে হতে হবে।'
          : 'Income, assets, and debts must be non-negative and within allowed limits.'
      );
      return;
    }
    setFormError(null);
    if (editingId) {
      onUpdatePerson({ id: editingId, ...form, name: form.name.trim() });
    } else {
      onAddPerson({ id: `p-${Date.now()}`, ...form, name: form.name.trim() });
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const csv = exportPeopleToCsv(evaluatedPeople);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zakat-hishab-people-${getDhakaIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { imported, skipped, error } = importPeopleFromCsv(String(reader.result || ''));
      if (error || imported.length === 0) {
        setImportNotice({
          isError: true,
          text:
            lang === 'bn'
              ? 'CSV আমদানি করা যায়নি। অনুগ্রহ করে "name" কলামসহ সঠিক CSV ফাইল দিন।'
              : 'Could not import CSV. Please provide a valid CSV with a "name" column.',
        });
      } else {
        onImportPeople(imported);
        setImportNotice({
          text:
            lang === 'bn'
              ? `${toBengaliDigits(imported.length)} জন ব্যক্তি CSV থেকে যোগ হয়েছে${
                  skipped > 0 ? ` (${toBengaliDigits(skipped)} সারি বাদ পড়েছে)` : ''
                }।`
              : `Imported ${imported.length} people from CSV${
                  skipped > 0 ? ` (${skipped} invalid rows skipped)` : ''
                }.`,
        });
      }
      setTimeout(() => setImportNotice(null), 4500);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const currencySymbol = CURRENCY_META[currency].symbol;
  const toDisplayNum = (bdt: number) =>
    Number(convertFromBDT(bdt, currency, prices).toFixed(currency === 'BDT' ? 0 : 2));

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">{t(lang, 'peopleTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t(lang, 'peopleSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportCsv}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="glass-pill rounded-xl px-3.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#1f6fb0]" aria-hidden="true" />
            <span>{t(lang, 'importCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={evaluatedPeople.length === 0}
            className="glass-pill rounded-xl px-3.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#b45d1a]" aria-hidden="true" />
            <span>{t(lang, 'exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="rounded-xl bg-[#4A9FE0] hover:bg-sky-600 text-white px-4 min-h-[44px] sm:min-h-[38px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'addPerson')}</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-2.5 text-xs font-medium ${
            importNotice.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          {importNotice.text}
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-card p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t(lang, 'searchPlaceholder')}
            placeholder={t(lang, 'searchPlaceholder')}
            className="w-full rounded-xl border border-slate-200/90 bg-white/85 pl-9 pr-3 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PersonStatus)}
            aria-label={lang === 'bn' ? 'অবস্থা অনুযায়ী ফিল্টার' : 'Filter by status'}
            className="rounded-xl border border-slate-200/90 bg-white/85 px-3 min-h-[44px] sm:min-h-[40px] text-xs font-medium text-slate-700"
          >
            <option value="all">{t(lang, 'allStatuses')}</option>
            <option value="must_give">{t(lang, 'mustGive')}</option>
            <option value="eligible_receive">{t(lang, 'eligibleReceive')}</option>
            <option value="neither">{t(lang, 'neitherStatus')}</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label={lang === 'bn' ? 'এলাকা অনুযায়ী ফিল্টার' : 'Filter by area'}
            className="rounded-xl border border-slate-200/90 bg-white/85 px-3 min-h-[44px] sm:min-h-[40px] text-xs font-medium text-slate-700"
          >
            <option value="all">{t(lang, 'allAreas')}</option>
            {uniqueAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | AsnafCategory | 'none')}
            aria-label={lang === 'bn' ? 'খাত অনুযায়ী ফিল্টার' : 'Filter by Asnaf category'}
            className="rounded-xl border border-slate-200/90 bg-white/85 px-3 min-h-[44px] sm:min-h-[40px] text-xs font-medium text-slate-700"
          >
            <option value="all">{t(lang, 'allCategories')}</option>
            {ASNAF_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {lang === 'bn' ? cat.nameBn : cat.nameEn}
              </option>
            ))}
            <option value="none">
              {lang === 'bn' ? 'প্রযোজ্য নয় (দাতা)' : 'N/A (Payer / None)'}
            </option>
          </select>
        </div>
      </div>

      {/* People Register Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto max-h-[620px] custom-scroll">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead className="sticky top-0 z-10 bg-white/90 backdrop-blur-md">
              <tr className="border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] hover:text-slate-800 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'নাম ও পেশা' : 'Name & Occupation'}</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'এলাকা' : 'Area'}</th>
                <th className="py-3.5 px-3 font-semibold">
                  {lang === 'bn' ? 'পরিবার / নির্ভরশীল' : 'Family / Dep.'}
                </th>
                <th className="py-3.5 px-3 font-semibold">
                  {lang === 'bn' ? 'মাসিক আয়' : 'Monthly Inc.'}
                </th>
                <th className="py-3.5 px-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('netWealth')}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] hover:text-slate-800 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'নিট সম্পদ' : 'Net Wealth'}</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3.5 px-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] hover:text-slate-800 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'অবস্থা (বিধান)' : 'Status & Rule'}</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3.5 px-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('zakatDue')}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] hover:text-slate-800 cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'প্রদেয় যাকাত' : 'Zakat Due'}</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3.5 px-4 text-right font-semibold">
                  {lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 text-xs sm:text-[13px]">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    {lang === 'bn'
                      ? 'কোনো ব্যক্তি পাওয়া যায়নি। নতুন ব্যক্তি যোগ করুন বা ফিল্টার পরিবর্তন করুন।'
                      : 'No people match your filters. Add a person or adjust filters.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((ev) => {
                  const p = ev.person;
                  const asnaf = ASNAF_CATEGORIES.find((c) => c.id === p.asnafCategory);
                  return (
                    <tr key={p.id} className="hover:bg-white/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{p.name}</div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{p.occupation || '—'}</span>
                          {p.isSayyidHashimi && (
                            <span className="rounded-full bg-purple-100 text-purple-800 px-2 py-0.5 text-[10px] font-medium">
                              {lang === 'bn' ? 'সৈয়দ / হাশিমী' : 'Sayyid/Hashimi'}
                            </span>
                          )}
                          {!p.isMuslim && (
                            <span className="rounded-full bg-slate-200 text-slate-700 px-2 py-0.5 text-[10px]">
                              {lang === 'bn' ? 'অমুসলিম' : 'Non-Muslim'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600">{p.area || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">
                        {lang === 'bn'
                          ? `${toBengaliDigits(p.familySize)} জন (${toBengaliDigits(
                              p.dependents
                            )} নির্ভ.)`
                          : `${p.familySize} (${p.dependents} dep.)`}
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">
                        {formatMoney(p.monthlyIncome, currency, prices, lang)}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {formatMoney(ev.netWealth, currency, prices, lang)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {lang === 'bn' ? 'ঋণ: ' : 'Debts: '}
                          {formatMoney(p.debts, currency, prices, lang)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ev.status === 'must_give' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4A9FE0]/15 text-[#1f6fb0] border border-[#4A9FE0]/25 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-[#4A9FE0]" />
                              {t(lang, 'mustGive')}
                            </span>
                          )}
                          {ev.status === 'eligible_receive' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0A060]/20 text-[#b45d1a] border border-[#F0A060]/30 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-[#F0A060]" />
                              {t(lang, 'eligibleReceive')}
                            </span>
                          )}
                          {ev.status === 'neither' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 text-slate-700 border border-slate-300/70 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-slate-500" />
                              {t(lang, 'neitherStatus')}
                            </span>
                          )}
                          <WhyTooltip
                            lang={lang}
                            align="left"
                            text={lang === 'bn' ? ev.whySummaryBn : ev.whySummary}
                          />
                        </div>
                        {asnaf && ev.status === 'eligible_receive' && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            {lang === 'bn' ? asnaf.nameBn : asnaf.nameEn}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-slate-800">
                        {ev.zakatDue > 0 ? formatMoney(ev.zakatDue, currency, prices, lang) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={
                              lang === 'bn' ? `${p.name} সম্পাদনা করুন` : `Edit ${p.name}`
                            }
                            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-sky-50 text-slate-600 hover:text-[#1f6fb0] transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePerson(p.id)}
                            aria-label={
                              lang === 'bn' ? `${p.name} মুছে ফেলুন` : `Delete ${p.name}`
                            }
                            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-rose-50 text-slate-600 hover:text-rose-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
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

        {/* Pagination Bar when > TABLE_PAGE_SIZE rows */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-600 bg-white/40">
            <span>
              {lang === 'bn'
                ? `পৃষ্ঠা ${toBengaliDigits(safePage)} / ${toBengaliDigits(totalPages)} (মোট ${toBengaliDigits(
                    filteredAndSorted.length
                  )})`
                : `Page ${safePage} of ${totalPages} (${filteredAndSorted.length} records)`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label={lang === 'bn' ? 'আগের পৃষ্ঠা' : 'Previous page'}
                className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/80 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label={lang === 'bn' ? 'পরের পৃষ্ঠা' : 'Next page'}
                className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/80 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Person Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="person-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
        >
          <div className="glass-card bg-white/95 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-4">
              <h3 id="person-modal-title" className="text-base sm:text-lg font-bold text-slate-800">
                {editingId
                  ? lang === 'bn'
                    ? 'তথ্য সম্পাদনা'
                    : 'Edit Person'
                  : t(lang, 'addPerson')}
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

            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
                  </span>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'পেশা' : 'Occupation'}
                  </span>
                  <input
                    type="text"
                    value={form.occupation}
                    onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'এলাকা / ঠিকানা' : 'Area / Address'}
                  </span>
                  <input
                    type="text"
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'পরিবারের সদস্য' : 'Family Size'}
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={form.familySize}
                    onChange={(e) =>
                      setForm({ ...form, familySize: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? 'নির্ভরশীল সংখ্যা' : 'Dependents'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.dependents}
                    onChange={(e) =>
                      setForm({ ...form, dependents: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn'
                      ? `মাসিক আয় (${currencySymbol})`
                      : `Monthly Income (${currencySymbol})`}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={toDisplayNum(form.monthlyIncome)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        monthlyIncome: Math.max(
                          0,
                          Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices))
                        ),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn'
                      ? `মোট সম্পদ (${currencySymbol})`
                      : `Total Assets (${currencySymbol})`}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={toDisplayNum(form.totalAssets)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        totalAssets: Math.max(
                          0,
                          Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices))
                        ),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn' ? `ঋণ / দায় (${currencySymbol})` : `Debts (${currencySymbol})`}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={toDisplayNum(form.debts)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        debts: Math.max(
                          0,
                          Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices))
                        ),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn'
                      ? 'হাওল শুরুর তারিখ (সম্পদ বেশি হলে)'
                      : 'Hawl Start Date (if above Nisab)'}
                  </span>
                  <input
                    type="date"
                    value={form.hawlStartDate}
                    onChange={(e) => setForm({ ...form, hawlStartDate: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn'
                      ? 'যাকাত খাত (কুরআন ৯:৬০)'
                      : 'Asnaf Category (Qur’an 9:60)'}
                  </span>
                  <select
                    value={form.asnafCategory}
                    onChange={(e) =>
                      setForm({ ...form, asnafCategory: e.target.value as AsnafCategory | 'none' })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  >
                    <option value="none">
                      {lang === 'bn' ? 'কোনোটি নয় / দাতা' : 'None / Zakat Payer'}
                    </option>
                    {ASNAF_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {lang === 'bn' ? cat.nameBn : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">
                    {lang === 'bn'
                      ? 'দাতার সাথে সম্পর্ক (যদি থাকে)'
                      : 'Relation to Payer (if applicable)'}
                  </span>
                  <select
                    value={form.relationToPayer}
                    onChange={(e) =>
                      setForm({ ...form, relationToPayer: e.target.value as RelationToPayer })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
                  >
                    <option value="none">
                      {lang === 'bn' ? 'নিকটাত্মীয় নয়' : 'Not immediate family'}
                    </option>
                    <option value="parent_grandparent">
                      {lang === 'bn'
                        ? 'পিতামাতা / দাদা-দাদি / নানা-নানি (অযোগ্য)'
                        : 'Parent / Grandparent (Ineligible)'}
                    </option>
                    <option value="child_grandchild">
                      {lang === 'bn'
                        ? 'সন্তান / নাতি-নাতনি (অযোগ্য)'
                        : 'Child / Grandchild (Ineligible)'}
                    </option>
                    <option value="spouse">
                      {lang === 'bn' ? 'স্বামী / স্ত্রী (অযোগ্য)' : 'Spouse (Ineligible)'}
                    </option>
                    <option value="extended_relative">
                      {lang === 'bn'
                        ? 'দূরসম্পর্কের আত্মীয় (ভাই/বোন/চাচা - যোগ্য)'
                        : 'Extended Relative (Sibling/Aunt/Uncle - Eligible)'}
                    </option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isMuslim}
                    onChange={(e) => setForm({ ...form, isMuslim: e.target.checked })}
                    className="accent-[#4A9FE0] w-4 h-4"
                  />
                  <span>{lang === 'bn' ? 'মুসলিম' : 'Muslim'}</span>
                </label>
                <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAdultSaneFree}
                    onChange={(e) => setForm({ ...form, isAdultSaneFree: e.target.checked })}
                    className="accent-[#4A9FE0] w-4 h-4"
                  />
                  <span>{lang === 'bn' ? 'প্রাপ্তবয়স্ক ও সুস্থ' : 'Adult, Sane & Free'}</span>
                </label>
                <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isSayyidHashimi}
                    onChange={(e) => setForm({ ...form, isSayyidHashimi: e.target.checked })}
                    className="accent-purple-600 w-4 h-4"
                  />
                  <span>{lang === 'bn' ? 'সৈয়দ / বনু হাশিম' : 'Sayyid / Banu Hashim'}</span>
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-slate-700">
                  {lang === 'bn' ? 'নোট' : 'Notes'}
                </span>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl px-5 min-h-[44px] bg-[#4A9FE0] hover:bg-sky-600 text-white font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Person'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
