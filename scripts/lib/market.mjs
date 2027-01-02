const timeZone = 'Europe/Warsaw';
const day = new Intl.DateTimeFormat('sv-SE', { timeZone });
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone, hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

export function marketDate(now) {
  return day.format(now);
}

export function deliveryDay(date, { unix_seconds: starts, price: prices }) {
  if (!Array.isArray(prices) || !Array.isArray(starts) || starts.length !== prices.length ||
      ![92, 96, 100].includes(prices.length) || !prices.every(Number.isFinite)) {
    throw new Error(`Incomplete or invalid PL day-ahead prices for ${date}`);
  }
  // Warsaw days contain 23, 24 or 25 hours. Check both local endpoints and
  // every UTC interval so a missing or repeated quote cannot shift the chart.
  if (starts[0] % 900 !== 0 ||
      !starts.every((s, i) => Number.isSafeInteger(s) && s === starts[0] + i * 900)) {
    throw new Error(`Invalid quarter-hour sequence for ${date}`);
  }
  const times = starts.map(s => clock.format(s * 1000));
  if (marketDate(starts[0] * 1000) !== date || !times[0].startsWith('00:00') ||
      marketDate(starts.at(-1) * 1000) !== date || !times.at(-1).startsWith('23:45')) {
    throw new Error(`Expected a complete Warsaw delivery day for ${date}`);
  }
  const zones = [...new Set(times.map(t => t.slice(6)))];
  return {
    date, prices, timeZone: zones.join('/'),
    times: zones.length === 1 ? times.map(t => t.slice(0, 5)) : times,
  };
}

/** Pick one Warsaw day from a SMARD weekly file of [milliseconds, price] pairs. */
export function dayQuotes(date, series) {
  const rows = series.filter(([ms]) => marketDate(ms) === date);
  return { unix_seconds: rows.map(([ms]) => ms / 1000), price: rows.map(([, price]) => price) };
}

async function getJson(url, attempts = 4) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Blizzeq-profile/1.0 (+https://github.com/Blizzeq/Blizzeq)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      if (attempt === attempts) throw new Error(`${url}: ${err.message}`, { cause: err });
      console.warn(`· market: attempt ${attempt} failed (${err.message}), retrying`);
      await new Promise(resolve => setTimeout(resolve, attempt * 5000));
    }
  }
}

/**
 * Today's prices, or the newest complete day of the last week when today's are
 * not out yet. The chart prints its own date, so an older day is never passed
 * off as today, and a late publication cannot hold back a new project.
 */
export async function fetchMarket(config, now = new Date(), load = getJson) {
  // SMARD lists every bidding zone's price series under the DE region.
  const base = `https://www.smard.de/app/chart_data/${config.series}/DE`;
  const { timestamps } = await load(`${base}/index_quarterhour.json`);
  const weeks = new Map();
  const today = Date.parse(marketDate(now));
  let newest;
  for (let back = 0; back < 7; back++) {
    // Calendar dates, because a day in spring has 23 hours.
    const date = new Date(today - back * 86400000).toISOString().slice(0, 10);
    // Files are weekly and named after the millisecond their week starts.
    const week = timestamps.findLast(ms => marketDate(ms) <= date);
    if (!weeks.has(week)) {
      weeks.set(week, (await load(`${base}/${config.series}_DE_quarterhour_${week}.json`)).series);
    }
    try {
      return deliveryDay(date, dayQuotes(date, weeks.get(week)));
    } catch (err) {
      console.warn(`· market: ${err.message}`);
      newest ??= err;
    }
  }
  throw newest;
}

/** Whole days between the delivery day on the chart and today in Warsaw. */
export function daysOld(date, now = new Date()) {
  return Math.round((Date.parse(marketDate(now)) - Date.parse(date)) / 86400000);
}
