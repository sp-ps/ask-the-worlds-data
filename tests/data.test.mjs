// Links, reading Our World in Data's files, and choosing among search results.
import { init, N, build, address, parseCsv } from '../site/js/data.js';
import { prepare, PINS } from '../site/js/search.js';
import { choose, findLocal } from '../site/js/find.js';
import { encode, decode } from '../site/js/link.js';

init(JSON.parse(readFile('site/data/index.json')));
prepare();
let bad = 0, ran = 0;
const same = (label, got, want) => {
  ran++;
  if (JSON.stringify(got) != JSON.stringify(want)) { bad++; print(`FAIL ${label}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`); }
};

// A link has to bring back every setting that affects the chart.
const base = { m: PINS.solar_electricity[0], col: 'a_b', c: ['IND', 'WRL'], from: 1950, to: 2010, y: 1999, n: 10, asc: true, only: true };
const KEEP = { line: ['from', 'to'], table: ['from', 'to'], map: ['y'], rank: ['y', 'n', 'asc', 'only'], scatter: ['y', 'm2'] };
for (const v in KEEP) {
  const s = { ...base, v, m2: v == 'scatter' ? 'human-development-index' : null }, d = decode(encode(s), N);
  for (const k of ['m', 'col', 'c', 'v', ...KEEP[v]]) same(`link keeps ${k} in ${v}`, d[k], s[k]);
}
const old = decode('co2-per-capita--ind-chn--line--1950-2000', N);
same('first-version link', [old.m, old.c, old.v, old.from, old.to], ['co-emissions-per-capita', ['IND', 'CHN'], 'line', 1950, 2000]);
same('short link', decode('m=co2&c=IND', N).m, PINS.co2[0]);
for (const x of ['m=../../evil&c=IND', 'm=a%22%3E%3Cscript%3E', 'm=%E0%A4%A', 'c=IND', '']) same('bad link ' + x, decode(x, N), null);
for (const k in PINS) same('pin ' + k, decode('m=' + encodeURIComponent(PINS[k][0]), N)?.m, PINS[k][0]);

// Reading their files.
same('csv quotes', parseCsv('a,b\n"x, ""y""",2\r\n'), [['a', 'b'], ['x, "y"', '2']]);
const meta = { chart: { title: 'Things' }, columns: {
  v: { type: 'Numeric', unit: 'tonnes', shortUnit: 't', titleShort: 'V', citationShort: 'Src (2026) – with major processing by X' },
  population_historical: { type: 'Integer' }, owid_region: { type: 'Continent' } } };
const csv = 'entity,code,year,v,population_historical,owid_region\nIndia,IND,2000,1,9,Asia\nIndia,IND,2002,3,9,Asia\nWorld,OWID_WRL,2002,8,9,\n"Asia (UN)",UN_ASI,2002,5,,\nIndia,IND,2050,,9,';
same('build', build('things', csv, meta, 2026).cols.map(({ key, t, s, src, a, b, y, n, data }) => ({ key, t, s, src, a, b, y, n, data })),
  [{ key: 'v', t: 'Things', s: 't', src: 'Src (2026)', a: 2000, b: 2002, y: 2002, n: 1, data: { IND: [2000, 1, null, 3], WRL: [2002, 8] } }]);
const future = build('x', 'entity,code,year,v\nIndia,IND,2020,1\nIndia,IND,2090,2', meta, 2026).cols[0];
same('projections open on a real year', [future.y, future.b], [2020, 2090]);
const kind = f => { try { f(); return null; } catch (e) { return e.kind; } };
same('daily data is embedded', kind(() => build('x', 'entity,code,day,v\nIndia,IND,2020-01-01,1', meta)), 'shape');
same('no places is embedded', kind(() => build('x', 'entity,code,year,v\nCrows,,2020,1', meta)), 'shape');
same('address', address('a?b=c', '.csv', 'd=e'), 'https://ourworldindata.org/grapher/a.csv?b=c&d=e');

// Choosing among their search results.
const R = (slug, title, who) => ({ slug, title, originalAvailableEntities: who }), many = Array.from({ length: 50 }, (_, i) => 'P' + i).concat('Spain');
same('skips one-country charts', choose([R('us', 'Crime in the US', ['United States']), R('h', 'Homicide rate', many)], 'crime')[0].id, 'h');
same('prefers charts with the place', choose([R('a', 'A', many.slice(0, 50)), R('b', 'B', many)], 'x', ['ESP'])[0].id, 'b');
same('skips A vs. B charts', choose([R('a', 'X vs. Y', many), R('b', 'X', many)], 'x')[0].id, 'b');
same('offline search', findLocal('life expectancy')[0].id, 'life-expectancy');

print(`${ran - bad} of ${ran} data and link checks passed`);
if (bad) throw Error('tests failed');
