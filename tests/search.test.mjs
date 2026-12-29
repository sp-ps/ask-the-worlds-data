// Sample questions and the chart each should give. Run with tests/run.sh
import { init } from '../site/js/data.js';
import { prepare, read } from '../site/js/search.js';

init(JSON.parse(readFile('site/data/index.json')));
prepare();
const NOW = 2026;
let bad = 0, ran = 0;
const same = (label, got, want) => {
  ran++;
  if (JSON.stringify(got) != JSON.stringify(want)) { bad++; print(`FAIL ${label}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`); }
};

// question, pinned topic (null means their search is used), places, view, then any other settings that matter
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
  ['Life expectancy vs income', 'life_expectancy', '', 'scatter', { pin2: 'gdp_per_capita' }],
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
  // anything more specific goes to their search, with the right words
  ['unemployment rate in Spain', null, 'ESP', 'line', { topic: 'unemployment rate' }],
  ['youth unemployment in Spain since 2000', null, 'ESP', 'line', { topic: 'youth unemployment', from: 2000 }],
  ['inflation in Argentina', null, 'ARG', 'line', { topic: 'inflation' }],
  ['internet users in Kenya', null, 'KEN', 'line', { topic: 'internet users' }],
  ['oil price in India', null, 'IND', 'line', { topic: 'oil price' }],
  ['co2 from transport in Germany', null, 'DEU', 'line', { topic: 'co2 from transport' }],
  ['life expectancy of women in Japan', null, 'JPN', 'line', { topic: 'life expectancy of women' }],
  ['population growth in Nigeria', null, 'NGA', 'line', { topic: 'population growth' }],
  ['top 10 countries by meat consumption in 2010', null, '', 'rank', { topic: 'meat consumption', y: 2010, n: 10 }],
  ['which country has the most nuclear weapons', null, '', 'rank', { topic: 'nuclear weapons' }],
  ['map of obesity', null, '', 'map', { topic: 'obesity' }],
  ['smoking men vs women in China', null, 'CHN', 'line', { topic: 'smoking men vs women' }],
  ['suicide rate vs happiness', null, '', 'scatter', { topic: 'suicide rate', pin2: 'happiness' }],
  ['India', null, 'IND', 'line', { topic: '' }],
];
for (const [q, m, c, v, more = {}] of CASES) {
  const r = read(q, NOW), pick = o => ({ m: 'pin' in o ? o.pin : o.m, c: Array.isArray(o.c) ? o.c.join(' ') : o.c, v: o.v, ...Object.fromEntries(Object.keys(more).map(k => [k, o[k]])) });
  same(q, pick(r), { m, c, v, ...more });
}

const TYPOS = /electrcity|popluation|expectency|emmisions|litracy|higest|renewabel/;
// Correctly spelled questions must never be "corrected".
for (const [q] of CASES.filter(x => !TYPOS.test(x[0]))) same('no correction: ' + q, read(q, NOW).fixed, []);

// Real words that sit one letter away from a topic or country.
const REAL = 'live tall iron snow meat rice wheat christian president laws forecast fast slow worse asian main'.split(' ');
for (const w of REAL) same('left alone: ' + w, read(w, NOW).fixed, []);

print(`${ran - bad} of ${ran} question checks passed (${CASES.length} questions)`);
if (bad) throw Error('tests failed');
