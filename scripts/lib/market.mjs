const timeZone = 'Europe/Warsaw';
const day = new Intl.DateTimeFormat('sv-SE', { timeZone });
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone, hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

export function marketDate(now) {
  return day.format(now);
}

export function deliveryDay(date, { unix_seconds: starts, price: prices, unit }) {
  if (unit?.replaceAll(' ', '') !== 'EUR/MWh' || !Array.isArray(prices) ||
      !Array.isArray(starts) || starts.length !== prices.length ||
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

export async function fetchMarket(config) {
  const date = marketDate(new Date());
  const url = `https://api.energy-charts.info/price?bzn=${config.zone}&start=${date}&end=${date}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Blizzeq-profile/1.0 (+https://github.com/Blizzeq/Blizzeq)' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Energy-Charts ${date}: HTTP ${response.status}`);
  const data = await response.json();
  if (!data.license_info?.includes(config.license) || !data.license_info.includes(config.source)) {
    throw new Error('Energy-Charts attribution changed; review the source and license before publishing');
  }
  return { ...config, url, ...deliveryDay(date, data) };
}
