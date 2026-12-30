import { describe, expect, it } from 'vitest';
import { ETSY_DEFAULT_FEES } from '../src/config';
import { calculatePricing, formatMoney, materialUnitCost, parseNumber, roundMoney } from '../src/pricing';
import type { ProductItem } from '../src/types';

function makeProduct(overrides: Partial<ProductItem> = {}): ProductItem {
  return {
    id: 'p1',
    name: 'Test Candle',
    notes: '',
    materials: [{ id: 'm1', name: 'Wax', packPrice: 20, packQty: 10, qtyUsed: 2 }], // $4
    laborMinutes: 30, // 0.5h * $20 = $10
    hourlyRate: 20,
    overhead: 2,
    packaging: 1,
    shippingCost: 5,
    shippingCharged: 5,
    wholesaleMultiplier: 2,
    targetMarginPct: 40,
    marketplace: 'etsy',
    fees: { ...ETSY_DEFAULT_FEES },
    ...overrides,
  };
}

describe('parseNumber', () => {
  it('handles decimal commas, spaces, and currency symbols', () => {
    expect(parseNumber('12,50')).toBe(12.5);
    expect(parseNumber('1 250,75')).toBe(1250.75);
    expect(parseNumber('$1,234.56')).toBe(1234.56);
    expect(parseNumber('1.234,56')).toBe(1234.56);
  });

  it('returns 0 for empty, letters, negative, NaN, and caps huge numbers', () => {
    expect(parseNumber('')).toBe(0);
    expect(parseNumber('   ')).toBe(0);
    expect(parseNumber('abc')).toBe(0);
    expect(parseNumber('-15.5')).toBe(0);
    expect(parseNumber(-100)).toBe(0);
    expect(parseNumber(Number.NaN)).toBe(0);
    expect(parseNumber(Number.POSITIVE_INFINITY)).toBe(0);
    expect(parseNumber('999999999999999999')).toBe(1_000_000_000_000);
  });
});

describe('materialUnitCost', () => {
  it('calculates unit cost and handles zero pack quantity safely', () => {
    expect(materialUnitCost({ packPrice: 24, packQty: 12, qtyUsed: 3 })).toBe(6);
    expect(materialUnitCost({ packPrice: 24, packQty: 0, qtyUsed: 3 })).toBe(0);
    expect(materialUnitCost({ packPrice: -10, packQty: 5, qtyUsed: 1 })).toBe(0);
  });
});

describe('calculatePricing', () => {
  it('computes costs, wholesale, retail, break-even, target margin, and Etsy US fees', () => {
    const summary = calculatePricing(makeProduct());
    // materials 4 + labor 10 + overhead 2 + packaging 1 = 17
    expect(summary.materialsCost).toBeCloseTo(4, 6);
    expect(summary.laborCost).toBeCloseTo(10, 6);
    expect(summary.productionCost).toBeCloseTo(17, 6);
    expect(summary.totalCost).toBeCloseTo(22, 6); // + 5 shippingCost
    expect(summary.wholesalePrice).toBeCloseTo(34, 6);
    expect(summary.retailPrice).toBeCloseTo(68, 6);

    // Etsy US: 6.5% + 3% = 9.5%, fixed = 0.20 + 0.25 = 0.45
    expect(summary.totalFeePct).toBeCloseTo(9.5, 6);
    expect(summary.fixedFees).toBeCloseTo(0.45, 6);

    // At break-even, net profit is ~0
    expect(summary.breakEvenPrice).not.toBeNull();
    const beCheck = calculatePricing(makeProduct({ wholesaleMultiplier: 0 }));
    expect(beCheck.breakEvenPrice).toBeCloseTo((22 + 0.45) / (1 - 0.095) - 5, 6);

    // At target margin (40%), actual margin is 40%
    expect(summary.targetMarginPrice).not.toBeNull();
    expect(summary.atTarget?.marginPct).toBeCloseTo(40, 4);
  });

  it('applies Etsy Offsite Ads 15% and 12% toggles', () => {
    const s15 = calculatePricing(makeProduct({ fees: { ...ETSY_DEFAULT_FEES, offsiteAdsMode: '15' } }));
    const s12 = calculatePricing(makeProduct({ fees: { ...ETSY_DEFAULT_FEES, offsiteAdsMode: '12' } }));
    expect(s15.totalFeePct).toBeCloseTo(24.5, 6);
    expect(s12.totalFeePct).toBeCloseTo(21.5, 6);
    expect(s15.atRetail.offsiteAdsFee).toBeCloseTo((68 + 5) * 0.15, 6);
    expect(s12.atRetail.offsiteAdsFee).toBeCloseTo((68 + 5) * 0.12, 6);
  });

  it('returns null when fees + target margin >= 100% or fees >= 100%', () => {
    const impossibleMargin = calculatePricing(makeProduct({ targetMarginPct: 95 }));
    expect(impossibleMargin.targetMarginPrice).toBeNull();
    expect(impossibleMargin.atTarget).toBeNull();
    expect(impossibleMargin.breakEvenPrice).not.toBeNull();

    const impossibleFees = calculatePricing(
      makeProduct({ fees: { listingFee: 0, transactionPct: 60, paymentPct: 45, paymentFixed: 0, offsiteAdsMode: 'off' } }),
    );
    expect(impossibleFees.breakEvenPrice).toBeNull();
    expect(impossibleFees.targetMarginPrice).toBeNull();
  });

  it('handles zero, empty, negative, and huge inputs without NaN', () => {
    const empty = calculatePricing(
      makeProduct({
        materials: [],
        laborMinutes: 0,
        hourlyRate: 0,
        overhead: 0,
        packaging: 0,
        shippingCost: 0,
        shippingCharged: 0,
      }),
    );
    expect(empty.totalCost).toBe(0);
    expect(empty.retailPrice).toBe(0);
    expect(Number.isFinite(empty.atRetail.netProfit)).toBe(true);

    const negative = calculatePricing(
      makeProduct({
        laborMinutes: -30,
        hourlyRate: -50,
        overhead: -10,
        packaging: -5,
        shippingCost: -8,
        shippingCharged: -4,
      }),
    );
    expect(negative.laborCost).toBe(0);
    expect(negative.totalCost).toBeCloseTo(4, 6);

    const huge = calculatePricing(
      makeProduct({
        materials: [{ id: 'm', name: 'Gold', packPrice: 1e12, packQty: 1, qtyUsed: 1 }],
      }),
    );
    expect(Number.isFinite(huge.retailPrice)).toBe(true);
    expect(Number.isFinite(huge.atRetail.netProfit)).toBe(true);
  });

  it('formats currencies and rounds cleanly', () => {
    expect(roundMoney(1.005, 2)).toBe(1.01);
    expect(formatMoney(12.5, 'USD')).toBe('$12.50');
    expect(formatMoney(-3.2, 'EUR')).toBe('-€3.20');
    expect(formatMoney(1500, 'RUB')).toBe('1,500.00 ₽');
    expect(formatMoney(125000.4, 'VND')).toBe('125,000 ₫');
    expect(formatMoney(null, 'GBP')).toBe('—');
  });
});
