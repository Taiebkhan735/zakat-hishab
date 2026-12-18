import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
import { ASNAF_CATEGORIES } from '../utils/zakatRules';
import { convertFromBDT, convertToBDT, CURRENCY_META, formatMoney } from '../utils/currency';
import { formatIsoDate, toBengaliDigits } from '../utils/hijri';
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

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PersonRecord, 'id'>>(EMPTY_PERSON);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uniqueAreas = useMemo(() => {
    const set = new Set<string>();
    evaluatedPeople.forEach((ev) => {
      if (ev.person.area.trim()) set.add(ev.person.area.trim());
    });
    return Array.from(set).sort();
  }, [evaluatedPeople]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluatedPeople.filter((ev) => {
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
  }, [evaluatedPeople, statusFilter, areaFilter, categoryFilter, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PERSON, hawlStartDate: formatIsoDate(new Date()) });
    setModalOpen(true);
  };

  const openEditModal = (person: PersonRecord) => {
    setEditingId(person.id);
    const { id: _id, ...rest } = person;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editingId) {
      onUpdatePerson({ id: editingId, ...form });
    } else {
      onAddPerson({ id: `p-${Date.now()}`, ...form });
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'name',
      'familySize',
      'monthlyIncomeBDT',
      'totalAssetsBDT',
      'debtsBDT',
      'dependents',
      'isSayyidHashimi',
      'isMuslim',
      'isAdultSaneFree',
      'relationToPayer',
      'asnafCategory',
      'hawlStartDate',
      'occupation',
      'area',
      'status',
      'zakatDueBDT',
      'notes',
    ];
    const escapeCsv = (val: string | number | boolean) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = evaluatedPeople.map((ev) =>
      [
        ev.person.name,
        ev.person.familySize,
        ev.person.monthlyIncome,
        ev.person.totalAssets,
        ev.person.debts,
        ev.person.dependents,
        ev.person.isSayyidHashimi,
        ev.person.isMuslim,
        ev.person.isAdultSaneFree,
        ev.person.relationToPayer,
        ev.person.asnafCategory,
        ev.person.hawlStartDate,
        ev.person.occupation,
        ev.person.area,
        ev.status,
        Math.round(ev.zakatDue),
        ev.person.notes,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zakat-hishab-people-${formatIsoDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) return;

      const parseLine = (line: string): string[] => {
        const res: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"' && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = !inQuotes;
          } else if (ch === ',' && !inQuotes) {
            res.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        res.push(cur.trim());
        return res;
      };

      const header = parseLine(lines[0]).map((h) => h.toLowerCase());
      const col = (row: string[], name: string, fallback = '') => {
        const idx = header.indexOf(name.toLowerCase());
        return idx >= 0 && row[idx] !== undefined ? row[idx] : fallback;
      };

      const imported: PersonRecord[] = [];
      for (let i = 1; i < lines.length; i++) {
        const row = parseLine(lines[i]);
        const name = col(row, 'name');
        if (!name) continue;
        imported.push({
          id: `p-csv-${Date.now()}-${i}`,
          name,
          familySize: Math.max(1, Number(col(row, 'familysize', '4')) || 4),
          monthlyIncome: Math.max(0, Number(col(row, 'monthlyincomebdt') || col(row, 'monthlyincome', '0')) || 0),
          totalAssets: Math.max(0, Number(col(row, 'totalassetsbdt') || col(row, 'totalassets', '0')) || 0),
          debts: Math.max(0, Number(col(row, 'debtsbdt') || col(row, 'debts', '0')) || 0),
          dependents: Math.max(0, Number(col(row, 'dependents', '0')) || 0),
          isSayyidHashimi: col(row, 'issayyidhashimi', 'false').toLowerCase() === 'true',
          isMuslim: col(row, 'ismuslim', 'true').toLowerCase() !== 'false',
          isAdultSaneFree: col(row, 'isadultsanefree', 'true').toLowerCase() !== 'false',
          relationToPayer: (col(row, 'relationtopayer', 'none') as RelationToPayer) || 'none',
          asnafCategory: (col(row, 'asnafcategory', 'fuqara') as AsnafCategory | 'none') || 'fuqara',
          hawlStartDate: col(row, 'hawlstartdate', ''),
          occupation: col(row, 'occupation', ''),
          area: col(row, 'area', ''),
          notes: col(row, 'notes', ''),
        });
      }

      if (imported.length > 0) {
        onImportPeople(imported);
        setImportNotice(
          lang === 'bn'
            ? `${toBengaliDigits(imported.length)} জন ব্যক্তি CSV থেকে যোগ হয়েছে।`
            : `Imported ${imported.length} people from CSV.`
        );
        setTimeout(() => setImportNotice(null), 4000);
      }
    };
    reader.readAsText(file);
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
            className="glass-pill rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#4A9FE0]" />
            <span>{t(lang, 'importCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="glass-pill rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#F0A060]" />
            <span>{t(lang, 'exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="rounded-xl bg-[#4A9FE0] hover:bg-sky-600 text-white px-4 py-2 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'addPerson')}</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs font-medium text-sky-900">
          {importNotice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-card p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            className="w-full rounded-xl border border-slate-200/80 bg-white/80 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]/40"
          />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PersonStatus)}
            className="rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">{t(lang, 'allStatuses')}</option>
            <option value="must_give">🟦 {t(lang, 'mustGive')}</option>
            <option value="eligible_receive">🟧 {t(lang, 'eligibleReceive')}</option>
            <option value="neither">⬜ {t(lang, 'neitherStatus')}</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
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
            className="rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">{t(lang, 'allCategories')}</option>
            {ASNAF_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {lang === 'bn' ? cat.nameBn : cat.nameEn}
              </option>
            ))}
            <option value="none">{lang === 'bn' ? 'প্রযোজ্য নয় (দাতা)' : 'N/A (Payer / None)'}</option>
          </select>
        </div>
      </div>

      {/* People Register Table (Horizontally scrollable on mobile) */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] uppercase tracking-wider text-slate-400 bg-white/40">
                <th className="py-3.5 px-4 font-semibold">{lang === 'bn' ? 'নাম ও পেশা' : 'Name & Occupation'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'এলাকা' : 'Area'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'পরিবার / নির্ভরশীল' : 'Family / Dep.'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'মাসিক আয়' : 'Monthly Inc.'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'নিট সম্পদ' : 'Net Wealth'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'অবস্থা (Status)' : 'Status & Rule'}</th>
                <th className="py-3.5 px-3 font-semibold">{lang === 'bn' ? 'প্রদেয় যাকাত' : 'Zakat Due'}</th>
                <th className="py-3.5 px-4 text-right font-semibold">{lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 text-xs sm:text-[13px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    {lang === 'bn'
                      ? 'কোনো ব্যক্তি পাওয়া যায়নি। নতুন ব্যক্তি যোগ করুন বা ফিল্টার পরিবর্তন করুন।'
                      : 'No people match your filters. Add a person or adjust filters.'}
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => {
                  const p = ev.person;
                  const asnaf = ASNAF_CATEGORIES.find((c) => c.id === p.asnafCategory);
                  return (
                    <tr key={p.id} className="hover:bg-white/45 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{p.name}</div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{p.occupation || '—'}</span>
                          {p.isSayyidHashimi && (
                            <span className="rounded-full bg-purple-100 text-purple-700 px-1.5 py-0.2 text-[10px] font-medium">
                              Sayyid/Hashimi
                            </span>
                          )}
                          {!p.isMuslim && (
                            <span className="rounded-full bg-slate-100 text-slate-600 px-1.5 py-0.2 text-[10px]">
                              Non-Muslim
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600">{p.area || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">
                        {lang === 'bn'
                          ? `${toBengaliDigits(p.familySize)} জন (${toBengaliDigits(p.dependents)} নির্ভ.)`
                          : `${p.familySize} (${p.dependents} dep.)`}
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">
                        {formatMoney(p.monthlyIncome, currency, prices, lang)}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {formatMoney(ev.netWealth, currency, prices, lang)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {lang === 'bn' ? 'ঋণ: ' : 'Debts: '}
                          {formatMoney(p.debts, currency, prices, lang)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ev.status === 'must_give' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#4A9FE0]/15 text-[#2276b8] border border-[#4A9FE0]/25 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-[#4A9FE0]" />
                              {t(lang, 'mustGive')}
                            </span>
                          )}
                          {ev.status === 'eligible_receive' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A060]/18 text-[#c26a22] border border-[#F0A060]/30 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-[#F0A060]" />
                              {t(lang, 'eligibleReceive')}
                            </span>
                          )}
                          {ev.status === 'neither' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 text-slate-600 border border-slate-300/60 px-2.5 py-0.5 text-[11px] font-semibold">
                              <span className="w-2 h-2 rounded-sm bg-slate-400" />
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
                            className="p-1.5 rounded-lg hover:bg-sky-50 text-slate-500 hover:text-[#4A9FE0] transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePerson(p.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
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
      </div>

      {/* Add / Edit Person Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4">
          <div className="glass-card bg-white/95 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-slate-800">
                {editingId
                  ? lang === 'bn'
                    ? 'তথ্য সম্পাদনা'
                    : 'Edit Person'
                  : t(lang, 'addPerson')}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}</span>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'পেশা' : 'Occupation'}</span>
                  <input
                    type="text"
                    value={form.occupation}
                    onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'এলাকা / ঠিকানা' : 'Area / Address'}</span>
                  <input
                    type="text"
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'পরিবারের সদস্য' : 'Family Size'}</span>
                  <input
                    type="number"
                    min="1"
                    value={form.familySize}
                    onChange={(e) => setForm({ ...form, familySize: Math.max(1, Number(e.target.value) || 1) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">{lang === 'bn' ? 'নির্ভরশীল সংখ্যা' : 'Dependents'}</span>
                  <input
                    type="number"
                    min="0"
                    value={form.dependents}
                    onChange={(e) => setForm({ ...form, dependents: Math.max(0, Number(e.target.value) || 0) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? `মাসিক আয় (${currencySymbol})` : `Monthly Income (${currencySymbol})`}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={toDisplayNum(form.monthlyIncome)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        monthlyIncome: Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices)),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? `মোট সম্পদ (${currencySymbol})` : `Total Assets (${currencySymbol})`}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={toDisplayNum(form.totalAssets)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        totalAssets: Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices)),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">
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
                        debts: Math.round(convertToBDT(Number(e.target.value) || 0, currency, prices)),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? 'হাওল শুরুর তারিখ (সম্পদ বেশি হলে)' : 'Hawl Start Date (if above Nisab)'}
                  </span>
                  <input
                    type="date"
                    value={form.hawlStartDate}
                    onChange={(e) => setForm({ ...form, hawlStartDate: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? 'যাকাত খাত (কুরআন ৯:৬০)' : 'Asnaf Category (Qur’an 9:60)'}
                  </span>
                  <select
                    value={form.asnafCategory}
                    onChange={(e) =>
                      setForm({ ...form, asnafCategory: e.target.value as AsnafCategory | 'none' })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="none">{lang === 'bn' ? 'কোনোটি নয় / দাতা' : 'None / Zakat Payer'}</option>
                    {ASNAF_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {lang === 'bn' ? cat.nameBn : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-600">
                    {lang === 'bn' ? 'দাতার সাথে সম্পর্ক (যদি থাকে)' : 'Relation to Payer (if applicable)'}
                  </span>
                  <select
                    value={form.relationToPayer}
                    onChange={(e) =>
                      setForm({ ...form, relationToPayer: e.target.value as RelationToPayer })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="none">{lang === 'bn' ? 'নিকটাত্মীয় নয়' : 'Not immediate family'}</option>
                    <option value="parent_grandparent">
                      {lang === 'bn' ? 'পিতামাতা / দাদা-দাদি / নানা-নানি (অযোগ্য)' : 'Parent / Grandparent (Ineligible)'}
                    </option>
                    <option value="child_grandchild">
                      {lang === 'bn' ? 'সন্তান / নাতি-নাতনি (অযোগ্য)' : 'Child / Grandchild (Ineligible)'}
                    </option>
                    <option value="spouse">{lang === 'bn' ? 'স্বামী / স্ত্রী (অযোগ্য)' : 'Spouse (Ineligible)'}</option>
                    <option value="extended_relative">
                      {lang === 'bn' ? 'দূরসম্পর্কের আত্মীয় (ভাই/বোন/চাচা - যোগ্য)' : 'Extended Relative (Sibling/Aunt/Uncle - Eligible)'}
                    </option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isMuslim}
                    onChange={(e) => setForm({ ...form, isMuslim: e.target.checked })}
                    className="accent-[#4A9FE0]"
                  />
                  <span>{lang === 'bn' ? 'মুসলিম' : 'Muslim'}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAdultSaneFree}
                    onChange={(e) => setForm({ ...form, isAdultSaneFree: e.target.checked })}
                    className="accent-[#4A9FE0]"
                  />
                  <span>{lang === 'bn' ? 'প্রাপ্তবয়স্ক ও সুস্থ' : 'Adult, Sane & Free'}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isSayyidHashimi}
                    onChange={(e) => setForm({ ...form, isSayyidHashimi: e.target.checked })}
                    className="accent-purple-600"
                  />
                  <span>{lang === 'bn' ? 'সৈয়দ / বনু হাশিম' : 'Sayyid / Banu Hashim'}</span>
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-slate-600">{lang === 'bn' ? 'নোট' : 'Notes'}</span>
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
                  className="rounded-xl px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl px-5 py-2 bg-[#4A9FE0] hover:bg-sky-600 text-white font-semibold cursor-pointer"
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
