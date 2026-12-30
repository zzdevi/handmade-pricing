import { localPath, type Locale } from '../src/languages.ts';

type Href = (base: string, locale: Locale) => string;

export const site: {
  url: string;
  titleKey: string;
  lastmod: string;
  guides: string[];
  links: Record<string, Href>;
} = {
  url: 'https://zzdevi.ru/handmade-pricing/',
  titleKey: 'pageTitle',
  lastmod: '2026-12-31',
  guides: [],
  /** data-i18n key of a link in index.html and where it goes in each language. */
  links: {
    // The home page of the site is Russian at the root, English is in /en/.
    footerHome: (_base, locale) => `https://zzdevi.ru/${locale === 'ru' ? '' : `${locale}/`}`,
    footerWedding: (_base, locale) => localPath('https://zzdevi.ru/wedding-seating/', locale),
  },
};
