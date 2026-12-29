// Sample questions and the chart each should give. Run with tests/run.sh
import { init, by, N } from '../site/js/data.js';
import { prepare, read } from '../site/js/search.js';
import { encode, decode } from '../site/js/link.js';

init(JSON.parse(readFile('site/data/index.json')));
prepare();
const NOW = 2026;
let bad = 0, ran = 0;
const same = (label, got, want) => {
  ran++;
  if (JSON.stringify(got) != JSON.stringify(want)) { bad++; print(`FAIL ${label}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`); }
};

// question, indicator, places, view, then any other settings that matter
const CASES = [
  // plain topics
  ['coal use in India since 1990', 'coal_consumption', 'IND', 'line', { from: 1990 }],
  ['CO2 per person in India, China and USA since 1950', 'co2_per_capita', 'IND CHN USA', 'line', { from: 1950 }],
  ['co2 emissions of germany', 'co2', 'DEU', 'line'],
  ['life expectancy in Japan', 'life_expectancy', 'JPN', 'line'],
  ['how long do people live in Nigeria', 'life_expectancy', 'NGA', 'line'],
  ['Child deaths in South Asia', 'child_mortality', 'IND PAK BGD LKA NPL BTN', 'line'],
  ['infant mortality in Niger', 'child_mortality', 'NER', 'line'],
  ['maternal deaths in Ethiopia', 'maternal_mortality', 'ETH', 'line'],
  ['hunger in Africa', 'undernourishment', 'AFRX', 'line'],
  ['births per woman in South Korea', 'fertility_rate', 'KOR', 'line'],
  ['polio vaccination in Pakistan', 'polio_vaccination', 'PAK', 'line'],
  ['literacy in Bangladesh', 'literacy_rate', 'BGD', 'line'],
  ['population of Indonesia', 'population', 'IDN', 'line'],
  ['gdp per person in Poland', 'gdp_per_capita', 'POL', 'line'],
  ['military spending of Russia', 'military_spending', 'RUS', 'line'],
  ['military spending as a share of gdp in Israel', 'military_spending_share', 'ISR', 'line'],
  ['forest cover in Brazil', 'forest_share', 'BRA', 'line'],
  ['urban population share in China', 'urban_share', 'CHN', 'line'],
  ['oil production in Saudi Arabia', 'oil_production', 'SAU', 'line'],
  ['share of electricity from nuclear in France', 'nuclear_share_elec', 'FRA', 'line'],
  ['Renewables in the G7', 'renewables_share_elec', 'USA GBR FRA DEU ITA JPN CAN', 'line'],
  ['methane emissions in Australia', 'methane', 'AUS', 'line'],
  ['wind power in the UK', 'wind_electricity', 'GBR', 'line'],
  ['co2 in us', 'co2', 'USA', 'line'],
  ['tell us about coal in Poland', 'coal_consumption', 'POL', 'line'],
  // rankings, maps, two topics
  ['Top 10 countries by solar power', 'solar_electricity', '', 'rank', { n: 10, asc: false }],
  ['which country has the most people', 'population', '', 'rank', { asc: false }],
  ['poorest countries', 'gdp_per_capita', '', 'rank', { asc: true }],
  ['happiest countries', 'happiness', '', 'rank', { asc: false }],
  ['Lowest corruption', 'corruption_index', '', 'rank', { asc: false }],
  ['most corrupt countries', 'corruption_index', '', 'rank', { asc: true }],
  ['top 5 countries by co2 since 1990', 'co2', '', 'rank', { n: 5, y: null }],
  ['Map of coal share of electricity', 'coal_share_elec', '', 'map'],
  ['Life expectancy vs income', 'life_expectancy', '', 'scatter', { m2: 'gdp_per_capita' }],
  // years
  ['co2 emissions in India and China in 2010', 'co2', 'IND CHN', 'rank', { y: 2010, only: true }],
  ['life expectancy in India in 1975', 'life_expectancy', 'IND', 'rank', { y: 1975, only: false }],
  ['co2 per person in 2000', 'co2_per_capita', '', 'map', { y: 2000 }],
  ['world population in 1950', 'population', 'WRL', 'line', { to: 1950 }],
  ['coal use in India between 1990 and 2010', 'coal_consumption', 'IND', 'line', { from: 1990, to: 2010 }],
  ['coal use in India 1990-2010', 'coal_consumption', 'IND', 'line', { from: 1990, to: 2010 }],
  ['co2 in the UK until 1950', 'co2', 'GBR', 'line', { from: null, to: 1950 }],
  ['gdp per person in China from 1980 to today', 'gdp_per_capita', 'CHN', 'line', { from: 1980, to: null }],
  ['solar in Germany over the last 10 years', 'solar_electricity', 'DEU', 'line', { from: 2016 }],
  ['oil consumption in the US in the 1970s', 'oil_consumption', 'USA', 'line', { from: 1970, to: 1979 }],
  ['top 10 countries by population in 1900', 'population', '', 'rank', { n: 10, y: 1900 }],
  // typos
  ['electrcity in india', 'electricity_generation', 'IND', 'line', { fixed: [['electrcity', 'electricity']] }],
  ['popluation of nigera', 'population', 'NGA', 'line'],
  ['life expectency in gernany', 'life_expectancy', 'DEU', 'line'],
  ['co2 emmisions in austrlia', 'co2', 'AUS', 'line'],
  ['litracy rate in pakstan', 'literacy_rate', 'PAK', 'line'],
  ['higest corruption', 'corruption_index', '', 'rank', { asc: true }],
  ['renewabel energy in spain', 'renewables_share_energy', 'ESP', 'line'],
  // topics we don't have should say so, not show something unrelated
  ['unemployment rate in Spain', null, 'ESP', 'line'],
  ['inflation in Argentina', null, 'ARG', 'line'],
  ['crime rate in Mexico', null, 'MEX', 'line'],
  ['internet users in Kenya', null, 'KEN', 'line'],
  ['oil price in India', 'oil_consumption', 'IND', 'line', { unknown: ['price'] }],
];
for (const [q, m, c, v, more = {}] of CASES) {
  const r = read(q, NOW), pick = o => ({ m: o.m, c: Array.isArray(o.c) ? o.c.join(' ') : o.c, v: o.v, ...Object.fromEntries(Object.keys(more).map(k => [k, o[k]])) });
  same(q, pick(r), { m, c, v, ...more });
}

// Correctly spelled questions must never be "corrected".
for (const [q] of CASES.slice(0, 45)) same('no correction: ' + q, read(q, NOW).fixed, []);

// Real words that sit one letter away from a topic or country.
const REAL = 'live tall iron snow meat rice wheat christian president laws forecast fast slow worse asian main'.split(' ');
for (const w of REAL) same('left alone: ' + w, read(w, NOW).fixed, []);

// A link has to bring back every setting that affects the chart.
const base = { m: 'co2', m2: null, c: ['IND', 'WRL'], from: 1950, to: 2010, y: 1999, n: 10, asc: true, only: true };
const KEEP = { line: ['from', 'to'], table: ['from', 'to'], map: ['y'], rank: ['y', 'n', 'asc', 'only'], scatter: ['y', 'm2'] };
for (const v in KEEP) {
  const s = { ...base, v, m2: v == 'scatter' ? 'hdi' : null }, d = decode(encode(s), by, N);
  for (const k of ['m', 'c', 'v', ...KEEP[v]]) same(`link keeps ${k} in ${v}`, d[k], s[k]);
}
same('old link', (({ m, c, v, from, to }) => ({ m, c, v, from, to }))(decode('co2-per-capita--ind-chn--line--1950-2000', by, N)), { m: 'co2_per_capita', c: ['IND', 'CHN'], v: 'line', from: 1950, to: 2000 });
same('bad link', decode('m=constructor&c=IND', by, N), null);

print(`${ran - bad} of ${ran} checks passed (${CASES.length} questions)`);
if (bad) throw Error('tests failed');
