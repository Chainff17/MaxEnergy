import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, monthNow, seed, validateEntry, validateState, type Entry } from '../src/domain';

test('demonstration is coherent and separated into five resource types', () => {
  const s = seed();
  assert.equal(validateState(s), true);
  assert.equal(s.units.length, 3);
  assert.equal(s.entries.length, 90);
  assert.equal(new Set(s.entries.map((e) => e.resource)).size, 5);
});
test('aggregation respects organizational unit, month and resource', () => {
  const s = seed();
  const month = monthNow();
  assert.equal(aggregate(s, month, 'all', 'electricidad').quantity, 18450);
  assert.equal(aggregate(s, month, 'u1', 'electricidad').quantity, 7380);
  assert.equal(aggregate(s, '2000-01', 'all', 'electricidad').quantity, 0);
  assert.equal(aggregate(s, month, 'all', 'electricidad').plan, 24000);
  assert.equal(aggregate(s, month, 'all', 'electricidad').percent, 76.875);
});
test('no plan is not interpreted as zero execution or compliant', () => {
  const s = seed();
  s.plans = [];
  assert.equal(aggregate(s, monthNow(), 'all', 'agua').percent, null);
});
test('entry rejects invalid dates, values, resources and unknown units', () => {
  const s = seed();
  const e = s.entries[0];
  for (const patch of [
    { quantity: 0 },
    { quantity: -1 },
    { quantity: Infinity },
    { cost: -1 },
    { cost: NaN },
    { unitId: 'unknown' },
    { date: '2026-02-30' },
    { date: 'not-date' },
    { reference: ' ' },
    { resource: 'toString' },
  ])
    assert.ok(validateEntry({ ...e, ...patch } as Entry, s.units));
  assert.equal(validateEntry(e, s.units), null);
});
test('restore validation fails safely for malformed input', () => {
  for (const value of [
    null,
    {},
    [],
    { units: [null], entries: [], plans: [], demo: true },
    { units: [{ id: 'a' }], entries: [], plans: [], demo: true },
  ])
    assert.equal(validateState(value), false);
  const s = seed();
  s.entries[0].resource = 'toString' as never;
  assert.equal(validateState(s), false);
});
test('restore rejects duplicate IDs, duplicate plan keys and broken references', () => {
  let s = seed();
  s.units.push(s.units[0]);
  assert.equal(validateState(s), false);
  s = seed();
  s.plans.push({ ...s.plans[0], id: 'different' });
  assert.equal(validateState(s), false);
  s = seed();
  s.entries[0].unitId = 'gone';
  assert.equal(validateState(s), false);
});
test('water quantities do not enter electricity figures', () => {
  const s = seed();
  const before = aggregate(s, monthNow(), 'all', 'electricidad').quantity;
  s.entries.push({
    ...s.entries.find((e) => e.resource === 'agua')!,
    id: 'extra-water',
    quantity: 99999,
  });
  assert.equal(aggregate(s, monthNow(), 'all', 'electricidad').quantity, before);
});
