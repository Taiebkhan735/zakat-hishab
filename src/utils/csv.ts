import type {
  AsnafCategory,
  EvaluatedPerson,
  PersonRecord,
  RelationToPayer,
} from '../types/zakat';
import { ASNAF_CATEGORIES } from '../constants/zakat';

const VALID_ASNAF = new Set<string>(ASNAF_CATEGORIES.map((c) => c.id));
const VALID_RELATIONS = new Set<string>([
  'none',
  'parent_grandparent',
  'child_grandchild',
  'spouse',
  'extended_relative',
]);

function escapeCsvCell(val: string | number | boolean): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a UTF-8 with BOM CSV string so Bangla Unicode characters open cleanly in Excel & Sheets.
 */
export function exportPeopleToCsv(evaluatedPeople: EvaluatedPerson[]): string {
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
      .map(escapeCsvCell)
      .join(',')
  );

  // Prepend UTF-8 BOM (\uFEFF) for Bangla text compatibility
  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

/**
 * RFC-4180 aware CSV parser supporting UTF-8 BOM, quoted commas, escaped quotes, and multiline fields.
 */
export function parseCsvRecords(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.length > 0));
}

export function importPeopleFromCsv(rawText: string): {
  imported: PersonRecord[];
  skipped: number;
  error?: string;
} {
  const rows = parseCsvRecords(rawText);
  if (rows.length < 2) {
    return { imported: [], skipped: 0, error: 'empty_csv' };
  }

  const header = rows[0].map((h) => h.toLowerCase());
  const col = (row: string[], name: string, fallback = '') => {
    const idx = header.indexOf(name.toLowerCase());
    return idx >= 0 && row[idx] !== undefined ? row[idx] : fallback;
  };

  if (!header.includes('name')) {
    return { imported: [], skipped: rows.length - 1, error: 'missing_name_header' };
  }

  const imported: PersonRecord[] = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = col(r, 'name');
    if (!name) {
      skipped++;
      continue;
    }

    const rawAsnaf = col(r, 'asnafcategory', 'fuqara');
    const asnafCategory: AsnafCategory | 'none' =
      rawAsnaf === 'none' || VALID_ASNAF.has(rawAsnaf) ? (rawAsnaf as AsnafCategory | 'none') : 'fuqara';

    const rawRel = col(r, 'relationtopayer', 'none');
    const relationToPayer: RelationToPayer = VALID_RELATIONS.has(rawRel)
      ? (rawRel as RelationToPayer)
      : 'none';

    const safeNonNeg = (val: string) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };

    imported.push({
      id: `p-csv-${Date.now()}-${i}`,
      name,
      familySize: Math.max(1, Math.round(safeNonNeg(col(r, 'familysize', '4')) || 4)),
      monthlyIncome: safeNonNeg(col(r, 'monthlyincomebdt') || col(r, 'monthlyincome', '0')),
      totalAssets: safeNonNeg(col(r, 'totalassetsbdt') || col(r, 'totalassets', '0')),
      debts: safeNonNeg(col(r, 'debtsbdt') || col(r, 'debts', '0')),
      dependents: Math.round(safeNonNeg(col(r, 'dependents', '0'))),
      isSayyidHashimi: col(r, 'issayyidhashimi', 'false').toLowerCase() === 'true',
      isMuslim: col(r, 'ismuslim', 'true').toLowerCase() !== 'false',
      isAdultSaneFree: col(r, 'isadultsanefree', 'true').toLowerCase() !== 'false',
      relationToPayer,
      asnafCategory,
      hawlStartDate: col(r, 'hawlstartdate', ''),
      occupation: col(r, 'occupation', ''),
      area: col(r, 'area', ''),
      notes: col(r, 'notes', ''),
    });
  }

  return { imported, skipped };
}
