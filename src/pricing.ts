import type { CurrencyCode, FeeBreakdown, FeeSettings, MaterialItem, PricingSummary, ProductItem } from './types';

export const MAX_SAFE_INPUT = 1_000_000_000_000;

export const CURRENCIES: Record<CurrencyCode, { symbol: string; decimals: number; suffix?: boolean }> = {
  USD: { symbol: '$', decimals: 2 },
  EUR: { symbol: '€', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
  RUB: { symbol: '₽', decimals: 2, suffix: true },
  VND: { symbol: '₫', decimals: 0, suffix: true },
};

/**
 * Parses messy numeric text: accepts decimal commas ("12,50"), spaces ("1 250,5"),
 * and strips currency symbols. Negative, empty, NaN, or non-finite values become 0.
 */
export function parseNumber(raw: string | number | null | undefined, max = MAX_SAFE_INPUT): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return Math.min(raw, max);
  }
  if (typeof raw !== 'string') return 0;
  let cleaned = raw.trim().replace(/[\s\u00A0$€£₽₫%]/g, '');
  if (!cleaned) return 0;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replaceAll('.', '').replace(',', '.');
    } else {
      cleaned = cleaned.replaceAll(',', '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    cleaned = parts.length === 2 ? parts[0] + '.' + parts[1] : cleaned.replaceAll(',', '');
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, max);
}

export function roundMoney(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMoney(value: number | null, currency: CurrencyCode): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const spec = CURRENCIES[currency];
  const rounded = roundMoney(value, spec.decimals);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  });
  return spec.suffix ? sign + formatted + ' ' + spec.symbol : sign + spec.symbol + formatted;
}

export function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return roundMoney(value, 1).toFixed(1) + '%';
}

export function formatInputNumber(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  return String(roundMoney(value, 4));
}

export function materialUnitCost(item: Pick<MaterialItem, 'packPrice' | 'packQty' | 'qtyUsed'>): number {
  const packPrice = parseNumber(item.packPrice);
  const packQty = parseNumber(item.packQty);
  const qtyUsed = parseNumber(item.qtyUsed);
  if (packQty <= 0 || qtyUsed <= 0 || packPrice <= 0) return 0;
  return (packPrice / packQty) * qtyUsed;
}

export function offsiteAdsPct(fees: FeeSettings): number {
  if (fees.offsiteAdsMode === '15') return 15;
  if (fees.offsiteAdsMode === '12') return 12;
  return 0;
}

export function evaluatePrice(
  itemPrice: number,
  totalCost: number,
  shippingCharged: number,
  fees: FeeSettings,
): FeeBreakdown {
  const price = Math.max(0, parseNumber(itemPrice));
  const shipIn = Math.max(0, parseNumber(shippingCharged));
  const orderTotal = price + shipIn;

  const txPct = Math.min(100, parseNumber(fees.transactionPct, 100));
  const payPct = Math.min(100, parseNumber(fees.paymentPct, 100));
  const adsPct = offsiteAdsPct(fees);

  const listingFee = parseNumber(fees.listingFee);
  const transactionFee = orderTotal * (txPct / 100);
  const paymentFee = orderTotal * (payPct / 100) + parseNumber(fees.paymentFixed);
  const offsiteAdsFee = orderTotal * (adsPct / 100);
  const totalFees = listingFee + transactionFee + paymentFee + offsiteAdsFee;

  const netProfit = orderTotal - totalCost - totalFees;
  const marginPct = orderTotal > 0 ? (netProfit / orderTotal) * 100 : 0;

  const directProfit = orderTotal - totalCost;
  const directMarginPct = orderTotal > 0 ? (directProfit / orderTotal) * 100 : 0;

  return {
    orderTotal,
    listingFee,
    transactionFee,
    paymentFee,
    offsiteAdsFee,
    totalFees,
    netProfit,
    marginPct,
    directProfit,
    directMarginPct,
  };
}

export function calculatePricing(product: ProductItem): PricingSummary {
  const materialsCost = product.materials.reduce((sum, item) => sum + materialUnitCost(item), 0);
  const laborMinutes = parseNumber(product.laborMinutes);
  const hourlyRate = parseNumber(product.hourlyRate);
  const laborCost = (laborMinutes / 60) * hourlyRate;
  const overhead = parseNumber(product.overhead);
  const packaging = parseNumber(product.packaging);
  const shippingCost = parseNumber(product.shippingCost);
  const shippingCharged = parseNumber(product.shippingCharged);

  const productionCost = materialsCost + laborCost + overhead + packaging;
  const totalCost = productionCost + shippingCost;
  const shippingGap = shippingCost - shippingCharged;

  const wholesaleMultiplier = parseNumber(product.wholesaleMultiplier, 1000);
  const wholesalePrice = productionCost * wholesaleMultiplier;
  const retailPrice = wholesalePrice * 2;

  const txPct = Math.min(100, parseNumber(product.fees.transactionPct, 100));
  const payPct = Math.min(100, parseNumber(product.fees.paymentPct, 100));
  const adsPct = offsiteAdsPct(product.fees);
  const totalFeePct = txPct + payPct + adsPct;
  const fixedFees = parseNumber(product.fees.listingFee) + parseNumber(product.fees.paymentFixed);

  const feeRate = totalFeePct / 100;
  let breakEvenPrice: number | null = null;
  if (feeRate < 1) {
    const rawBreakEven = (totalCost + fixedFees) / (1 - feeRate) - shippingCharged;
    breakEvenPrice = Math.max(0, rawBreakEven);
  }

  const targetMarginPct = Math.min(100, parseNumber(product.targetMarginPct, 100));
  const marginRate = targetMarginPct / 100;
  let targetMarginPrice: number | null = null;
  if (feeRate + marginRate < 1) {
    const rawTarget = (totalCost + fixedFees) / (1 - feeRate - marginRate) - shippingCharged;
    targetMarginPrice = Math.max(0, rawTarget);
  }

  const atRetail = evaluatePrice(retailPrice, totalCost, shippingCharged, product.fees);
  const atTarget =
    targetMarginPrice !== null ? evaluatePrice(targetMarginPrice, totalCost, shippingCharged, product.fees) : null;
  const atWholesale = evaluatePrice(wholesalePrice, totalCost, shippingCharged, product.fees);

  return {
    materialsCost,
    laborCost,
    productionCost,
    totalCost,
    shippingGap,
    wholesalePrice,
    retailPrice,
    breakEvenPrice,
    targetMarginPrice,
    totalFeePct,
    fixedFees,
    atRetail,
    atTarget,
    atWholesale,
  };
}
