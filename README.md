# Zakat Hishab (যাকাত হিসাব)

A responsive, single-page Zakat calculation, eligibility evaluation, and distribution management dashboard built with **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

## Features

- **Dashboard**: Frosted-glass overview featuring live Nisab & metal rates, Hijri date (`islamic-umalqura`), Zakat Payers & Receivers circular ring summaries, top 3 asset types & recipient categories, smooth Month/Year collection & distribution area charts, and Hawl completion alerts.
- **Zakat Hishab Calculator**: Step-by-step asset & liability form (cash, bank, gold with karat purity, silver, business goods, receivables, investments, debts/bills/loans), Nisab standard switcher (Silver 612.36g default in Bangladesh / Gold 87.48g), Hijri Hawl tracker, "Why?" rule tooltips on every line, PDF export (`jsPDF`), and one-click save to the People register. Includes an optional preview module for agricultural Ushr (10% / 5%) and livestock rules.
- **People Register**: Full CRUD for individuals/households with CSV import/export, search, and filters by status, area, and Qur'anic category. Automatically evaluates each person as **Must give zakat**, **Eligible to receive**, or **Neither** with transparent rule tooltips.
- **Distribution Ledger**: Prioritized eligible recipient list (need level & priority score), 8 Qur'an 9:60 Asnaf category breakdown (pending vs. distributed), payment recording, and per-recipient disbursement history.
- **Configurable Fiqh Rules (Settings)**: Madhhab selector (Hanafi default, Shafi'i, Maliki, Hanbali), toggles for Madhhab-dependent rules (Banu Hashim/Sayyid, non-Muslim recipients), consensus rules (immediate family exclusion, Hawl requirement), editable metal/FX rates, optional `metals.dev` API key for live spot prices, and one-click clear/restore sample data.
- **Bilingual & Multi-Currency**: Instant toggle between **English / বাংলা** and **BDT (৳) / USD ($) / SAR (﷼)**, persisted in `localStorage`.

## Running Locally

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
npm run preview
```

> **Disclaimer:** This tool is an aid for calculation. Consult a qualified scholar for your specific situation.
