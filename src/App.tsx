import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Globe,
  Menu,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { CURRENCY_META } from './constants/zakat';
import type {
  CalculatorInput,
  Currency,
  DistributionRecord,
  EligibilityRules,
  Language,
  NisabStandard,
  PersonRecord,
  PriceSettings,
  TabKey,
} from './types/zakat';
import {
  DEFAULT_CALCULATOR_INPUT,
  DEFAULT_PRICES,
  DEFAULT_RULES,
  SEED_DISTRIBUTIONS,
  SEED_PEOPLE,
} from './data/seedData';
import { useLocalStorage } from './hooks/useLocalStorage';
import { evaluatePersonStatus } from './utils/zakatRules';
import { getDhakaTodayNoon, toBengaliDigits } from './utils/hijri';
import {
  sanitizeCalculatorInput,
  sanitizeCurrency,
  sanitizeDistributions,
  sanitizeLanguage,
  sanitizePeople,
  sanitizePrices,
  sanitizeRules,
} from './utils/sanitizers';
import { t } from './i18n/translations';
import { HeaderStrip } from './components/HeaderStrip';
import { FooterModal, type FooterTopic } from './components/FooterModal';
import { DashboardPage } from './pages/DashboardPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { PeoplePage } from './pages/PeoplePage';
import { DistributionPage } from './pages/DistributionPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [lang, setLang] = useLocalStorage<Language>('zh_lang_v1', 'en', sanitizeLanguage);
  const [currency, setCurrency] = useLocalStorage<Currency>(
    'zh_currency_v1',
    'BDT',
    sanitizeCurrency
  );
  const [prices, setPrices] = useLocalStorage<PriceSettings>(
    'zh_prices_v1',
    DEFAULT_PRICES,
    sanitizePrices
  );
  const [rules, setRules] = useLocalStorage<EligibilityRules>(
    'zh_rules_v1',
    DEFAULT_RULES,
    sanitizeRules
  );
  const [people, setPeople] = useLocalStorage<PersonRecord[]>(
    'zh_people_v1',
    SEED_PEOPLE,
    sanitizePeople
  );
  const [distributions, setDistributions] = useLocalStorage<DistributionRecord[]>(
    'zh_distributions_v1',
    SEED_DISTRIBUTIONS,
    sanitizeDistributions
  );
  const [calcInput, setCalcInput] = useLocalStorage<CalculatorInput>(
    'zh_calc_v1',
    DEFAULT_CALCULATOR_INPUT,
    sanitizeCalculatorInput
  );
  const [sampleSeeded, setSampleSeeded] = useLocalStorage<boolean>('zh_sample_seeded_v1', true);

  const [bellOpen, setBellOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [footerTopic, setFooterTopic] = useState<FooterTopic>(null);
  const [fetchingPrices, setFetchingPrices] = useState(false);
  const [priceStatusMsg, setPriceStatusMsg] = useState<string | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const currencyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!bellOpen && !currencyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBellOpen(false);
        setCurrencyOpen(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
      if (currencyRef.current && !currencyRef.current.contains(e.target as Node)) {
        setCurrencyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, [bellOpen, currencyOpen]);

  const evaluatedPeople = useMemo(() => {
    const today = getDhakaTodayNoon();
    return people.map((p) => evaluatePersonStatus(p, prices, rules, lang, today));
  }, [people, prices, rules, lang]);

  const notifications = useMemo(
    () =>
      evaluatedPeople.filter(
        (ev) =>
          ev.netWealth >= ev.nisabThreshold &&
          ev.hawl &&
          (ev.hawl.isDueSoon || ev.hawl.isComplete)
      ),
    [evaluatedPeople]
  );

  const handleClearSampleData = () => {
    setPeople([]);
    setDistributions([]);
    setSampleSeeded(false);
  };

  const handleRestoreSampleData = () => {
    setPeople(SEED_PEOPLE);
    setDistributions(SEED_DISTRIBUTIONS);
    setSampleSeeded(true);
  };

  const handleChangeNisabStandard = (standard: NisabStandard) => {
    setRules((prev) => ({ ...prev, nisabStandard: standard }));
    setCalcInput((prev) => ({ ...prev, nisabStandard: standard }));
  };

  const handleDeletePerson = (personId: string) => {
    setPeople((prev) => prev.filter((item) => item.id !== personId));
    // Cascade-remove linked distributions so totalDistributed + totalPending === totalCollected remains invariant
    setDistributions((prev) =>
      prev.filter((d) => d.payerId !== personId && d.recipientId !== personId)
    );
  };

  const handleFetchLivePrices = async () => {
    if (!prices.metalsApiKey) return;
    setFetchingPrices(true);
    setPriceStatusMsg(null);
    try {
      const res = await fetch(
        `https://api.metals.dev/v1/latest?api_key=${encodeURIComponent(
          prices.metalsApiKey
        )}&currency=USD&unit=g`
      );
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      const goldUsdPerG = data?.metals?.gold;
      const silverUsdPerG = data?.metals?.silver;
      if (typeof goldUsdPerG === 'number' && typeof silverUsdPerG === 'number') {
        setPrices((prev) => ({
          ...prev,
          goldPricePerGramBDT: Math.round(goldUsdPerG * prev.usdToBdt),
          silverPricePerGramBDT: Math.round(silverUsdPerG * prev.usdToBdt),
          lastUpdated: new Date().toISOString(),
        }));
        setPriceStatusMsg(lang === 'bn' ? 'লাইভ দর আপডেট হয়েছে' : 'Live rates updated');
      } else {
        throw new Error('Unexpected payload');
      }
    } catch {
      setPriceStatusMsg(
        lang === 'bn'
          ? 'লাইভ দর আনা যায়নি — কী যাচাই করুন বা ম্যানুয়ালি লিখুন'
          : 'Could not fetch live rates — verify API key or enter manually'
      );
    } finally {
      setFetchingPrices(false);
      setTimeout(() => setPriceStatusMsg(null), 4000);
    }
  };

  const navTabs: { key: TabKey; label: string }[] = [
    { key: 'dashboard', label: t(lang, 'navDashboard') },
    { key: 'calculator', label: t(lang, 'navCalculator') },
    { key: 'people', label: t(lang, 'navPeople') },
    { key: 'distribution', label: t(lang, 'navDistribution') },
  ];

  const selectTab = (tab: TabKey) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8 flex-1 flex flex-col gap-5">
        {/* Top Navigation Bar */}
        <header className="relative flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Desktop Tabs */}
          <div className="flex items-center gap-4 md:gap-9">
            {/* Mobile Hamburger Button (<768px) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Toggle navigation menu'}
              className="md:hidden glass-pill rounded-xl min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-700 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            {/* Logo */}
            <button
              type="button"
              onClick={() => selectTab('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer group min-h-[44px]"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4A9FE0] to-[#3281c2] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" />
                  <path d="M9.5 12.5L11.5 14.5L15 10.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <span className="font-bold text-base sm:text-lg text-slate-800 tracking-tight block leading-none">
                  {t(lang, 'brandName')}
                </span>
                <span className="text-[10px] font-medium text-slate-500 block mt-0.5">
                  {t(lang, 'brandSub')}
                </span>
              </div>
            </button>

            {/* Desktop Nav Tabs (>= 768px) */}
            <nav className="hidden md:flex items-center gap-6 lg:gap-7" aria-label="Main navigation">
              {navTabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => selectTab(tab.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-2 min-h-[40px] text-sm font-medium transition-colors cursor-pointer ${
                      isActive ? 'text-[#c96218] font-semibold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <span className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-full bg-[#e5843b]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Top Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
            {sampleSeeded && (
              <button
                type="button"
                onClick={handleClearSampleData}
                className="hidden lg:inline-flex items-center gap-1.5 glass-pill rounded-full px-3 min-h-[36px] text-[11px] font-medium text-slate-600 hover:text-rose-700 transition-colors cursor-pointer"
                title={t(lang, 'clearSample')}
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>{t(lang, 'clearSample')}</span>
              </button>
            )}

            {/* Bilingual Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="glass-pill rounded-full px-3 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
              aria-label={
                lang === 'en' ? 'Switch language to Bangla' : 'ভাষা ইংরেজিতে পরিবর্তন করুন'
              }
            >
              <Globe className="w-3.5 h-3.5 text-[#1f6fb0]" aria-hidden="true" />
              <span>{lang === 'en' ? 'EN / বাংলা' : 'বাংলা / EN'}</span>
            </button>

            {/* Currency Selector (single clean custom chevron, centered text, >=44px mobile tap target) */}
            <div className="relative" ref={currencyRef}>
              <button
                type="button"
                onClick={() => setCurrencyOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={currencyOpen}
                aria-label={lang === 'bn' ? 'মুদ্রা নির্বাচন' : 'Currency selector'}
                className="glass-pill rounded-full px-3.5 min-w-[44px] min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {lang === 'bn' ? CURRENCY_META[currency].labelBn : CURRENCY_META[currency].labelEn}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                    currencyOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {currencyOpen && (
                <ul
                  role="listbox"
                  aria-label={lang === 'bn' ? 'মুদ্রার তালিকা' : 'Available currencies'}
                  className="absolute right-0 mt-1.5 w-36 glass-card bg-white/95 p-1.5 z-50 shadow-xl"
                >
                  {(Object.keys(CURRENCY_META) as Currency[]).map((code) => {
                    const selected = currency === code;
                    return (
                      <li key={code} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onClick={() => {
                            setCurrency(code);
                            setCurrencyOpen(false);
                          }}
                          className={`w-full text-left px-3 min-h-[44px] sm:min-h-[34px] rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                            selected
                              ? 'bg-sky-50 text-[#1f6fb0]'
                              : 'text-slate-700 hover:bg-slate-100/80'
                          }`}
                        >
                          <span>
                            {lang === 'bn' ? CURRENCY_META[code].labelBn : CURRENCY_META[code].labelEn}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => selectTab('settings')}
              className={`glass-pill rounded-full min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'text-[#c96218] ring-2 ring-[#F0A060]/45'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t(lang, 'navSettings')}
              aria-label={t(lang, 'navSettings')}
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Notification Bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-expanded={bellOpen}
                aria-label={lang === 'bn' ? 'হাওল নোটিফিকেশন' : 'Hawl notifications'}
                className="glass-pill rounded-full min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 relative cursor-pointer"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {notifications.length > 0 && (
                  <span className="absolute top-2 right-2 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 glass-card bg-white/95 p-4 z-50 shadow-2xl">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold text-slate-800">
                      {lang === 'bn' ? 'হাওল ও যাকাত নোটিফিকেশন' : 'Hawl & Zakat Alerts'}
                    </span>
                    <span className="text-[11px] font-semibold text-[#1f6fb0]">
                      {lang === 'bn'
                        ? toBengaliDigits(notifications.length)
                        : notifications.length}
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      {lang === 'bn'
                        ? 'এই মুহূর্তে কোনো আসন্ন হাওল সতর্কবার্তা নেই।'
                        : 'No urgent Hawl alerts right now.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scroll">
                      {notifications.map((ev) => (
                        <button
                          key={ev.person.id}
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            selectTab('people');
                          }}
                          className="w-full text-left rounded-xl bg-amber-50/75 hover:bg-amber-100/75 p-2.5 min-h-[44px] transition-colors flex items-start gap-2 cursor-pointer"
                        >
                          <AlertTriangle
                            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="text-xs">
                            <p className="font-semibold text-slate-800">{ev.person.name}</p>
                            <p className="text-[11px] text-slate-600">
                              {ev.hawl?.isComplete
                                ? lang === 'bn'
                                  ? '১ চান্দ্র বছর পূর্ণ হয়েছে — যাকাত আদায়যোগ্য'
                                  : 'Hawl complete — Zakat is due'
                                : lang === 'bn'
                                ? `${toBengaliDigits(ev.hawl?.daysRemaining ?? 0)} দিন পর হাওল পূর্ণ হবে`
                                : `Hawl completes in ${ev.hawl?.daysRemaining ?? 0} days`}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Collapsible Navigation Menu (<768px) */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile navigation"
              className="md:hidden w-full glass-card bg-white/95 p-3 mt-1 flex flex-col gap-1"
            >
              {navTabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => selectTab(tab.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full text-left px-4 min-h-[44px] rounded-xl text-sm font-medium flex items-center justify-between cursor-pointer ${
                      isActive
                        ? 'bg-orange-50 text-[#c96218] font-semibold border-l-4 border-[#e5843b]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
              {sampleSeeded && (
                <button
                  type="button"
                  onClick={() => {
                    handleClearSampleData();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-4 min-h-[44px] rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer mt-1 border-t border-slate-200/60 pt-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(lang, 'clearSample')}</span>
                </button>
              )}
            </nav>
          )}
        </header>

        {/* Global Nisab & Rates Header Strip Card */}
        <HeaderStrip
          prices={prices}
          onUpdatePrices={setPrices}
          currency={currency}
          lang={lang}
          onNavigate={selectTab}
          onFetchLivePrices={handleFetchLivePrices}
          fetchingPrices={fetchingPrices}
          priceStatusMsg={priceStatusMsg}
        />

        {/* Active Page Content */}
        <main className="flex-1">
          {activeTab === 'dashboard' && (
            <DashboardPage
              evaluatedPeople={evaluatedPeople}
              distributions={distributions}
              prices={prices}
              rules={rules}
              currency={currency}
              lang={lang}
              onNavigate={selectTab}
            />
          )}

          {activeTab === 'calculator' && (
            <CalculatorPage
              input={calcInput}
              onChange={setCalcInput}
              prices={prices}
              rules={rules}
              onChangeNisabStandard={handleChangeNisabStandard}
              currency={currency}
              lang={lang}
              onSaveToPeople={(person) => {
                setPeople((prev) => [person, ...prev]);
              }}
            />
          )}

          {activeTab === 'people' && (
            <PeoplePage
              evaluatedPeople={evaluatedPeople}
              prices={prices}
              currency={currency}
              lang={lang}
              onAddPerson={(p) => setPeople((prev) => [p, ...prev])}
              onUpdatePerson={(p) =>
                setPeople((prev) => prev.map((item) => (item.id === p.id ? p : item)))
              }
              onDeletePerson={handleDeletePerson}
              onImportPeople={(imported) => setPeople((prev) => [...imported, ...prev])}
            />
          )}

          {activeTab === 'distribution' && (
            <DistributionPage
              evaluatedPeople={evaluatedPeople}
              distributions={distributions}
              prices={prices}
              currency={currency}
              lang={lang}
              onAddDistribution={(rec) => setDistributions((prev) => [rec, ...prev])}
              onDeleteDistribution={(id) =>
                setDistributions((prev) => prev.filter((d) => d.id !== id))
              }
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              rules={rules}
              onUpdateRules={setRules}
              prices={prices}
              onUpdatePrices={setPrices}
              currency={currency}
              lang={lang}
              hasSampleData={sampleSeeded || people.length > 0 || distributions.length > 0}
              onClearSampleData={handleClearSampleData}
              onRestoreSampleData={handleRestoreSampleData}
              onFetchLivePrices={handleFetchLivePrices}
              fetchingPrices={fetchingPrices}
              priceStatusMsg={priceStatusMsg}
            />
          )}
        </main>

        {/* Footer + Visible Scholar Disclaimer */}
        <footer className="pt-4 border-t border-slate-300/45 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <span className="font-medium text-slate-700">{t(lang, 'copyright')}</span>
            <span className="text-[11px] text-slate-600 bg-white/60 border border-white/85 rounded-full px-3 py-1">
              {t(lang, 'disclaimer')}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 font-medium">
            <button
              type="button"
              onClick={() => setFooterTopic('terms')}
              className="hover:text-slate-900 min-w-[44px] min-h-[44px] sm:min-h-[28px] px-2 inline-flex items-center justify-center cursor-pointer"
            >
              {t(lang, 'footerTerms')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('faq')}
              className="hover:text-slate-900 min-w-[44px] min-h-[44px] sm:min-h-[28px] px-2 inline-flex items-center justify-center cursor-pointer"
            >
              {t(lang, 'footerFaq')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('docs')}
              className="hover:text-slate-900 min-w-[44px] min-h-[44px] sm:min-h-[28px] px-2 inline-flex items-center justify-center cursor-pointer"
            >
              {t(lang, 'footerDocs')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('contact')}
              className="hover:text-slate-900 min-w-[44px] min-h-[44px] sm:min-h-[28px] px-2 inline-flex items-center justify-center cursor-pointer"
            >
              {t(lang, 'footerContact')}
            </button>
          </div>
        </footer>
      </div>

      <FooterModal topic={footerTopic} onClose={() => setFooterTopic(null)} lang={lang} />
    </div>
  );
}

export default App;
