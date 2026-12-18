import { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Globe,
  Settings,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type {
  CalculatorInput,
  Currency,
  DistributionRecord,
  EligibilityRules,
  Language,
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
import { toBengaliDigits } from './utils/hijri';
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
  const [lang, setLang] = useLocalStorage<Language>('zh_lang_v1', 'en');
  const [currency, setCurrency] = useLocalStorage<Currency>('zh_currency_v1', 'BDT');
  const [prices, setPrices] = useLocalStorage<PriceSettings>('zh_prices_v1', DEFAULT_PRICES);
  const [rules, setRules] = useLocalStorage<EligibilityRules>('zh_rules_v1', DEFAULT_RULES);
  const [people, setPeople] = useLocalStorage<PersonRecord[]>('zh_people_v1', SEED_PEOPLE);
  const [distributions, setDistributions] = useLocalStorage<DistributionRecord[]>(
    'zh_distributions_v1',
    SEED_DISTRIBUTIONS
  );
  const [calcInput, setCalcInput] = useLocalStorage<CalculatorInput>(
    'zh_calc_v1',
    DEFAULT_CALCULATOR_INPUT
  );
  const [sampleSeeded, setSampleSeeded] = useLocalStorage<boolean>('zh_sample_seeded_v1', true);

  const [bellOpen, setBellOpen] = useState(false);
  const [footerTopic, setFooterTopic] = useState<FooterTopic>(null);
  const [fetchingPrices, setFetchingPrices] = useState(false);
  const [priceStatusMsg, setPriceStatusMsg] = useState<string | null>(null);

  // Evaluate all registered people against current prices + Madhhab rules
  const evaluatedPeople = useMemo(
    () => people.map((p) => evaluatePersonStatus(p, prices, rules, lang)),
    [people, prices, rules, lang]
  );

  // Hawl notifications for top-right bell
  const notifications = useMemo(
    () =>
      evaluatedPeople.filter(
        (ev) => ev.netWealth >= ev.nisabThreshold && ev.hawl && (ev.hawl.isDueSoon || ev.hawl.isComplete)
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

  return (
    <div className="min-h-screen flex flex-col">
      {/* Main Container */}
      <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8 flex-1 flex flex-col gap-5">
        {/* Top Navigation Bar (mirrors screenshot header) */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          {/* Brand + Nav Tabs */}
          <div className="flex items-center gap-6 sm:gap-10 flex-wrap">
            {/* Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4A9FE0] to-[#3281c2] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" />
                  <path d="M9.5 12.5L11.5 14.5L15 10.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <span className="font-bold text-base sm:text-lg text-slate-800 tracking-tight block leading-none">
                  {t(lang, 'brandName')}
                </span>
                <span className="text-[10px] font-medium text-slate-400 block mt-0.5">
                  {t(lang, 'brandSub')}
                </span>
              </div>
            </button>

            {/* Primary Nav Tabs (Dashboard | Calculator | People | Distribution) */}
            <nav className="flex items-center gap-5 sm:gap-7">
              {navTabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#e5843b] font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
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

          {/* Top Right Controls: Sample Clear, Language Toggle, Currency Dropdown, Settings, Bell */}
          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
            {sampleSeeded && (
              <button
                type="button"
                onClick={handleClearSampleData}
                className="hidden md:inline-flex items-center gap-1.5 glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
                title={t(lang, 'clearSample')}
              >
                <Trash2 className="w-3 h-3" />
                <span>{t(lang, 'clearSample')}</span>
              </button>
            )}

            {/* Bilingual Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="glass-pill rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
              title="Switch Language (English / বাংলা)"
            >
              <Globe className="w-3.5 h-3.5 text-[#4A9FE0]" />
              <span>{lang === 'en' ? 'EN / বাংলা' : 'বাংলা / EN'}</span>
            </button>

            {/* Currency Selector */}
            <div className="relative">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                aria-label="Currency selector"
                className="glass-pill appearance-none rounded-full pl-3.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
                <option value="SAR">SAR (﷼)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`glass-pill rounded-full p-2 transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'text-[#e5843b] ring-2 ring-[#F0A060]/40'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t(lang, 'navSettings')}
              aria-label={t(lang, 'navSettings')}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                className="glass-pill rounded-full p-2 text-slate-600 hover:text-slate-900 relative cursor-pointer"
                aria-label="Hawl notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 glass-card bg-white/95 p-4 z-50 shadow-2xl">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold text-slate-800">
                      {lang === 'bn' ? 'হাওল ও যাকাত নোটিফিকেশন' : 'Hawl & Zakat Alerts'}
                    </span>
                    <span className="text-[11px] font-semibold text-[#4A9FE0]">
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
                            setActiveTab('people');
                          }}
                          className="w-full text-left rounded-xl bg-amber-50/70 hover:bg-amber-100/70 p-2.5 transition-colors flex items-start gap-2 cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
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
        </header>

        {/* Global Nisab & Rates Header Strip Card (matches screenshot Binance Coin bar) */}
        <HeaderStrip
          prices={prices}
          onUpdatePrices={setPrices}
          currency={currency}
          lang={lang}
          onNavigate={setActiveTab}
          onOpenSettings={() => setActiveTab('settings')}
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
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'calculator' && (
            <CalculatorPage
              input={calcInput}
              onChange={setCalcInput}
              prices={prices}
              rules={rules}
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
              onDeletePerson={(id) =>
                setPeople((prev) => prev.filter((item) => item.id !== id))
              }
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
        <footer className="pt-4 border-t border-slate-300/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <span className="font-medium text-slate-600">© 2026 Zakat Hishab</span>
            <span className="text-[11px] text-slate-500 bg-white/50 border border-white/80 rounded-full px-3 py-1">
              {t(lang, 'disclaimer')}
            </span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <button
              type="button"
              onClick={() => setFooterTopic('terms')}
              className="hover:text-slate-800 cursor-pointer"
            >
              {t(lang, 'footerTerms')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('faq')}
              className="hover:text-slate-800 cursor-pointer"
            >
              {t(lang, 'footerFaq')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('docs')}
              className="hover:text-slate-800 cursor-pointer"
            >
              {t(lang, 'footerDocs')}
            </button>
            <button
              type="button"
              onClick={() => setFooterTopic('contact')}
              className="hover:text-slate-800 cursor-pointer"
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
