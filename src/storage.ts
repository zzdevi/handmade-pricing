import { ETSY_DEFAULT_FEES } from './config';
import { isLocale } from './languages';
import { calculatePricing, parseNumber, roundMoney } from './pricing';
import { makeId } from './sample';
import type { AppState, CurrencyCode, FeeSettings, MaterialItem, OffsiteAdsMode, ProductItem } from './types';

export const STORAGE_KEY = 'handmade-pricing-calculator-v1';

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'RUB', 'VND'];
const VALID_ADS: OffsiteAdsMode[] = ['off', '15', '12'];

export function serializeState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseStateJson(raw: string): AppState {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON file.');
  }
  if (!isAppState(data)) {
    throw new Error('This file is not a valid Handmade Pricing Calculator backup.');
  }
  const activeExists = data.products.some((p) => p.id === data.activeProductId);
  return {
    ...data,
    activeProductId: activeExists ? data.activeProductId : data.products[0].id,
  };
}

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseStateJson(raw) : null;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, serializeState(state));
}

export function exportProductsCsv(products: ProductItem[]): string {
  const header = [
    'name',
    'notes',
    'materials_cost',
    'labor_minutes',
    'hourly_rate',
    'overhead',
    'packaging',
    'shipping_cost',
    'shipping_charged',
    'wholesale_multiplier',
    'target_margin_pct',
    'marketplace',
    'listing_fee',
    'transaction_pct',
    'payment_pct',
    'payment_fixed',
    'offsite_ads',
    'total_cost',
    'wholesale_price',
    'retail_price',
    'target_margin_price',
    'break_even_price',
    'retail_net_profit',
  ].join(',');

  const lines = products.map((product) => {
    const summary = calculatePricing(product);
    return [
      product.name,
      product.notes,
      roundMoney(summary.materialsCost, 2),
      product.laborMinutes,
      product.hourlyRate,
      product.overhead,
      product.packaging,
      product.shippingCost,
      product.shippingCharged,
      product.wholesaleMultiplier,
      product.targetMarginPct,
      product.marketplace,
      product.fees.listingFee,
      product.fees.transactionPct,
      product.fees.paymentPct,
      product.fees.paymentFixed,
      product.fees.offsiteAdsMode,
      roundMoney(summary.totalCost, 2),
      roundMoney(summary.wholesalePrice, 2),
      roundMoney(summary.retailPrice, 2),
      summary.targetMarginPrice !== null ? roundMoney(summary.targetMarginPrice, 2) : '',
      summary.breakEvenPrice !== null ? roundMoney(summary.breakEvenPrice, 2) : '',
      roundMoney(summary.atRetail.netProfit, 2),
    ]
      .map((cell) => csvEscape(String(cell)))
      .join(',');
  });

  return [header, ...lines].join('\n');
}

export function importProductsCsv(raw: string, materialName = 'Materials'): ProductItem[] {
  const cleaned = raw.replace(/^\ufeff/, '').trim();
  if (!cleaned) return [];
  const delimiter = detectDelimiter(cleaned);
  const rows = parseCsvRows(cleaned, delimiter).filter((row) => row.some((c) => c.trim().length > 0));
  if (rows.length < 2) return [];

  const header = rows[0].map((c) => c.trim().toLowerCase());
  const idx = (key: string) => header.indexOf(key);
  const nameCol = idx('name');
  if (nameCol === -1) {
    throw new Error('CSV must include a "name" column.');
  }

  const get = (row: string[], key: string) => {
    const i = idx(key);
    return i >= 0 ? (row[i] ?? '').trim() : '';
  };

  const imported: ProductItem[] = [];
  for (const row of rows.slice(1)) {
    const name = (row[nameCol] ?? '').trim();
    if (!name) continue;
    const matCost = parseNumber(get(row, 'materials_cost'));
    const marketRaw = get(row, 'marketplace').toLowerCase();
    const marketplace = marketRaw === 'custom' ? 'custom' : 'etsy';
    const adsRaw = get(row, 'offsite_ads');
    const offsiteAdsMode: OffsiteAdsMode = VALID_ADS.includes(adsRaw as OffsiteAdsMode)
      ? (adsRaw as OffsiteAdsMode)
      : 'off';

    const hasFeeCols = idx('listing_fee') >= 0 || idx('transaction_pct') >= 0;
    const fees: FeeSettings = hasFeeCols
      ? {
          listingFee: parseNumber(get(row, 'listing_fee')),
          transactionPct: parseNumber(get(row, 'transaction_pct'), 100),
          paymentPct: parseNumber(get(row, 'payment_pct'), 100),
          paymentFixed: parseNumber(get(row, 'payment_fixed')),
          offsiteAdsMode,
        }
      : { ...ETSY_DEFAULT_FEES };

    imported.push({
      id: makeId('prod'),
      name,
      notes: get(row, 'notes'),
      materials: [
        {
          id: makeId('mat'),
          name: materialName,
          packPrice: matCost,
          packQty: 1,
          qtyUsed: 1,
        },
      ],
      laborMinutes: parseNumber(get(row, 'labor_minutes')),
      hourlyRate: parseNumber(get(row, 'hourly_rate')),
      overhead: parseNumber(get(row, 'overhead')),
      packaging: parseNumber(get(row, 'packaging')),
      shippingCost: parseNumber(get(row, 'shipping_cost')),
      shippingCharged: parseNumber(get(row, 'shipping_charged')),
      wholesaleMultiplier: parseNumber(get(row, 'wholesale_multiplier')) || 2,
      targetMarginPct: parseNumber(get(row, 'target_margin_pct'), 100) || 40,
      marketplace,
      fees,
    });
  }
  return imported;
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

function parseCsvRows(text: string, delimiter: string): string[][] {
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
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function csvEscape(value: string): string {
  if (/[",\n\r;]/.test(value)) return '"' + value.replaceAll('"', '""') + '"';
  return value;
}

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<AppState>;
  return (
    s.version === 1 &&
    isLocale(s.locale) &&
    typeof s.currency === 'string' &&
    VALID_CURRENCIES.includes(s.currency as CurrencyCode) &&
    typeof s.activeProductId === 'string' &&
    Array.isArray(s.products) &&
    s.products.length > 0 &&
    s.products.every(isProduct)
  );
}

function isProduct(value: unknown): value is ProductItem {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<ProductItem>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.notes === 'string' &&
    Array.isArray(p.materials) &&
    p.materials.every(isMaterial) &&
    typeof p.laborMinutes === 'number' &&
    typeof p.hourlyRate === 'number' &&
    typeof p.overhead === 'number' &&
    typeof p.packaging === 'number' &&
    typeof p.shippingCost === 'number' &&
    typeof p.shippingCharged === 'number' &&
    typeof p.wholesaleMultiplier === 'number' &&
    typeof p.targetMarginPct === 'number' &&
    (p.marketplace === 'etsy' || p.marketplace === 'custom') &&
    isFees(p.fees)
  );
}

function isMaterial(value: unknown): value is MaterialItem {
  if (!value || typeof value !== 'object') return false;
  const m = value as Partial<MaterialItem>;
  return (
    typeof m.id === 'string' &&
    typeof m.name === 'string' &&
    typeof m.packPrice === 'number' &&
    typeof m.packQty === 'number' &&
    typeof m.qtyUsed === 'number'
  );
}

function isFees(value: unknown): value is FeeSettings {
  if (!value || typeof value !== 'object') return false;
  const f = value as Partial<FeeSettings>;
  return (
    typeof f.listingFee === 'number' &&
    typeof f.transactionPct === 'number' &&
    typeof f.paymentPct === 'number' &&
    typeof f.paymentFixed === 'number' &&
    typeof f.offsiteAdsMode === 'string' &&
    VALID_ADS.includes(f.offsiteAdsMode as OffsiteAdsMode)
  );
}
