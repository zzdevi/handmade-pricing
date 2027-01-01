/**
 * Monetization and site links. Leave a URL empty to hide that button.
 * Dedicated Gumroad tip product for this tool.
 */
export const DONATE_URL = 'https://vadimverse48.gumroad.com/l/handmade-pricing-tip';
/** Paid sales tracker by the same maker. Russian is the base address, other languages have their own folder. */
export const SALES_TRACKER_URL = 'https://zzdevi.ru/reseller-profit-tracker/';

/** Etsy US default fees, verified on help.etsy.com on 2026-12-31. */
export const ETSY_FEES_LAST_CHECKED = '2026-12-31';
export const ETSY_DEFAULT_FEES = {
  listingFee: 0.2,
  transactionPct: 6.5,
  paymentPct: 3,
  paymentFixed: 0.25,
  offsiteAdsMode: 'off' as const,
};
