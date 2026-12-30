import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/sample';
import { exportProductsCsv, importProductsCsv, parseStateJson, serializeState } from '../src/storage';

describe('storage serialization', () => {
  it('round-trips JSON state and rejects invalid JSON', () => {
    const initial = createInitialState('en');
    const raw = serializeState(initial);
    const parsed = parseStateJson(raw);
    expect(parsed).toEqual(initial);

    expect(() => parseStateJson('{broken')).toThrow();
    expect(() => parseStateJson('{"version":2}')).toThrow();
    expect(() => parseStateJson('{"version":1,"products":[]}')).toThrow();
  });

  it('round-trips CSV export/import including quotes and semicolons', () => {
    const initial = createInitialState('en');
    initial.products[0].name = 'Candle, "Amber"';
    const csv = exportProductsCsv(initial.products);
    const imported = importProductsCsv(csv);
    expect(imported.length).toBe(initial.products.length);
    expect(imported[0].name).toBe('Candle, "Amber"');
    expect(imported[0].laborMinutes).toBe(initial.products[0].laborMinutes);

    const semiCsv = 'name;materials_cost;labor_minutes;hourly_rate\nBracelet;3,50;15;20';
    const semi = importProductsCsv(semiCsv);
    expect(semi.length).toBe(1);
    expect(semi[0].materials[0].packPrice).toBe(3.5);

    expect(() => importProductsCsv('title,price\nFoo,10')).toThrow();
  });
});
