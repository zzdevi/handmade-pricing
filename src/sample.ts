import { ETSY_DEFAULT_FEES } from './config';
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
    name: locale === 'ru' ? 'Новое изделие' : 'New handmade item',
    notes: '',
    materials: [
      {
        id: makeId('mat'),
        name: locale === 'ru' ? 'Основной материал' : 'Main material',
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
  if (locale === 'ru') {
    return [
      {
        id: 'sample-candle',
        name: 'Соевая свеча 200 мл',
        notes: 'Аромат кедра и бергамота, стеклянная банка с крышкой',
        materials: [
          { id: 'm1', name: 'Соевый воск (упаковка 1 кг)', packPrice: 18, packQty: 1000, qtyUsed: 180 },
          { id: 'm2', name: 'Аромамасло (100 мл)', packPrice: 22, packQty: 100, qtyUsed: 16 },
          { id: 'm3', name: 'Банка с крышкой (12 шт)', packPrice: 24, packQty: 12, qtyUsed: 1 },
          { id: 'm4', name: 'Фитиль и этикетка (50 шт)', packPrice: 15, packQty: 50, qtyUsed: 1 },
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
        name: 'Керамическая кружка ручной работы',
        notes: 'Глазурь, двойной обжиг, 320 мл',
        materials: [
          { id: 'm5', name: 'Глина (10 кг)', packPrice: 25, packQty: 10000, qtyUsed: 450 },
          { id: 'm6', name: 'Глазурь (1 л)', packPrice: 28, packQty: 1000, qtyUsed: 60 },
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
