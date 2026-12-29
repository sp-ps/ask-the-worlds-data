// Turns a typed question into places, years, a kind of view and a topic.
// No page or network access here, so tests can run it directly.
import { N, CHARTS, agg } from './data.js';

const NICK = {usa:'USA','u s':'USA','united states of america':'USA',america:'USA',american:'USA',uk:'GBR',britain:'GBR',british:'GBR',england:'GBR',african:'AFRX',asian:'ASIX',european:'EURX',uae:'ARE',emirates:'ARE',eu:'EUUX','european union':'EUUX',bharat:'IND',indian:'IND',chinese:'CHN',german:'DEU',french:'FRA',japanese:'JPN',russian:'RUS',pakistani:'PAK',brazilian:'BRA',holland:'NLD',korea:'KOR',turkiye:'TUR',burma:'MMR','ivory coast':'CIV',congo:'COD','czech republic':'CZE',world:'WRL',global:'WRL',globally:'WRL'};
const GROUP = {g7:'USA GBR FRA DEU ITA JPN CAN','south asia':'IND PAK BGD LKA NPL BTN',brics:'BRA RUS IND CHN ZAF',nordic:'SWE NOR DNK FIN ISL',nordics:'SWE NOR DNK FIN ISL',scandinavia:'SWE NOR DNK','southeast asia':'IDN VNM THA PHL MYS SGP',gulf:'SAU ARE QAT KWT OMN BHR','rich countries':'HICX','rich and poor':'HICX LICX','poor countries':'LICX',continents:'ASIX AFRX EURX NAMX SAMX OCEX','income groups':'HICX UMCX LMCX LICX'};

// Everyday topics fixed to the chart that answers them best. Anything more specific
// ("co2 from transport") goes to Our World in Data's own search instead.
const mix = (metric, source) => `electricity-mix?frequency=annual&metric=${metric}&source=${source}`;
const fuel = (f, metric) => `fossil-fuels?fuel=${f}&metric=${metric}&per_capita=total`;
export const PINS = {
  co2: ['annual-co2-emissions-per-country', 'Annual CO2 emissions'],
  co2_per_capita: ['co-emissions-per-capita', 'CO2 emissions per capita'],
  total_ghg: ['total-ghg-emissions', 'Greenhouse gas emissions'],
  ghg_per_capita: ['per-capita-ghg-emissions', 'Greenhouse gas emissions per capita'],
  methane: ['methane-emissions', 'Methane emissions'],
  methane_per_capita: ['per-capita-methane-emissions', 'Methane emissions per capita'],
  share_global_cumulative_co2: ['share-of-cumulative-co2', 'Share of global cumulative CO2 emissions'],
  cumulative_co2: ['cumulative-co-emissions', 'Cumulative CO2 emissions'],
  life_expectancy: ['life-expectancy', 'Life expectancy'],
  child_mortality: ['child-mortality', 'Child mortality rate'],
  fertility_rate: ['children-born-per-woman', 'Fertility rate, births per woman'],
  maternal_mortality: ['maternal-mortality-ratio-who-gho', 'Maternal mortality ratio deaths'],
  undernourishment: ['prevalence-of-undernourishment', 'Share of people undernourished'],
  polio_vaccination: ['polio-vaccine-coverage-of-one-year-olds', 'Share vaccinated against polio'],
  happiness: ['happiness-cantril-ladder', 'Life satisfaction'],
  corruption_index: ['ti-corruption-perception-index', 'Corruption Perceptions Index'],
  military_spending: ['military-spending-sipri', 'Military spending'],
  military_spending_share: ['military-spending-as-a-share-of-gdp-sipri', 'Military spending as a share of GDP'],
  literacy_rate: ['cross-country-literacy-rates', 'Literacy rate share'],
  hdi: ['human-development-index', 'Human Development Index'],
  urban_share: ['share-of-population-urban', 'Share of people population living in urban areas cities'],
  forest_share: ['forest-area-as-share-of-land-area', 'Share of land covered by forest area cover'],
  population: ['population', 'Population'],
  gdp: ['gdp-worldbank', 'Gross domestic product GDP'],
  gdp_per_capita: ['gdp-per-capita-worldbank', 'GDP per capita'],
  electricity_generation: [mix('generation', 'total'), 'Electricity generation'],
  per_capita_electricity: [mix('per_capita', 'total'), 'Electricity generation per person'],
  primary_energy_consumption: ['energy-mix?metric=total&source=total', 'Primary energy consumption'],
  energy_per_capita: ['energy-mix?metric=per_capita&source=total', 'Primary energy consumption per person'],
  renewables_share_energy: ['energy-mix?metric=share&source=renewables', 'Share of primary energy from renewables'],
  fossil_share_energy: ['energy-mix?metric=share&source=fossil_fuels', 'Share of primary energy from fossil fuels'],
  coal_consumption: [fuel('coal', 'consumption'), 'Coal consumption'], coal_production: [fuel('coal', 'production'), 'Coal production'],
  oil_consumption: [fuel('oil', 'consumption'), 'Oil consumption'], oil_production: [fuel('oil', 'production'), 'Oil production'],
  gas_consumption: [fuel('gas', 'consumption'), 'Gas consumption'], gas_production: [fuel('gas', 'production'), 'Gas production'],
};
for (const [key, source, name] of [['solar', 'solar', 'solar'], ['wind', 'wind', 'wind'], ['nuclear', 'nuclear', 'nuclear'], ['hydro', 'hydro', 'hydropower hydro'], ['coal', 'coal', 'coal'], ['gas', 'gas', 'gas'], ['renewables', 'renewables', 'renewables renewable'], ['fossil', 'fossil', 'fossil fuels']]) {
  PINS[key + '_electricity'] = [mix('generation', source), `Electricity power generation from ${name}`];
  PINS[key + '_share_elec'] = [mix('share_of_generation', source), `Share of electricity power generation from ${name}`];
}
const PIN = Object.entries(PINS).map(([id, [chart, t]]) => ({ id, chart, t, share: /share/i.test(t), each: /per (capita|person)/.test(t), sum: /cumulative/i.test(t) }));

// Everyday words and the pinned topics they point to, with a weight.
const HINT = [
  [/\b(co2|carbon|emissions?|pollut\w*|emit\w*)\b/, {co2:5,co2_per_capita:4.6}],
  [/\bgreenhouse|ghg\b/, {total_ghg:9,ghg_per_capita:8}],
  [/\bmethane\b/, {methane:8,methane_per_capita:7}],
  [/\b(blame|responsib\w*|historical(ly)?)\b/, {share_global_cumulative_co2:9,cumulative_co2:6}],
  [/\b(life ?span|life expectancy|live longe\w*|how long .*live|longevity)\b/, {life_expectancy:12}],
  [/\b(child|infant|baby|babies|kids?|children) (death|mortal|die|dying)\w*/, {child_mortality:12}],
  [/\b(fertility|births?|birth rate|babies|children per woman)\b/, {fertility_rate:7}],
  [/\b(maternal|childbirth|mothers?)\b/, {maternal_mortality:9}],
  [/\b(hung\w+|malnutrition|undernourish\w*|starv\w+)\b/, {undernourishment:9}],
  [/\b(vaccin\w*|immuni[sz]\w*)\b/, {polio_vaccination:1}],
  [/\bpolio\b/, {polio_vaccination:5}],
  [/\b(gdp|econom\w*)\b/, {gdp:5,gdp_per_capita:5.5}],
  [/\b(rich\w*|poor\w*|incomes?|wealth\w*|prosper\w*|money)\b/, {gdp_per_capita:8}],
  [/\b(population|how many people|most people|fewest people|populous)\b/, {population:9}],
  [/\b((un)?happ[iy]\w*|life satisfaction)\b/, {happiness:10}],
  [/\b(corrupt\w*)\b/, {corruption_index:10}],
  [/\b(military|army|defen[cs]e|weapons?)\b/, {military_spending:7,military_spending_share:6.5}],
  [/\b(litera\w+|read and write|education|educated)\b/, {literacy_rate:9}],
  [/\b(hdi|human development|developed|development)\b/, {hdi:9}],
  [/\burban\w*\b/, {urban_share:9}],
  [/\b(forests?|trees?|deforest\w*)\b/, {forest_share:9}],
  [/\b(electricity|power)\b/, {electricity_generation:5,per_capita_electricity:4.5}],
  [/\b(energy)\b/, {primary_energy_consumption:5,energy_per_capita:4.5}],
  [/\b(renewables?|clean|green)\b/, {renewables_share_elec:7,renewables_electricity:6,renewables_share_energy:6}],
  [/\bsolar\b/, {solar_electricity:7,solar_share_elec:6.8}],
  [/\bwind\b/, {wind_electricity:7,wind_share_elec:6.8}],
  [/\bnuclear\b/, {nuclear_electricity:7,nuclear_share_elec:6.8}],
  [/\b(hydro\w*|dams?)\b/, {hydro_electricity:7,hydro_share_elec:6.8}],
  [/\bcoal\b/, {coal_consumption:7,coal_production:4,coal_share_elec:4}],
  [/\b(oil|petrol\w*)\b/, {oil_consumption:7,oil_production:4}],
  [/\bgas\b/, {gas_consumption:5,gas_production:3}],
  [/\bfossil\b/, {fossil_share_energy:7,fossil_electricity:3}],
];

const list = s => s.split(' ');
// Words that say nothing about the topic.
export const FILL = new Set(list('the a an us of in on for to and or by is are was were has have had how what which who where why show me give chart graph plot data about from since between over time country countries most top highest lowest least largest biggest vs versus compare compared with does do did much many it its per annual total trend trends last years year than use used using map ranking rank all after before until till now today present onwards onward around during up through recent recently decade decades past fewest smallest richest poorest worst best happiest unhappiest cleanest dirtiest against relationship ever each'));
// Words that add nothing to a topic, so a pinned chart still answers the question.
const NEUTRAL = new Set(list('chat like make makes made main mean means good bad help please tell want need line list name some other others person head average capita number numbers amount level levels comparison high low higher lower big small long longer same first current latest place places region regions share percent percentage proportion rate rates annual total people live lives living die died dying index present part parts there their they this that these those will would could should been being only also just very really about into than then them trends used usage country national value values figure figures statistics stats'));
// Everyday words that must not be "corrected" into a topic or a country.
const COMMON = new Set(list('both every difference different changed changing grow grows growing growth increase decrease rise fall next new old young world output mining lived alive dead tall fast faster slow slower slowest fastest worse better improve improved improving progress early late health food more less many cost costs price prices worker workers school schools water house houses housing crime tourism tourists internet phone phones cars jobs wage wages inflation unemployment snow rain rainfall iron steel gold meat rice wheat corn milk fish christian muslim religion religious president government laws law forecast tax taxes debt war wars marriage divorce smoking alcohol obesity cancer malaria covid suicide murder inequality poverty refugees migration immigration democracy sport sports football university universities men women boys girls male female'));
// Topic words in the hints above, spelled out so typos can be matched to them.
const TOPIC = list('spending carbon emission emissions pollution greenhouse methane warming climate temperature historical responsible lifespan expectancy longevity child infant babies children deaths mortality fertility births maternal childbirth mothers hunger hungry malnutrition undernourished undernourishment starvation vaccine vaccines vaccinated vaccination immunization polio economy economic income incomes wealth population happiness happy satisfaction corruption corrupt military defence defense weapons literacy literate education development developed cities urban forest forests trees deforestation electricity power energy renewable renewables solar wind nuclear hydropower hydroelectric coal petroleum fossil consumption production capita');
export const plain = s => s.toLowerCase().replace(/₂/g, '2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const stem = w => w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/s$/, '') : w;

export const placeCode = new Map();
let placeNames = [], known = new Set(), fixes = [];

export function prepare() {
  placeCode.clear();
  for (const c in N) placeCode.set(plain(N[c]), c);
  for (const k in NICK) placeCode.set(k, NICK[k]);
  placeNames = [...placeCode].sort((a, b) => b[0].length - a[0].length);
  const titles = [...CHARTS.map(c => c[1]), ...PIN.map(p => p.t)].flatMap(x => plain(x).split(' '));
  for (const p of PIN) p.w = new Set(plain(p.t).split(' ').filter(w => !FILL.has(w)).map(stem));
  const names = [...placeCode.keys(), ...Object.keys(GROUP)].flatMap(list);
  fixes = [...new Set([...TOPIC, ...names, ...FILL])].filter(w => w.length > 3 && !/\d/.test(w));
  known = new Set([...fixes, ...titles, ...names, ...FILL, ...NEUTRAL, ...COMMON]);
}

const isKnown = w => known.has(w) || known.has(stem(w)) || HINT.some(([r]) => r.test(w));

// Edits needed to turn a into b, counting a swap of neighbours as one.
function distance(a, b) {
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] != b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    two = one; one = row;
  }
  return one[b.length];
}

function correct(w) {
  if (w.length < 4 || /\d/.test(w)) return null;
  const max = w.length < 8 ? 1 : 2;
  let best = null, score = max + 1;
  for (const f of fixes) {
    if (f[0] != w[0] || Math.abs(f.length - w.length) > max) continue;
    const d = distance(w, f);
    if (d < score || (d == score && best && f.length > best.length)) { best = f; score = d; }
  }
  return best;
}

const content = t => t.split(' ').filter(w => w && !FILL.has(w) && !NEUTRAL.has(w) && !/^\d+s?$/.test(w));

// The pinned topic that accounts for every meaningful word in t, or null.
export function pin(t) {
  const words = [...new Set(content(t))];
  const share = /\bshare\b|percent\w*|%|proportion|how much of/.test(t), each = /per (capita|person|head)|each person|average person/.test(t), sum = /\bcumulative|ever emitted|all time/.test(t);
  if (/\b(growth|growing|changes?|changed|projections?)\b/.test(t)) return null;
  const score = {}, heard = {};
  for (const [r, o] of HINT) {
    const hit = t.match(r);
    if (hit) for (const k in o) { score[k] = (score[k] || 0) + o[k]; (heard[k] ??= []).push(...hit[0].split(' ')); }
  }
  let best = null, top = 3;
  for (const p of PIN) {
    if (share && !p.share || each && !p.each || sum && !p.sum) continue;
    if (!words.every(w => p.w.has(stem(w)) || heard[p.id]?.includes(w))) continue;
    const s = (score[p.id] || 0) + words.filter(w => p.w.has(stem(w))).length * 2.2 + (share ? 4 : p.share ? -.4 : 0) + (each ? 4 : p.each ? -1 : 0) + (sum ? 5 : p.sum ? -2 : 0) - p.w.size * .08;
    if (s > top) { best = p; top = s; }
  }
  return best;
}

// "since 1990" gives from; "until 2000" gives to; "in 2010" gives at.
export function readYears(t, now = new Date().getFullYear()) {
  const none = { from: null, to: null, at: null };
  let m = t.match(/\b(?:last|past) (\d+) (year|decade)s?\b/);
  if (m) return { ...none, from: now - m[1] * (m[2] == 'decade' ? 10 : 1) };
  if ((m = t.match(/\b(1[789]\d0|20\d0)s\b/))) return { ...none, from: +m[1], to: +m[1] + (m[1] % 100 == 0 && m[1] < 2000 ? 99 : 9) };
  const ys = (t.match(/\b(1[789]\d\d|20\d\d)\b/g) || []).map(Number);
  if (!ys.length) return none;
  if (ys.length > 1) return { ...none, from: Math.min(...ys), to: Math.max(...ys) };
  const y = ys[0];
  if (RegExp(`\\b(since|from|after|starting|beginning)( in)? ${y}|${y} (onwards?|(to|till|until) (now|today|present|date))`).test(t)) return { ...none, from: y };
  if (RegExp(`\\b(until|till|before|up to|through|to) ${y}`).test(t)) return { ...none, to: y };
  return { ...none, at: y };
}

export function read(text, now) {
  // "us" is the country unless it follows a verb, as in "tell us".
  let t = plain(text.replace(/\bUS\b/g, 'usa')).replace(/(^|\b(?:show|tell|give|let|help) )?\bus\b/g, (a, verb) => verb ? a : 'usa');
  const fixed = [];
  t = t.split(' ').map(w => {
    if (!w || /\d/.test(w) || isKnown(w)) return w;
    const f = correct(w);
    if (f) fixed.push([w, f]);
    return f || w;
  }).join(' ');

  const full = ' ' + t + ' ', pos = {};
  let c = [];
  t = full;
  for (const g of Object.keys(GROUP).sort((a, b) => b.length - a.length)) if (t.includes(' ' + g + ' ')) { c.push(...list(GROUP[g])); t = t.replace(' ' + g + ' ', ' | '); }
  for (const [n, k] of placeNames) while (t.includes(' ' + n + ' ')) { pos[k] = full.indexOf(' ' + n + ' '); c.push(k); t = t.replace(' ' + n + ' ', ' | '); }
  c = [...new Set(c)].sort((a, b) => (pos[a] ?? 0) - (pos[b] ?? 0)).slice(0, 8);
  t = t.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();

  const top = t.match(/\btop (\d+)/), when = readYears(t, now);
  let asc = /\b(lowest|least|smallest|poorest|unhappiest|worst off|fewest)\b/.test(t);
  const rank = asc || /\b(top|most|highest|largest|biggest|ranking|rank|richest|wealthiest|happiest|cleanest|which countr\w+|who)\b/.test(t);
  const map = /\b(map|where|around the)\b/.test(t);

  // "life expectancy vs income" is two topics; "men vs women" is one.
  const sides = t.split(/\b(?:vs|versus|against|correlat\w+)\b/).map(s => s.trim());
  const side = s => content(s).some(w => !/^(men|women|males?|females?|boys|girls|young|old|rich|poor|urban|rural)$/.test(w));
  const two = sides.length == 2 && sides.every(side);
  const p = pin(two ? sides[0] : t), p2 = two ? pin(sides[1]) : null;
  // On this index a high score means little corruption, so the wording runs backwards.
  if (p?.id == 'corruption_index' && rank && !/\b(score|index)\b/.test(t)) asc = !asc && !/\bcleanest\b/.test(t);

  let { from, to, at } = when, v = 'line', only = false;
  if (two) v = 'scatter';
  else if (map) v = 'map';
  else if (rank && c.filter(x => x != 'WRL').length < 2) v = 'rank';
  else if (at && !c.length) v = 'map';
  else if (at && c.length == 1 && agg(c[0])) { to = at; at = null; }  // one region: its history up to that year
  else if (at) { v = 'rank'; only = c.length > 1; }
  return { pin: p?.id || null, topic: topicOf(two ? sides[0] : t), pin2: p2?.id || null, topic2: two ? topicOf(sides[1]) : null,
    c, v, asc, only, n: top ? Math.min(50, +top[1]) : 15, from: v == 'line' ? from : null, to: v == 'line' ? to : null,
    y: v == 'line' ? null : at || to, fixed };
}

// What is left to search for once places, years and chart words are gone.
function topicOf(t) {
  t = ' ' + t + ' ';
  t = t.replace(/ (last|past) \d+ (years?|decades?) /g, ' ').replace(/ (in |since |from |after |before |until |till |between |during |up to |the )*(the )?(1[789]\d\d|20\d\d)s?( (and|to) (1[789]\d\d|20\d\d))?( (to|till|until) (now|today|present|date)| onwards?)?(?= )/g, ' ')
    .replace(/ top \d+(?= )/g, ' ').replace(/ which countr\w+( has| have| is| are| had)?( the)?(?= )/g, ' ')
    .replace(/ (show|give|tell|usa|us|me|chart|graph|plot|map|ranking|rank|ranked|compare|compared|comparison|top|most|highest|lowest|least|largest|biggest|smallest|fewest|countries|country|over|time|please|where|data|statistics)(?= )/g, ' ');
  const words = t.trim().split(/\s+/), edge = /^(a|an|the|of|in|on|for|to|and|or|by|is|are|was|were|has|have|had|with|at|from|since|between|use|about|around|during)$/;
  while (words.length && edge.test(words[0])) words.shift();
  while (words.length && edge.test(words.at(-1)) && words.at(-1) != 'use') words.pop();
  return words.join(' ');
}
