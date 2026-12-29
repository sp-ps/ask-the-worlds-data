// Turns a typed question into a chart: which indicator, places, years and view.
// No page access here, so tests can run it directly.
import { M, N, agg } from './data.js';

const NICK = {usa:'USA','u s':'USA','united states of america':'USA',america:'USA',american:'USA',uk:'GBR',britain:'GBR',british:'GBR',england:'GBR',african:'AFRX',asian:'ASIX',european:'EURX',uae:'ARE',emirates:'ARE',eu:'EUUX','european union':'EUUX',bharat:'IND',indian:'IND',chinese:'CHN',german:'DEU',french:'FRA',japanese:'JPN',russian:'RUS',pakistani:'PAK',brazilian:'BRA',holland:'NLD',korea:'KOR',turkiye:'TUR',burma:'MMR','ivory coast':'CIV',congo:'COD','czech republic':'CZE',world:'WRL',global:'WRL',globally:'WRL'};
const GROUP = {g7:'USA GBR FRA DEU ITA JPN CAN','south asia':'IND PAK BGD LKA NPL BTN',brics:'BRA RUS IND CHN ZAF',nordic:'SWE NOR DNK FIN ISL',nordics:'SWE NOR DNK FIN ISL',scandinavia:'SWE NOR DNK','southeast asia':'IDN VNM THA PHL MYS SGP',gulf:'SAU ARE QAT KWT OMN BHR','rich countries':'HICX','rich and poor':'HICX LICX','poor countries':'LICX',continents:'ASIX AFRX EURX NAMX SAMX OCEX','income groups':'HICX UMCX LMCX LICX'};

// Everyday words and the indicators they point to, with a weight.
const HINT = [
  [/\b(co2|carbon|emissions?|pollut\w*|emit\w*)\b/, {co2:5,co2_per_capita:4.6}],
  [/\bgreenhouse|ghg\b/, {total_ghg:9,ghg_per_capita:8}],
  [/\bmethane\b/, {methane:8,methane_per_capita:7}],
  [/\b(warming|climate change|temperature)\b/, {temperature_change_from_ghg:9}],
  [/\b(blame|responsib\w*|historical(ly)?)\b/, {share_global_cumulative_co2:9,cumulative_co2:6}],
  [/\b(life ?span|life expectancy|live longe\w*|how long .*live|longevity)\b/, {life_expectancy:12}],
  [/\b(child|infant|baby|babies|kids?|children) (death|mortal|die|dying)\w*/, {child_mortality:12}],
  [/\b(fertility|births?|birth rate|babies|children per woman)\b/, {fertility_rate:7}],
  [/\b(maternal|childbirth|mothers?)\b/, {maternal_mortality:9}],
  [/\b(hung\w+|malnutrition|undernourish\w*|starv\w+)\b/, {undernourishment:9}],
  [/\b(vaccin\w*|immuni[sz]\w*)\b/, {dtp3_vaccination:8,polio_vaccination:7}],
  [/\bpolio\b/, {polio_vaccination:5}],
  [/\b(gdp|econom\w*)\b/, {gdp:5,gdp_per_capita:5.5}],
  [/\b(rich\w*|poor\w*|incomes?|wealth\w*|prosper\w*|money)\b/, {gdp_per_capita:8}],
  [/\b(population|how many people|most people|fewest people|populous)\b/, {population:9}],
  [/\b((un)?happ[iy]\w*|life satisfaction)\b/, {happiness:10}],
  [/\b(corrupt\w*)\b/, {corruption_index:10}],
  [/\b(military|army|defen[cs]e|weapons?)\b/, {military_spending:7,military_spending_share:6.5}],
  [/\b(litera\w+|read and write|education|educated)\b/, {literacy_rate:9}],
  [/\b(hdi|human development|developed|development)\b/, {hdi:9}],
  [/\b(cit(y|ies)|urban\w*)\b/, {urban_share:9}],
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
  [/\bfossil\b/, {fossil_share_energy:7,fossil_fuel_consumption:6.5}],
];

const list = s => s.split(' ');
// Words that say nothing about the topic.
const FILL = new Set(list('the a an of in on for to and or by is are was were has have had how what which who where why show me give chart graph plot data about from since between over time country countries most top highest lowest least largest biggest vs versus compare compared with does do did much many it its per annual total trend trends last years year than use used using map ranking rank all after before until till now today present onwards onward around during up through recent recently decade decades past fewest smallest richest poorest worst best happiest unhappiest cleanest dirtiest against relationship cumulative ever each more less'));
// Everyday words that must not be "corrected" into a topic or a country.
const COMMON = new Set(list('chat like make makes made main mean means good bad help please tell want need line list name both some other others every person head average capita number numbers amount level levels comparison difference different changed changing grow grows growing growth increase decrease rise fall high low higher lower big small long longer same first next new old world people place places region regions share percent percentage proportion output mining live lives lived living alive die died dying dead tall fast faster slow slower slowest fastest worse better improve improved improving progress current latest early late health food present part parts there their they this that these those will would could should been being only also just very really about into than then them'));
// Real topics this site has no data on: never corrected, and the reader is told.
const ELSEWHERE = new Set(list('cost costs price prices worker workers school schools water house houses housing crime tourism tourists internet phone phones cars jobs wage wages inflation unemployment snow rain rainfall iron steel gold meat rice wheat corn milk fish christian muslim religion religious president government laws law forecast tax taxes debt war wars marriage divorce smoking alcohol obesity cancer malaria covid suicide murder inequality poverty refugees migration immigration democracy sport sports football university universities'));
// Topic words in the hints above, spelled out so typos can be matched to them.
const TOPIC = list('carbon emission emissions pollution greenhouse methane warming climate temperature historical responsible lifespan expectancy longevity child infant babies children deaths mortality fertility births maternal childbirth mothers hunger hungry malnutrition undernourished undernourishment starvation vaccine vaccines vaccinated vaccination immunization polio economy economic income incomes wealth population happiness happy satisfaction corruption corrupt military defence defense weapons literacy literate education development developed cities urban forest forests trees deforestation electricity power energy renewable renewables solar wind nuclear hydropower hydroelectric coal petroleum fossil consumption production capita');
// Words found in many titles: on their own they don't identify a chart.
const WEAK = new Set(list('rate share annual change people index total level per spending year old'));

export const plain = s => s.toLowerCase().replace(/₂/g, '2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const stem = w => w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/s$/, '') : w;

export const placeCode = new Map();
let placeNames = [], known = new Set(), fixes = [];

export function prepare() {
  placeCode.clear();
  for (const c in N) placeCode.set(plain(N[c]), c);
  for (const k in NICK) placeCode.set(k, NICK[k]);
  placeNames = [...placeCode].sort((a, b) => b[0].length - a[0].length);
  const titles = [];
  for (const m of M) {
    const words = plain(m.t).split(' ');
    titles.push(...words);
    m.w = new Set(words.filter(w => !FILL.has(w)).map(stem));
  }
  const names = [...placeCode.keys(), ...Object.keys(GROUP)].flatMap(list);
  fixes = [...new Set([...TOPIC, ...titles, ...names, ...FILL])].filter(w => w.length > 3 && !/\d/.test(w));
  known = new Set([...fixes, ...titles, ...names, ...FILL, ...COMMON]);
  for (const w of ELSEWHERE) known.delete(w);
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

function rankMetrics(t) {
  const words = [...new Set(t.split(' ').filter(w => w && !FILL.has(w) && !/^\d+s?$/.test(w)).map(stem))];
  const pc = /per (capita|person|head)|each person|average person/.test(t), sh = /\bshare|percent\w*|%|proportion|how much of/.test(t), gr = /\b(growth|growing|change rate|yearly change|annual change)\b/.test(t), pr = /\b(produc\w+|mining|output)\b/.test(t), cu = /\bcumulative|ever emitted|all time/.test(t);
  const h = {};
  for (const [r, o] of HINT) if (r.test(t)) for (const k in o) h[k] = (h[k] || 0) + o[k];
  return M.map(m => {
    let s = h[m.id] || 0;
    for (const w of words) if (m.w.has(w)) s += WEAK.has(w) ? .3 : 2.2;
    if (!s) return [0, m];
    if (s < 2) return [s, m];
    const T = m.t.toLowerCase(), f = (q, c, a, b) => s += q && c ? a : !q && c ? -b : q && !c ? -1.5 : 0;
    f(pc, /per (capita|person)/.test(T), 4, 1);
    f(sh, m.s == '%' && !/change|growth/.test(T), 4, .4);
    f(gr, /change|growth/.test(T), 4, 4);
    f(pr, /production/.test(T), 4, 1);
    f(cu, /cumulative/.test(T), 5, 2);
    if (/land-use|trade|consumption-based/.test(T) && !/land|trad|consumption/.test(t)) s -= 2;
    return [s - m.w.size * .08, m];
  }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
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
  const fixed = [], unknown = [];
  t = t.split(' ').map(w => {
    if (!w || /\d/.test(w) || isKnown(w)) return w;
    const f = ELSEWHERE.has(w) ? null : correct(w);
    if (f) fixed.push([w, f]); else unknown.push(w);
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

  let r = rankMetrics(t), m2 = null;
  const vs = t.split(/\b(?:vs|versus|against|relationship between|correlat\w+)\b/);
  if (vs.length > 1) {
    const A = rankMetrics(vs[0]), B = rankMetrics(vs[1]);
    if (A[0]?.[0] > 3 && B[0]?.[0] > 3 && A[0][1] != B[0][1]) { r = A; m2 = B[0][1].id; }
  }
  const m = r[0]?.[0] >= 2 ? r[0][1].id : null;
  // On this index a high score means little corruption, so the wording runs backwards.
  if (m == 'corruption_index' && rank && !/\b(score|index)\b/.test(t)) asc = !asc && !/\bcleanest\b/.test(t);

  let { from, to, at } = when, v = 'line', only = false;
  if (m2) v = 'scatter';
  else if (map) v = 'map';
  else if (rank && c.filter(x => x != 'WRL').length < 2) v = 'rank';
  else if (at && !c.length) v = 'map';
  else if (at && c.length == 1 && agg(c[0])) { to = at; at = null; }  // one region: its history up to that year
  else if (at) { v = 'rank'; only = c.length > 1; }
  return { m, m2, c, v, asc, only, n: top ? Math.min(50, +top[1]) : 15, from: v == 'line' ? from : null, to: v == 'line' ? to : null,
    y: v == 'line' ? null : at || to, also: r.slice(1, 6).map(x => x[1].id), fixed, unknown };
}
