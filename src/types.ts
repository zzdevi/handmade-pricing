import type { Locale } from './languages';

export type { Locale };
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'RUB' | 'VND';
export type MarketplacePreset = 'etsy' | 'custom';
export type OffsiteAdsMode = 'off' | '15' | '12';

export interface MaterialItem {
  id: string;
  name: string;
  packPrice: number;
  packQty: number;
  qtyUsed: number;
}

export interface FeeSettings {
  listingFee: number;
  transactionPct: number;
  paymentPct: number;
  paymentFixed: number;
  offsiteAdsMode: OffsiteAdsMode;
}

export interface ProductItem {
  id: string;
  name: string;
  notes: string;
  materials: MaterialItem[];
  laborMinutes: number;
  hourlyRate: number;
  overhead: number;
  packaging: number;
  shippingCost: number;
  shippingCharged: number;
  wholesaleMultiplier: number;
  targetMarginPct: number;
  marketplace: MarketplacePreset;
  fees: FeeSettings;
}

export interface AppState {
  version: 1;
  locale: Locale;
  currency: CurrencyCode;
  activeProductId: string;
  products: ProductItem[];
}

export interface FeeBreakdown {
  orderTotal: number;
  listingFee: number;
  transactionFee: number;
  paymentFee: number;
  offsiteAdsFee: number;
  totalFees: number;
  netProfit: number;
  marginPct: number;
  directProfit: number;
  directMarginPct: number;
}

export interface PricingSummary {
  materialsCost: number;
  laborCost: number;
  productionCost: number;
  totalCost: number;
  shippingGap: number;
  wholesalePrice: number;
  retailPrice: number;
  breakEvenPrice: number | null;
  targetMarginPrice: number | null;
  totalFeePct: number;
  fixedFees: number;
  atRetail: FeeBreakdown;
  atTarget: FeeBreakdown | null;
  atWholesale: FeeBreakdown;
}
