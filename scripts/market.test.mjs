import assert from 'node:assert/strict';
import test from 'node:test';
import { dayQuotes, deliveryDay, marketDate } from './lib/market.mjs';
import { hero } from './cards/hero.mjs';
import profile from '../data/profile.json' with { type: 'json' };

function quotes(midnight, count) {
  const start = Date.parse(midnight) / 1000;
  return {
    unix_seconds: Array.from({ length: count }, (_, i) => start + i * 900),
    price: Array(count).fill(50),
  };
}

test('the delivery day changes at Warsaw midnight, not UTC midnight', () => {
  assert.equal(marketDate(new Date('2026-12-12T22:59:59Z')), '2026-12-12');
  assert.equal(marketDate(new Date('2026-12-12T23:00:00Z')), '2026-12-13');
  assert.equal(marketDate(new Date('2026-07-07T22:00:00Z')), '2026-07-08');
});

test('spring skips 02:00 and autumn distinguishes both quarters labelled 02:15', () => {
  const spring = deliveryDay('2026-03-29', quotes('2026-03-28T23:00Z', 92));
  assert.match(spring.times[8], /^03:00/);
  const data = quotes('2026-10-24T22:00Z', 100);
  data.price[9] = -12.34;
  data.price[13] = 678.91;
  const autumn = deliveryDay('2026-10-25', data);
  const svg = hero({ ...profile, market: { ...profile.market, ...autumn } }, 'narrow');
  assert.match(svg, /02:15 CEST low/);
  assert.match(svg, /02:15 CET high/);
  assert.match(svg, /−12\.34/);
  assert.match(svg, /678\.91/);
});

test('a quarter-hour peak and the last delivery interval are not rounded to hours', () => {
  const data = quotes('2026-12-12T23:00Z', 96);
  data.price[65] = 477.11;
  data.price[95] = 0;
  const market = deliveryDay('2026-12-13', data);
  const svg = hero({ ...profile, market: { ...profile.market, ...market } });
  assert.match(svg, /16:15 high/);
  assert.match(svg, /23:45 low/);
  assert.equal(svg.match(/id="prices" d="([^"]+)"/)[1].split('H').length - 1, 96);
});

test('rejects incomplete, shifted or duplicate data', () => {
  const date = '2026-12-13';
  const data = quotes('2026-12-12T23:00Z', 96);
  assert.throws(() => deliveryDay(date, quotes('2026-12-12T23:00Z', 92)), /complete Warsaw/);
  assert.throws(() => deliveryDay('2026-12-14', data), /complete Warsaw/);
  assert.throws(() => deliveryDay(date, { ...data, price: data.price.with(3, null) }), /invalid/);
  data.unix_seconds[42] = data.unix_seconds[41];
  assert.throws(() => deliveryDay(date, data), /sequence/);
});

test('picks one Warsaw day from a weekly file and rejects unpublished prices', () => {
  const start = Date.parse('2026-12-27T23:00Z');
  // Two published days followed by one that SMARD has not filled in yet.
  const series = Array.from({ length: 288 }, (_, i) => [start + i * 900000, i < 192 ? i : null]);
  const market = deliveryDay('2026-12-29', dayQuotes('2026-12-29', series));
  assert.equal(market.prices[0], 96);
  assert.equal(market.prices.at(-1), 191);
  assert.throws(() => deliveryDay('2026-12-30', dayQuotes('2026-12-30', series)), /invalid/);
});
