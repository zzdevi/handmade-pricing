import { ETSY_DEFAULT_FEES } from './config';
import { t } from './i18n';
import type { AppState, Locale, ProductItem } from './types';

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return prefix + '-' + crypto.randomUUID().slice(0, 8);
  }
  return prefix + '-' + Math.random().toString(36).slice(2, 10);
}

export function createBlankProduct(locale: Locale): ProductItem {
  return {
    id: makeId('prod'),
    name: t(locale, 'newItemName'),
    notes: '',
    materials: [
      {
        id: makeId('mat'),
        name: t(locale, 'mainMaterial'),
        packPrice: 0,
        packQty: 1,
        qtyUsed: 1,
      },
    ],
    laborMinutes: 30,
    hourlyRate: 20,
    overhead: 1,
    packaging: 1,
    shippingCost: 0,
    shippingCharged: 0,
    wholesaleMultiplier: 2,
    targetMarginPct: 40,
    marketplace: 'etsy',
    fees: { ...ETSY_DEFAULT_FEES },
  };
}

export function createSampleProducts(locale: Locale): ProductItem[] {
  // English keeps imperial sizes, every other language is metric.
  if (locale !== 'en') {
    return [
      {
        id: 'sample-candle',
        name: t(locale, 'sampleCandle'),
        notes: t(locale, 'sampleCandleNotes'),
        materials: [
          { id: 'm1', name: t(locale, 'sampleWax'), packPrice: 18, packQty: 1000, qtyUsed: 180 },
          { id: 'm2', name: t(locale, 'sampleOil'), packPrice: 22, packQty: 100, qtyUsed: 16 },
          { id: 'm3', name: t(locale, 'sampleJar'), packPrice: 24, packQty: 12, qtyUsed: 1 },
          { id: 'm4', name: t(locale, 'sampleWick'), packPrice: 15, packQty: 50, qtyUsed: 1 },
        ],
        laborMinutes: 20,
        hourlyRate: 20,
        overhead: 1.5,
        packaging: 1.75,
        shippingCost: 5.5,
        shippingCharged: 5,
        wholesaleMultiplier: 2,
        targetMarginPct: 40,
        marketplace: 'etsy',
        fees: { ...ETSY_DEFAULT_FEES },
      },
      {
        id: 'sample-mug',
        name: t(locale, 'sampleMug'),
        notes: t(locale, 'sampleMugNotes'),
        materials: [
          { id: 'm5', name: t(locale, 'sampleClay'), packPrice: 25, packQty: 10000, qtyUsed: 450 },
          { id: 'm6', name: t(locale, 'sampleGlaze'), packPrice: 28, packQty: 1000, qtyUsed: 60 },
        ],
        laborMinutes: 45,
        hourlyRate: 24,
        overhead: 3.5,
        packaging: 2.5,
        shippingCost: 8,
        shippingCharged: 6,
        wholesaleMultiplier: 2,
        targetMarginPct: 45,
        marketplace: 'etsy',
        fees: { ...ETSY_DEFAULT_FEES },
      },
    ];
  }

  return [
    {
      id: 'sample-candle',
      name: 'Soy Scented Candle (8 oz)',
      notes: 'Cedar & bergamot blend in amber glass jar',
      materials: [
        { id: 'm1', name: 'Soy wax (5 lb bag = 80 oz)', packPrice: 22, packQty: 80, qtyUsed: 7 },
        { id: 'm2', name: 'Fragrance oil (16 oz bottle)', packPrice: 36, packQty: 16, qtyUsed: 0.7 },
        { id: 'm3', name: 'Glass jars with lids (12 pack)', packPrice: 24, packQty: 12, qtyUsed: 1 },
        { id: 'm4', name: 'Wicks & labels (50 pack)', packPrice: 15, packQty: 50, qtyUsed: 1 },
      ],
      laborMinutes: 20,
      hourlyRate: 20,
      overhead: 1.5,
      packaging: 1.75,
      shippingCost: 5.5,
      shippingCharged: 5,
      wholesaleMultiplier: 2,
      targetMarginPct: 40,
      marketplace: 'etsy',
      fees: { ...ETSY_DEFAULT_FEES },
    },
    {
      id: 'sample-mug',
      name: 'Hand-Thrown Ceramic Mug',
      notes: 'Speckled stoneware, food-safe glaze, 12 oz',
      materials: [
        { id: 'm5', name: 'Stoneware clay (25 lb)', packPrice: 28, packQty: 25, qtyUsed: 1.2 },
        { id: 'm6', name: 'Glaze (32 oz)', packPrice: 30, packQty: 32, qtyUsed: 2 },
      ],
      laborMinutes: 45,
      hourlyRate: 24,
      overhead: 3.5,
      packaging: 2.5,
      shippingCost: 8,
      shippingCharged: 6,
      wholesaleMultiplier: 2,
      targetMarginPct: 45,
      marketplace: 'etsy',
      fees: { ...ETSY_DEFAULT_FEES },
    },
  ];
}

export function createInitialState(locale: Locale = 'en'): AppState {
  const products = createSampleProducts(locale);
  return {
    version: 1,
    locale,
    currency: 'USD',
    activeProductId: products[0].id,
    products,
  };
}
