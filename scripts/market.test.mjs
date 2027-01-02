import assert from 'node:assert/strict';
import test from 'node:test';
import { dayQuotes, daysOld, deliveryDay, fetchMarket, marketDate } from './lib/market.mjs';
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

test('falls back to the newest complete day, also across the weekly files', async () => {
  const week = (start, filled) => ({ series: Array.from({ length: 672 }, (_, i) => [Date.parse(start) + i * 900000, i < filled ? i : null]) });
  const files = { 1: week('2026-12-20T23:00Z', 672), 2: week('2026-12-27T23:00Z', 0) };
  const starts = [Date.parse('2026-12-20T23:00Z'), Date.parse('2026-12-27T23:00Z')];
  const load = async (url) => (url.endsWith('index_quarterhour.json') ? { timestamps: starts } : files[starts.findIndex((s) => url.includes(s)) + 1]);
  const day = await fetchMarket({ series: 257 }, new Date('2026-12-28T10:00Z'), load);
  assert.equal(day.date, '2026-12-27');
  assert.equal(day.prices.length, 96);
  assert.equal(daysOld(day.date, new Date('2026-12-31T23:30Z')), 5);
  files[1] = week('2026-12-20T23:00Z', 0);
  await assert.rejects(fetchMarket({ series: 257 }, new Date('2026-12-28T10:00Z'), load), /2026-12-28/);
});

test('the night after the spring clock change does not skip the short Sunday', async () => {
  const start = Date.parse('2027-03-21T23:00Z');
  const series = Array.from({ length: 668 }, (_, i) => [start + i * 900000, i]);
  const load = async (url) => (url.endsWith('index_quarterhour.json') ? { timestamps: [start] } : { series });
  const day = await fetchMarket({ series: 257 }, new Date('2027-03-28T22:07Z'), load);
  assert.equal(day.date, '2027-03-28');
  assert.equal(day.prices.length, 92);
});

test('every header layout draws the same day', () => {
  const market = deliveryDay('2026-12-13', quotes('2026-12-12T23:00Z', 96));
  for (const layout of ['desktop', 'middle', 'narrow']) {
    assert.match(hero({ ...profile, market: { ...profile.market, ...market } }, layout), /13 Dec 2026/);
  }
});
