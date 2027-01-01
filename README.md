# Handmade Pricing Calculator

[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)

Free handmade pricing calculator and Etsy fee calculator that runs in the browser. No account, no backend — your products stay in `localStorage`.

**[Open the calculator](https://zzdevi.ru/handmade-pricing/)**

![Handmade pricing calculator](https://zzdevi.ru/handmade-pricing/og.png)

## Features

- Materials breakdown (pack price, pack quantity, quantity used → cost per item)
- Labor (minutes × hourly rate), overhead, packaging, and shipping cost vs shipping charged
- Editable marketplace fee presets: Etsy US defaults ($0.20 listing, 6.5% transaction, 3% + $0.25 Etsy Payments, optional 15% / 12% Offsite Ads; last checked 2026-12-31) and Custom
- Outputs: item cost (COGS), total outlay, wholesale price, retail price, break-even price, target profit margin price, net profit after fees, and plain-language "why this price" breakdown
- Multiple saved products with duplicate, delete + undo, JSON/CSV import and export, currency selector (USD/EUR/GBP/RUB/VND), one-page print summary, and 12 languages, each with its own page

## Run locally

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
VITE_BASE_PATH=/handmade-pricing/ npm run build
```

## Languages

12 languages: English at the base URL, the others at `/<code>/` (`ru es de fr pt it pl tr zh ja ko`). The page decides the language; saved data is shared between them. Texts are in `src/locales/<code>.json`, and every file needs the same keys as `en.json`.

```bash
node scripts/sync-locales.mjs <folder with the JSON files>  # copy new translations
node scripts/localize.ts                                    # rewrite public/sitemap.xml (Node 22.18+)
```

`npm run build` writes a translated static page for every language, with its own title, canonical, `hreflang` links and structured data. It stops if a language file is missing. Site address, links and sitemap date are in `scripts/site.ts`.

## After you set the price

- [1099-K calculator](https://zzdevi.ru/1099-k-calculator/): from the gross figure to your profit, for US sellers (free)
- [Sales and profit tracker](https://zzdevi.ru/reseller-profit-tracker/en/): fees, returns and yearly profit in a spreadsheet (paid)

The calculator is free and does not need either of them.

## License

MIT
