# Handmade Pricing Calculator

Free handmade pricing calculator and Etsy fee calculator that runs in the browser. No account, no backend — your products stay in `localStorage`.

Live site: https://zzdevi.ru/handmade-pricing/

## Features

- Materials breakdown (pack price, pack quantity, quantity used → cost per item)
- Labor (minutes × hourly rate), overhead, packaging, and shipping cost vs shipping charged
- Editable marketplace fee presets: Etsy US defaults ($0.20 listing, 6.5% transaction, 3% + $0.25 Etsy Payments, optional 15% / 12% Offsite Ads; last checked 2026-12-31) and Custom
- Outputs: item cost (COGS), total outlay, wholesale price, retail price, break-even price, target profit margin price, net profit after fees, and plain-language "why this price" breakdown
- Multiple saved products with duplicate, delete + undo, JSON/CSV import and export, currency selector (USD/EUR/GBP/RUB/VND), one-page print summary, and English / Russian UI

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

## License

MIT
