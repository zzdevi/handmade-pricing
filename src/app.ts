import {
  DONATE_URL,
  ETSY_DEFAULT_FEES,
  ETSY_FEES_LAST_CHECKED,
  PRO_PACK_URL,
} from './config';
import { t, type MessageKey } from './i18n';
import {
  calculatePricing,
  formatInputNumber,
  formatMoney,
  formatPct,
  materialUnitCost,
  parseNumber,
} from './pricing';
import { createBlankProduct, createInitialState, createSampleProducts, makeId } from './sample';
import {
  exportProductsCsv,
  importProductsCsv,
  loadState,
  parseStateJson,
  saveState,
  serializeState,
} from './storage';
import type {
  AppState,
  CurrencyCode,
  FeeBreakdown,
  Locale,
  OffsiteAdsMode,
  PricingSummary,
  ProductItem,
} from './types';

let state: AppState = loadState() ?? createInitialState('en');
let status: { key: MessageKey; vars?: Record<string, string | number> } | null = null;
const undoStack: AppState[] = [];

export function startApp(root: HTMLElement): void {
  render(root);
}

function activeProduct(): ProductItem {
  return state.products.find((p) => p.id === state.activeProductId) ?? state.products[0];
}

function persist(): void {
  saveState(state);
}

function remember(): void {
  undoStack.push(structuredClone(state));
  if (undoStack.length > 40) undoStack.shift();
}

function setState(next: AppState, root: HTMLElement, trackUndo = true, keepStatus = false): void {
  if (trackUndo) remember();
  if (!keepStatus) status = null;
  state = next;
  persist();
  render(root);
}

function mutateActiveProductLive(
  root: HTMLElement,
  updater: (product: ProductItem) => ProductItem,
): void {
  const id = activeProduct().id;
  state = {
    ...state,
    products: state.products.map((p) => (p.id === id ? updater(p) : p)),
  };
  persist();
  refreshCalculatedOutputs(root);
}

function refreshCalculatedOutputs(root: HTMLElement): void {
  const product = activeProduct();
  const summary = calculatePricing(product);
  const { locale, currency } = state;

  // Update per-material cost cells without replacing inputs
  for (const mat of product.materials) {
    const cell = root.querySelector<HTMLElement>('[data-mat-cost="' + mat.id + '"]');
    if (cell) cell.textContent = formatMoney(materialUnitCost(mat), currency);
  }
  const matSub = root.querySelector<HTMLElement>('[data-out="materials-subtotal"]');
  if (matSub) matSub.textContent = formatMoney(summary.materialsCost, currency);

  const laborSub = root.querySelector<HTMLElement>('[data-out="labor-subtotal"]');
  if (laborSub) laborSub.textContent = formatMoney(summary.laborCost, currency);

  // Update active product pill name & retail price
  const pill = root.querySelector<HTMLElement>('[data-product-pill="' + product.id + '"]');
  if (pill) {
    const nameEl = pill.querySelector('span');
    const priceEl = pill.querySelector('small');
    if (nameEl) nameEl.textContent = product.name || (locale === 'ru' ? 'Без названия' : 'Untitled');
    if (priceEl) priceEl.textContent = formatMoney(summary.retailPrice, currency);
  }

  // Update results column & print sheet
  const resultsEl = root.querySelector<HTMLElement>('[data-results-root]');
  if (resultsEl) resultsEl.innerHTML = renderResultsInner(product, summary, locale, currency);

  const printEl = root.querySelector<HTMLElement>('[data-print-root]');
  if (printEl) printEl.innerHTML = renderPrintSheet(product, summary, locale, currency);
}

function render(root: HTMLElement): void {
  const { locale, currency } = state;
  const product = activeProduct();
  const summary = calculatePricing(product);

  document.documentElement.lang = locale;
  document.title = t(locale, 'pageTitle');
  applyStaticCopy(locale);

  root.innerHTML = `
    <header class="topbar no-print">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <div>
          <strong>${escapeHtml(t(locale, 'appName'))}</strong>
          <p>${escapeHtml(t(locale, 'privacy'))}</p>
        </div>
      </div>
      <div class="topbar-actions">
        <label class="ctrl-inline">
          <span>${escapeHtml(t(locale, 'currency'))}</span>
          <select data-action="currency" aria-label="${escapeHtml(t(locale, 'currency'))}">
            ${(['USD', 'EUR', 'GBP', 'RUB', 'VND'] as CurrencyCode[])
              .map((code) => `<option value="${code}" ${currency === code ? 'selected' : ''}>${code}</option>`)
              .join('')}
          </select>
        </label>
        <label class="ctrl-inline">
          <span>${escapeHtml(t(locale, 'language'))}</span>
          <select data-action="locale" aria-label="${escapeHtml(t(locale, 'language'))}">
            <option value="en" ${locale === 'en' ? 'selected' : ''}>${escapeHtml(t(locale, 'english'))}</option>
            <option value="ru" ${locale === 'ru' ? 'selected' : ''}>${escapeHtml(t(locale, 'russian'))}</option>
          </select>
        </label>
        <button type="button" class="btn ghost" data-action="print">${escapeHtml(t(locale, 'print'))}</button>
      </div>
    </header>

    <section class="hero no-print">
      <p class="eyebrow">${escapeHtml(t(locale, 'saved'))}</p>
      <h1>${escapeHtml(t(locale, 'appName'))}</h1>
      <p class="lede">${escapeHtml(t(locale, 'tagline'))}</p>
    </section>

    <section class="card products-bar no-print">
      <div class="products-head">
        <h2>${escapeHtml(t(locale, 'productsTitle'))} (${state.products.length})</h2>
        <div class="toolbar-btns">
          <button type="button" class="btn primary sm" data-action="add-product">+ ${escapeHtml(t(locale, 'addProduct'))}</button>
          <button type="button" class="btn sm" data-action="duplicate-product">${escapeHtml(t(locale, 'duplicateProduct'))}</button>
          <button type="button" class="btn sm danger" data-action="delete-product">${escapeHtml(t(locale, 'deleteProduct'))}</button>
          <button type="button" class="btn sm" data-action="undo" ${undoStack.length ? '' : 'disabled'}>${escapeHtml(t(locale, 'undo'))}</button>
          <button type="button" class="btn sm" data-action="load-sample">${escapeHtml(t(locale, 'loadSample'))}</button>
          <button type="button" class="btn sm" data-action="export-json">${escapeHtml(t(locale, 'exportJson'))}</button>
          <label class="btn sm file-btn">${escapeHtml(t(locale, 'importJson'))}<input type="file" accept="application/json,.json" data-action="import-json" hidden /></label>
          <button type="button" class="btn sm" data-action="export-csv">${escapeHtml(t(locale, 'exportCsv'))}</button>
          <label class="btn sm file-btn">${escapeHtml(t(locale, 'importCsv'))}<input type="file" accept=".csv,text/csv" data-action="import-csv" hidden /></label>
        </div>
      </div>
      <div class="product-pills">
        ${state.products
          .map((item) => {
            const itemSummary = calculatePricing(item);
            const active = item.id === product.id;
            return `<button type="button" class="product-pill ${active ? 'active' : ''}" data-action="select-product" data-product-pill="${escapeHtml(item.id)}" data-id="${escapeHtml(item.id)}">
              <span>${escapeHtml(item.name || (locale === 'ru' ? 'Без названия' : 'Untitled'))}</span>
              <small>${escapeHtml(formatMoney(itemSummary.retailPrice, currency))}</small>
            </button>`;
          })
          .join('')}
      </div>
      ${status ? `<p class="status" role="status">${escapeHtml(t(locale, status.key, status.vars))}</p>` : ''}
    </section>

    <main class="workspace no-print">
      <div class="col-inputs">
        <section class="card">
          <h2>${escapeHtml(t(locale, 'itemDetails'))}</h2>
          <div class="grid-2">
            <label class="field">
              <span>${escapeHtml(t(locale, 'productName'))}</span>
              <input type="text" data-field="name" value="${escapeHtml(product.name)}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'productNotes'))}</span>
              <input type="text" data-field="notes" value="${escapeHtml(product.notes)}" />
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h2>${escapeHtml(t(locale, 'materialsTitle'))}</h2>
            <button type="button" class="btn sm" data-action="add-material">+ ${escapeHtml(t(locale, 'addMaterial'))}</button>
          </div>
          <div class="materials-list">
            ${product.materials
              .map(
                (mat) => `
              <div class="material-row" data-mat-row="${escapeHtml(mat.id)}">
                <label class="field">
                  <span>${escapeHtml(t(locale, 'materialName'))}</span>
                  <input type="text" data-mat-field="name" data-mat-id="${escapeHtml(mat.id)}" value="${escapeHtml(mat.name)}" />
                </label>
                <label class="field">
                  <span>${escapeHtml(t(locale, 'packPrice'))}</span>
                  <input type="text" inputmode="decimal" data-mat-field="packPrice" data-mat-id="${escapeHtml(mat.id)}" value="${escapeHtml(formatInputNumber(mat.packPrice))}" />
                </label>
                <label class="field">
                  <span>${escapeHtml(t(locale, 'packQty'))}</span>
                  <input type="text" inputmode="decimal" data-mat-field="packQty" data-mat-id="${escapeHtml(mat.id)}" value="${escapeHtml(formatInputNumber(mat.packQty))}" />
                </label>
                <label class="field">
                  <span>${escapeHtml(t(locale, 'qtyUsed'))}</span>
                  <input type="text" inputmode="decimal" data-mat-field="qtyUsed" data-mat-id="${escapeHtml(mat.id)}" value="${escapeHtml(formatInputNumber(mat.qtyUsed))}" />
                </label>
                <div class="material-cost">
                  <span>${escapeHtml(t(locale, 'unitCost'))}</span>
                  <strong data-mat-cost="${escapeHtml(mat.id)}">${escapeHtml(formatMoney(materialUnitCost(mat), currency))}</strong>
                </div>
                <button type="button" class="icon-btn" data-action="remove-material" data-mat-id="${escapeHtml(mat.id)}" aria-label="${escapeHtml(t(locale, 'remove'))}">×</button>
              </div>
            `,
              )
              .join('')}
          </div>
          <div class="subtotal-line">
            <span>${escapeHtml(t(locale, 'materialsSubtotal'))}</span>
            <strong data-out="materials-subtotal">${escapeHtml(formatMoney(summary.materialsCost, currency))}</strong>
          </div>
        </section>

        <section class="card">
          <h2>${escapeHtml(t(locale, 'laborAndCostsTitle'))}</h2>
          <div class="grid-2">
            <label class="field">
              <span>${escapeHtml(t(locale, 'laborMinutes'))}</span>
              <input type="text" inputmode="decimal" data-num-field="laborMinutes" value="${escapeHtml(formatInputNumber(product.laborMinutes))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'hourlyRate'))}</span>
              <input type="text" inputmode="decimal" data-num-field="hourlyRate" value="${escapeHtml(formatInputNumber(product.hourlyRate))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'overhead'))}</span>
              <input type="text" inputmode="decimal" data-num-field="overhead" value="${escapeHtml(formatInputNumber(product.overhead))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'packaging'))}</span>
              <input type="text" inputmode="decimal" data-num-field="packaging" value="${escapeHtml(formatInputNumber(product.packaging))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'shippingCost'))}</span>
              <input type="text" inputmode="decimal" data-num-field="shippingCost" value="${escapeHtml(formatInputNumber(product.shippingCost))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'shippingCharged'))}</span>
              <input type="text" inputmode="decimal" data-num-field="shippingCharged" value="${escapeHtml(formatInputNumber(product.shippingCharged))}" />
            </label>
          </div>
          <div class="subtotal-line">
            <span>${escapeHtml(t(locale, 'laborSubtotal'))}</span>
            <strong data-out="labor-subtotal">${escapeHtml(formatMoney(summary.laborCost, currency))}</strong>
          </div>
          <p class="hint">${escapeHtml(t(locale, 'shippingHint'))}</p>
        </section>

        <section class="card">
          <h2>${escapeHtml(t(locale, 'targetsTitle'))}</h2>
          <div class="grid-2">
            <label class="field">
              <span>${escapeHtml(t(locale, 'wholesaleMultiplier'))}</span>
              <input type="text" inputmode="decimal" data-num-field="wholesaleMultiplier" value="${escapeHtml(formatInputNumber(product.wholesaleMultiplier))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'targetMarginPct'))}</span>
              <input type="text" inputmode="decimal" data-num-field="targetMarginPct" value="${escapeHtml(formatInputNumber(product.targetMarginPct))}" />
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h2>${escapeHtml(t(locale, 'feesTitle'))}</h2>
            <button type="button" class="btn sm ghost" data-action="reset-etsy">${escapeHtml(t(locale, 'resetEtsy'))}</button>
          </div>
          <p class="fees-notice">${escapeHtml(t(locale, 'feesNotice', { date: ETSY_FEES_LAST_CHECKED }))}</p>
          <div class="preset-row">
            <button type="button" class="btn sm preset-btn ${product.marketplace === 'etsy' ? 'active' : ''}" data-action="preset" data-preset="etsy">${escapeHtml(t(locale, 'presetEtsy'))}</button>
            <button type="button" class="btn sm preset-btn ${product.marketplace === 'custom' ? 'active' : ''}" data-action="preset" data-preset="custom">${escapeHtml(t(locale, 'presetCustom'))}</button>
          </div>
          <div class="grid-2">
            <label class="field">
              <span>${escapeHtml(t(locale, 'listingFee'))}</span>
              <input type="text" inputmode="decimal" data-fee-field="listingFee" value="${escapeHtml(formatInputNumber(product.fees.listingFee))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'transactionPct'))}</span>
              <input type="text" inputmode="decimal" data-fee-field="transactionPct" value="${escapeHtml(formatInputNumber(product.fees.transactionPct))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'paymentPct'))}</span>
              <input type="text" inputmode="decimal" data-fee-field="paymentPct" value="${escapeHtml(formatInputNumber(product.fees.paymentPct))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'paymentFixed'))}</span>
              <input type="text" inputmode="decimal" data-fee-field="paymentFixed" value="${escapeHtml(formatInputNumber(product.fees.paymentFixed))}" />
            </label>
            <label class="field">
              <span>${escapeHtml(t(locale, 'offsiteAds'))}</span>
              <select data-action="offsite-ads">
                <option value="off" ${product.fees.offsiteAdsMode === 'off' ? 'selected' : ''}>${escapeHtml(t(locale, 'adsOff'))}</option>
                <option value="15" ${product.fees.offsiteAdsMode === '15' ? 'selected' : ''}>${escapeHtml(t(locale, 'ads15'))}</option>
                <option value="12" ${product.fees.offsiteAdsMode === '12' ? 'selected' : ''}>${escapeHtml(t(locale, 'ads12'))}</option>
              </select>
            </label>
          </div>
          <p class="hint">${escapeHtml(t(locale, 'adsCapNote'))}</p>
        </section>
      </div>

      <div class="col-results" data-results-root>
        ${renderResultsInner(product, summary, locale, currency)}
      </div>
    </main>

    <section class="print-only" data-print-root>
      ${renderPrintSheet(product, summary, locale, currency)}
    </section>

    <section class="support no-print">
      <article class="donate">
        <h2>${escapeHtml(t(locale, 'donateTitle'))}</h2>
        <p>${escapeHtml(t(locale, 'donateBody'))}</p>
        ${supportLink(DONATE_URL, t(locale, 'donateTip'), true)}
      </article>
      <article class="pro">
        <h2>${escapeHtml(t(locale, 'proTitle'))}</h2>
        <p>${escapeHtml(t(locale, 'proBody'))}</p>
        ${supportLink(PRO_PACK_URL, t(locale, 'proTitle'))}
      </article>
    </section>
  `;

  bind(root);
}

function renderResultsInner(
  product: ProductItem,
  summary: PricingSummary,
  locale: Locale,
  currency: CurrencyCode,
): string {
  const rowHtml = (label: string, itemPrice: number | null, b: FeeBreakdown | null) => {
    if (itemPrice === null || b === null) {
      return `<tr><td>${escapeHtml(label)}</td><td colspan="6">—</td></tr>`;
    }
    const cls = b.netProfit >= 0 ? 'pos' : 'neg';
    return `<tr>
      <td>${escapeHtml(label)}</td>
      <td>${escapeHtml(formatMoney(itemPrice, currency))}</td>
      <td>${escapeHtml(formatMoney(b.orderTotal, currency))}</td>
      <td>${escapeHtml(formatMoney(b.totalFees, currency))}</td>
      <td class="${cls}">${escapeHtml(formatMoney(b.netProfit, currency))}</td>
      <td class="${cls}">${escapeHtml(formatPct(b.marginPct))}</td>
      <td>${escapeHtml(formatMoney(b.directProfit, currency))}</td>
    </tr>`;
  };

  const extraCosts = parseNumber(product.overhead) + parseNumber(product.packaging);
  const shippingLine =
    summary.shippingGap > 0.004
      ? t(locale, 'whyShippingGap', {
          gap: formatMoney(summary.shippingGap, currency),
          cost: formatMoney(parseNumber(product.shippingCost), currency),
          charged: formatMoney(parseNumber(product.shippingCharged), currency),
        })
      : t(locale, 'whyShippingCovered', {
          charged: formatMoney(parseNumber(product.shippingCharged), currency),
          cost: formatMoney(parseNumber(product.shippingCost), currency),
        });

  return `
    <section class="card">
      <h2>${escapeHtml(t(locale, 'resultsTitle'))}</h2>
      <div class="kpi-grid">
        <div class="kpi">
          <span>${escapeHtml(t(locale, 'itemCostLabel'))}</span>
          <strong>${escapeHtml(formatMoney(summary.productionCost, currency))}</strong>
          <small>${escapeHtml(t(locale, 'totalCostLabel'))}: ${escapeHtml(formatMoney(summary.totalCost, currency))}</small>
        </div>
        <div class="kpi">
          <span>${escapeHtml(t(locale, 'breakEvenLabel'))}</span>
          <strong>${escapeHtml(formatMoney(summary.breakEvenPrice, currency))}</strong>
          <small>${escapeHtml(formatPct(summary.totalFeePct))} + ${escapeHtml(formatMoney(summary.fixedFees, currency))}</small>
        </div>
        <div class="kpi">
          <span>${escapeHtml(t(locale, 'wholesaleLabel'))}</span>
          <strong>${escapeHtml(formatMoney(summary.wholesalePrice, currency))}</strong>
          <small>${escapeHtml(t(locale, 'wholesaleFormula', { mult: formatInputNumber(product.wholesaleMultiplier) }))}</small>
        </div>
        <div class="kpi highlight">
          <span>${escapeHtml(t(locale, 'retailLabel'))}</span>
          <strong>${escapeHtml(formatMoney(summary.retailPrice, currency))}</strong>
          <small>${escapeHtml(t(locale, 'retailFormula'))}</small>
        </div>
        <div class="kpi accent" style="grid-column: 1 / -1;">
          <span>${escapeHtml(t(locale, 'targetPriceLabel', { pct: formatInputNumber(product.targetMarginPct) }))}</span>
          <strong>${escapeHtml(formatMoney(summary.targetMarginPrice, currency))}</strong>
          <small>${summary.atTarget ? escapeHtml(t(locale, 'colNetProfit') + ': ' + formatMoney(summary.atTarget.netProfit, currency)) : ''}</small>
        </div>
      </div>
      ${
        summary.breakEvenPrice === null
          ? `<p class="alert-warn">${escapeHtml(t(locale, 'impossibleFees'))}</p>`
          : summary.targetMarginPrice === null
            ? `<p class="alert-warn">${escapeHtml(t(locale, 'impossibleMargin', { fees: formatInputNumber(summary.totalFeePct), margin: formatInputNumber(product.targetMarginPct) }))}</p>`
            : ''
      }
    </section>

    <section class="card">
      <h2>${escapeHtml(t(locale, 'profitTableTitle'))}</h2>
      <div class="table-wrap">
        <table class="profit-table">
          <thead>
            <tr>
              <th>${escapeHtml(t(locale, 'colScenario'))}</th>
              <th>${escapeHtml(t(locale, 'colItemPrice'))}</th>
              <th>${escapeHtml(t(locale, 'colOrderTotal'))}</th>
              <th>${escapeHtml(t(locale, 'colFees'))}</th>
              <th>${escapeHtml(t(locale, 'colNetProfit'))}</th>
              <th>${escapeHtml(t(locale, 'colMargin'))}</th>
              <th>${escapeHtml(t(locale, 'colDirectProfit'))}</th>
            </tr>
          </thead>
          <tbody>
            ${rowHtml(t(locale, 'rowRetail'), summary.retailPrice, summary.atRetail)}
            ${rowHtml(t(locale, 'rowTarget', { pct: formatInputNumber(product.targetMarginPct) }), summary.targetMarginPrice, summary.atTarget)}
            ${rowHtml(t(locale, 'rowWholesale', { mult: formatInputNumber(product.wholesaleMultiplier) }), summary.wholesalePrice, summary.atWholesale)}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card why-box">
      <h2>${escapeHtml(t(locale, 'whyTitle'))}</h2>
      <p>${escapeHtml(
        t(locale, 'whyIntro', {
          name: product.name || (locale === 'ru' ? 'изделие' : 'item'),
          prod: formatMoney(summary.productionCost, currency),
          mat: formatMoney(summary.materialsCost, currency),
          labor: formatMoney(summary.laborCost, currency),
          extra: formatMoney(extraCosts, currency),
        }),
      )}</p>
      <p>${escapeHtml(shippingLine)}</p>
      <p>${escapeHtml(
        t(locale, 'whyFees', {
          retail: formatMoney(summary.retailPrice, currency),
          fees: formatMoney(summary.atRetail.totalFees, currency),
          feePct: formatInputNumber(summary.totalFeePct),
          fixed: formatMoney(summary.fixedFees, currency),
          profit: formatMoney(summary.atRetail.netProfit, currency),
          margin: formatPct(summary.atRetail.marginPct),
        }),
      )}</p>
      ${
        summary.atRetail.netProfit < 0
          ? `<p class="alert-warn">${escapeHtml(
              t(locale, 'whyLossWarning', {
                loss: formatMoney(Math.abs(summary.atRetail.netProfit), currency),
                be: formatMoney(summary.breakEvenPrice, currency),
              }),
            )}</p>`
          : ''
      }
      ${
        summary.targetMarginPrice !== null
          ? `<p>${escapeHtml(
              t(locale, 'whyTargetNote', {
                targetPct: formatInputNumber(product.targetMarginPct),
                targetPrice: formatMoney(summary.targetMarginPrice, currency),
              }),
            )}</p>`
          : ''
      }
    </section>
  `;
}

function renderPrintSheet(
  product: ProductItem,
  summary: PricingSummary,
  locale: Locale,
  currency: CurrencyCode,
): string {
  return `
    <div class="print-sheet">
      <h2 class="print-title">${escapeHtml(product.name || t(locale, 'printSheetTitle'))}</h2>
      <p class="print-meta">${escapeHtml(t(locale, 'printSheetTitle'))}${product.notes ? ' · ' + escapeHtml(product.notes) : ''}</p>
      <div class="print-grid">
        <div class="print-kpi"><span>${escapeHtml(t(locale, 'totalCostLabel'))}</span><strong>${escapeHtml(formatMoney(summary.totalCost, currency))}</strong></div>
        <div class="print-kpi"><span>${escapeHtml(t(locale, 'wholesaleLabel'))}</span><strong>${escapeHtml(formatMoney(summary.wholesalePrice, currency))}</strong></div>
        <div class="print-kpi"><span>${escapeHtml(t(locale, 'retailLabel'))}</span><strong>${escapeHtml(formatMoney(summary.retailPrice, currency))}</strong></div>
        <div class="print-kpi"><span>${escapeHtml(t(locale, 'targetPriceLabel', { pct: formatInputNumber(product.targetMarginPct) }))}</span><strong>${escapeHtml(formatMoney(summary.targetMarginPrice, currency))}</strong></div>
      </div>
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t(locale, 'materialName'))}</th>
            <th>${escapeHtml(t(locale, 'packPrice'))}</th>
            <th>${escapeHtml(t(locale, 'packQty'))}</th>
            <th>${escapeHtml(t(locale, 'qtyUsed'))}</th>
            <th>${escapeHtml(t(locale, 'unitCost'))}</th>
          </tr>
        </thead>
        <tbody>
          ${product.materials
            .map(
              (m) => `<tr>
                <td>${escapeHtml(m.name)}</td>
                <td>${escapeHtml(formatMoney(m.packPrice, currency))}</td>
                <td>${escapeHtml(formatInputNumber(m.packQty))}</td>
                <td>${escapeHtml(formatInputNumber(m.qtyUsed))}</td>
                <td>${escapeHtml(formatMoney(materialUnitCost(m), currency))}</td>
              </tr>`,
            )
            .join('')}
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t(locale, 'colScenario'))}</th>
            <th>${escapeHtml(t(locale, 'colItemPrice'))}</th>
            <th>${escapeHtml(t(locale, 'colFees'))}</th>
            <th>${escapeHtml(t(locale, 'colNetProfit'))}</th>
            <th>${escapeHtml(t(locale, 'colMargin'))}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${escapeHtml(t(locale, 'rowRetail'))}</td>
            <td>${escapeHtml(formatMoney(summary.retailPrice, currency))}</td>
            <td>${escapeHtml(formatMoney(summary.atRetail.totalFees, currency))}</td>
            <td>${escapeHtml(formatMoney(summary.atRetail.netProfit, currency))}</td>
            <td>${escapeHtml(formatPct(summary.atRetail.marginPct))}</td>
          </tr>
          ${
            summary.atTarget
              ? `<tr>
                  <td>${escapeHtml(t(locale, 'rowTarget', { pct: formatInputNumber(product.targetMarginPct) }))}</td>
                  <td>${escapeHtml(formatMoney(summary.targetMarginPrice, currency))}</td>
                  <td>${escapeHtml(formatMoney(summary.atTarget.totalFees, currency))}</td>
                  <td>${escapeHtml(formatMoney(summary.atTarget.netProfit, currency))}</td>
                  <td>${escapeHtml(formatPct(summary.atTarget.marginPct))}</td>
                </tr>`
              : ''
          }
          <tr>
            <td>${escapeHtml(t(locale, 'breakEvenLabel'))}</td>
            <td>${escapeHtml(formatMoney(summary.breakEvenPrice, currency))}</td>
            <td>—</td>
            <td>${escapeHtml(formatMoney(0, currency))}</td>
            <td>0.0%</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function bind(root: HTMLElement): void {
  root.querySelector<HTMLSelectElement>('[data-action="locale"]')?.addEventListener('change', (e) => {
    const locale: Locale = (e.target as HTMLSelectElement).value === 'ru' ? 'ru' : 'en';
    setState({ ...state, locale }, root, false);
  });

  root.querySelector<HTMLSelectElement>('[data-action="currency"]')?.addEventListener('change', (e) => {
    const currency = (e.target as HTMLSelectElement).value as CurrencyCode;
    setState({ ...state, currency }, root, false);
  });

  root.querySelector('[data-action="print"]')?.addEventListener('click', () => window.print());

  root.querySelector('[data-action="undo"]')?.addEventListener('click', () => {
    const prev = undoStack.pop();
    if (!prev) return;
    status = null;
    setState(prev, root, false);
  });

  root.querySelector('[data-action="add-product"]')?.addEventListener('click', () => {
    const item = createBlankProduct(state.locale);
    setState({ ...state, activeProductId: item.id, products: [...state.products, item] }, root);
  });

  root.querySelector('[data-action="duplicate-product"]')?.addEventListener('click', () => {
    const current = activeProduct();
    const copy: ProductItem = {
      ...structuredClone(current),
      id: makeId('prod'),
      name: current.name + (state.locale === 'ru' ? ' (копия)' : ' (copy)'),
      materials: current.materials.map((m) => ({ ...m, id: makeId('mat') })),
    };
    status = { key: 'statusDuplicated', vars: { name: current.name } };
    setState({ ...state, activeProductId: copy.id, products: [...state.products, copy] }, root, true, true);
  });

  root.querySelector('[data-action="delete-product"]')?.addEventListener('click', () => {
    const current = activeProduct();
    if (!window.confirm(t(state.locale, 'confirmDeleteProduct', { name: current.name }))) return;
    const remaining = state.products.filter((p) => p.id !== current.id);
    const nextProducts = remaining.length > 0 ? remaining : [createBlankProduct(state.locale)];
    status = { key: 'statusDeleted', vars: { name: current.name } };
    setState(
      { ...state, activeProductId: nextProducts[0].id, products: nextProducts },
      root,
      true,
      true,
    );
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="select-product"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (!id || id === state.activeProductId) return;
      setState({ ...state, activeProductId: id }, root, false);
    });
  });

  root.querySelector('[data-action="load-sample"]')?.addEventListener('click', () => {
    if (!window.confirm(t(state.locale, 'confirmLoadSample'))) return;
    const samples = createSampleProducts(state.locale);
    status = { key: 'statusSamplesLoaded' };
    setState({ ...state, activeProductId: samples[0].id, products: samples }, root, true, true);
  });

  root.querySelector('[data-action="export-json"]')?.addEventListener('click', () => {
    download('handmade-pricing-backup.json', serializeState(state), 'application/json');
  });

  root.querySelector('[data-action="export-csv"]')?.addEventListener('click', () => {
    download('handmade-pricing-products.csv', exportProductsCsv(state.products), 'text/csv');
  });

  root.querySelector<HTMLInputElement>('[data-action="import-json"]')?.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const next = parseStateJson(await file.text());
      if (!window.confirm(t(state.locale, 'confirmImportJson'))) return;
      status = { key: 'statusImportedJson' };
      setState(next, root, true, true);
    } catch {
      window.alert(t(state.locale, 'errorInvalidJson'));
    }
  });

  root.querySelector<HTMLInputElement>('[data-action="import-csv"]')?.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const imported = importProductsCsv(await file.text());
      if (imported.length === 0) {
        window.alert(t(state.locale, 'errorInvalidCsv'));
        return;
      }
      status = { key: 'statusImportedCsv', vars: { count: imported.length } };
      setState(
        {
          ...state,
          activeProductId: imported[0].id,
          products: [...state.products, ...imported],
        },
        root,
        true,
        true,
      );
    } catch {
      window.alert(t(state.locale, 'errorInvalidCsv'));
    }
  });

  // Text fields (live update without full re-render)
  root.querySelectorAll<HTMLInputElement>('[data-field]').forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.field as 'name' | 'notes';
      mutateActiveProductLive(root, (p) => ({ ...p, [key]: input.value }));
    });
  });

  // Numeric fields (live update, accepts decimal commas & messy inputs)
  root.querySelectorAll<HTMLInputElement>('[data-num-field]').forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.numField as
        | 'laborMinutes'
        | 'hourlyRate'
        | 'overhead'
        | 'packaging'
        | 'shippingCost'
        | 'shippingCharged'
        | 'wholesaleMultiplier'
        | 'targetMarginPct';
      const max = key === 'targetMarginPct' ? 100 : undefined;
      const val = parseNumber(input.value, max);
      mutateActiveProductLive(root, (p) => ({ ...p, [key]: val }));
    });
  });

  // Fee fields
  root.querySelectorAll<HTMLInputElement>('[data-fee-field]').forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.feeField as 'listingFee' | 'transactionPct' | 'paymentPct' | 'paymentFixed';
      const max = key === 'transactionPct' || key === 'paymentPct' ? 100 : undefined;
      const val = parseNumber(input.value, max);
      mutateActiveProductLive(root, (p) => ({ ...p, fees: { ...p.fees, [key]: val } }));
    });
  });

  root.querySelector<HTMLSelectElement>('[data-action="offsite-ads"]')?.addEventListener('change', (e) => {
    const mode = (e.target as HTMLSelectElement).value as OffsiteAdsMode;
    mutateActiveProductLive(root, (p) => ({ ...p, fees: { ...p.fees, offsiteAdsMode: mode } }));
  });

  // Preset buttons
  root.querySelectorAll<HTMLButtonElement>('[data-action="preset"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset === 'custom' ? 'custom' : 'etsy';
      const id = activeProduct().id;
      const products = state.products.map((p) => {
        if (p.id !== id) return p;
        return preset === 'etsy'
          ? { ...p, marketplace: 'etsy' as const, fees: { ...ETSY_DEFAULT_FEES } }
          : { ...p, marketplace: 'custom' as const };
      });
      setState({ ...state, products }, root);
    });
  });

  root.querySelector('[data-action="reset-etsy"]')?.addEventListener('click', () => {
    const id = activeProduct().id;
    const products = state.products.map((p) =>
      p.id === id ? { ...p, marketplace: 'etsy' as const, fees: { ...ETSY_DEFAULT_FEES } } : p,
    );
    setState({ ...state, products }, root);
  });

  // Materials
  root.querySelector('[data-action="add-material"]')?.addEventListener('click', () => {
    const id = activeProduct().id;
    const products = state.products.map((p) =>
      p.id === id
        ? {
            ...p,
            materials: [
              ...p.materials,
              { id: makeId('mat'), name: '', packPrice: 0, packQty: 1, qtyUsed: 1 },
            ],
          }
        : p,
    );
    setState({ ...state, products }, root);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="remove-material"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const matId = btn.dataset.matId;
      const id = activeProduct().id;
      const products = state.products.map((p) =>
        p.id === id ? { ...p, materials: p.materials.filter((m) => m.id !== matId) } : p,
      );
      setState({ ...state, products }, root);
    });
  });

  root.querySelectorAll<HTMLInputElement>('[data-mat-field]').forEach((input) => {
    input.addEventListener('input', () => {
      const matId = input.dataset.matId;
      const field = input.dataset.matField as 'name' | 'packPrice' | 'packQty' | 'qtyUsed';
      mutateActiveProductLive(root, (p) => ({
        ...p,
        materials: p.materials.map((m) =>
          m.id === matId
            ? { ...m, [field]: field === 'name' ? input.value : parseNumber(input.value) }
            : m,
        ),
      }));
    });
  });
}

function applyStaticCopy(locale: Locale): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as MessageKey | undefined;
    if (key) node.textContent = t(locale, key);
  });
}

function supportLink(url: string, label: string, primary = false): string {
  const href = url.trim();
  if (!href) return '';
  return `<a class="btn${primary ? ' primary' : ''}" href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">${escapeHtml(label)}</a>`;
}

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
