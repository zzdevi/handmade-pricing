import { beforeAll, describe, expect, it } from 'vitest';
import { loadLocale } from '../src/i18n';
import { LANGUAGES } from '../src/languages';
import { createBlankProduct, createInitialState } from '../src/sample';
import { parseStateJson, serializeState } from '../src/storage';

beforeAll(() => loadLocale('ru'));

describe('languages', () => {
  it('loads saved lists with every known language and keeps the data', () => {
    const initial = createInitialState('en');
    for (const { code } of LANGUAGES) {
      const saved = { ...initial, locale: code };
      expect(parseStateJson(serializeState(saved))).toEqual(saved);
    }
    expect(() => parseStateJson(JSON.stringify({ ...initial, locale: 'xx' }))).toThrow();
  });

  it('uses imperial samples in English and metric ones elsewhere', () => {
    expect(createInitialState('en').products[0]).toMatchObject({ name: 'Soy Scented Candle (8 oz)' });
    expect(createInitialState('en').products[0].materials[0].packQty).toBe(80);
    expect(createInitialState('ru').products[0]).toMatchObject({ name: 'Соевая свеча 200 мл' });
    for (const code of ['ru', 'de', 'ja'] as const) {
      expect(createInitialState(code).products[0].materials[0].packQty).toBe(1000);
    }
    expect(createBlankProduct('ru').name).toBe('Новое изделие');
  });
});
