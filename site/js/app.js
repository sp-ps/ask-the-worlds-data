// The main chart panel: state, controls and start-up.
import { $, M, N, by, MAP, init, file, load, at, near, vals, agg, fmt, num, low, esc, rel } from './data.js';
import { read, prepare, plain, placeCode } from './search.js';
import { line, map, rank, scatter, table } from './charts.js';
import { encode, decode } from './link.js';
import { feed, more, tops } from './feed.js';

export let S = null;
let timer = 0, seq = 0;
const HOME = ['WRL', 'IND', 'CHN', 'USA', 'GBR', 'NGA'];

// A place keeps its colour for as long as it is on screen.
const slot = {};
const color = (c, list) => {
  for (const k in slot) if (!list.includes(k)) delete slot[k];
  if (!slot[c]) { const u = Object.values(slot); let i = 1; while (u.includes(i) && i < 8) i++; slot[c] = i; }
  return `var(--c${slot[c]})`;
};

export const setNote = t => { $('note').textContent = t; $('note').hidden = !t; };

export function set(o) {
  const m = by[o.m], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const to = o.to ? clamp(o.to, m.a + 1, m.b) : m.b;
  const from = clamp(o.from || (m.a < 1900 && to > 2000 ? 1900 : m.a), m.a, to - 1);
  S = { m: m.id, m2: o.m2 || null, c: o.c?.length ? o.c : HOME.slice(), v: o.v || 'line', asc: !!o.asc, only: !!o.only, n: o.n || 15,
    from, to, y: clamp(o.y || m.y, m.a, m.b), sy: o.exact ? 1 : 0, also: o.also || rel(m).slice(0, 5).map(x => x.id) };
  show();
  feed();
}

function ask(text) {
  const r = read(text), q = s => '“' + s + '”';
  $('more').href = 'https://ourworldindata.org/search?q=' + encodeURIComponent(text);
  if (!r.m) {
    setNote(`No chart here matches ${q(text)}. Try other words, or search the full Our World in Data site with the link below. The last chart is still shown.`);
    return;
  }
  set(r);
  const m = by[r.m], notes = [], asked = r.y || r.from || r.to;
  if (r.fixed.length) notes.push('Read ' + r.fixed.map(([a, b]) => `${q(a)} as ${q(b)}`).join(' and ') + '.');
  if (r.unknown.length) notes.push(`Nothing here covers ${r.unknown.map(q).join(' or ')}, so this is the closest chart.`);
  if (asked && (asked < m.a || asked > m.b)) notes.push(`This data runs from ${m.a} to ${m.b}.`);
  setNote(notes.join(' '));
}

const VIEWS=[['line','Over time'],['map','Map'],['rank','Ranking'],['scatter','Compare two'],['table','Table']];
function headline(m,d){const v=S.v;if(v=='line'||v=='table'){const c=S.c.find(x=>x!='WRL'&&d[x])||S.c.find(x=>d[x]);if(!c)return'';let a=null,b=null;for(let y=S.from;y<=S.to;y++){const q=at(d,c,y);if(q!=null){a??=[y,q];b=[y,q]}}if(!a||a[0]==b[0])return'';const f=b[1]/a[1],w=b[1]>a[1]?'up from':b[1]<a[1]?'down from':'the same as';return`${N[c]}: ${fmt(b[1],m)} in ${b[0]}, ${w} ${fmt(a[1],m)} in ${a[0]}${m.s!='%'&&a[1]>0&&f>=2?` (${+f.toPrecision(2)>=1000?Math.round(f).toLocaleString('en'):+f.toPrecision(2)} times as much)`:''}.`}
 if(v=='scatter')return`Each dot is a country in ${S.y}, or the latest year just before it.`;const w=m.k?`${S.y} or the last survey before it`:S.y,one=S.c.length==1&&!agg(S.c[0])?S.c[0]:null,L=vals(d,S.y,m.k).sort((a,b)=>b[1]-a[1]);if(!L.length)return'';const lo=L.at(-1),i=L.findIndex(x=>x[0]==one);if(v=='rank'&&S.only){const o=S.c.map(c=>[c,near(d,c,S.y,m.k)]).filter(x=>x[1]!=null).sort((a,b)=>b[1]-a[1]);return o.length?`${N[o[0][0]]} is highest of these at ${fmt(o[0][1],m)} in ${w}.`:''}if(i>=0)return`${N[one]}: ${fmt(L[i][1],m)} in ${w}, number ${i+1} of ${L.length} countries from the highest.`;return S.asc?`${N[lo[0]]} is lowest at ${fmt(lo[1],m)} in ${w}, among ${L.length} countries with data.`:`${N[L[0][0]]} is highest at ${fmt(L[0][1],m)} in ${w}, among ${L.length} countries with data.`}
export async function show(){const k=++seq,m=by[S.m];if(S.v=='scatter'&&!S.m2)S.m2=S.m=='gdp_per_capita'?'life_expectancy':'gdp_per_capita';
 $('chart').style.opacity=.5;let d,dx;try{d=await load(S.m);if(S.v=='scatter'){dx=await load(S.m2);const o=by[S.m2];if(!S.sy){S.sy=1;S.y=Math.min(S.y,o.y,m.y)}}}catch{$('chart').style.opacity=1;$('chart').innerHTML='<p>This data file didn’t load. Check your connection and press Show again.</p>';return}
 if(k!=seq)return;$('chart').style.opacity=1;const v=S.v,mx=by[S.m2];
 $('ti').textContent=v=='scatter'?`${m.t} against ${low(mx)}`:m.t+(v=='map'||v=='rank'?', '+S.y:'');$('say').textContent=headline(m,d);
 $('tabs').innerHTML=VIEWS.map(x=>`<button data-v="${x[0]}" aria-pressed="${v==x[0]}">${x[1]}</button>`).join('');
 $('chips').innerHTML=S.c.map(c=>`<button class="chip" data-x="${c}" aria-label="Remove ${esc(N[c])}">${v=='line'?`<i style="background:${color(c,S.c)}"></i>`:''}${esc(N[c])} ×</button>`).join('')+(S.c.length<8?'<input id="add" list="pl" placeholder="Add a country" aria-label="Add a country">':'');
 const o={...S,col:c=>color(c,S.c),pick:c=>{S.c=S.c.includes(c)?S.c.filter(x=>x!=c):[...S.c,c].slice(-8);show()}},el=$('chart');el.style.minHeight=v=='rank'&&S.only?0:'';({line:()=>line(el,m,d,o),map:()=>map(el,m,d,o),rank:()=>rank(el,m,d,o),table:()=>table(el,m,d,o),scatter:()=>scatter(el,m,d,o,mx,dx)})[v]();
 const ys=(a,b,s,id,l)=>`<label>${l} <select id="${id}">${Array.from({length:b-a+1},(_,i)=>`<option${a+i==s?' selected':''}>${a+i}</option>`).join('')}</select></label>`;
 if(!(S.drag))$('time').innerHTML=v=='line'||v=='table'?ys(m.a,S.to-1,S.from,'fr','From')+ys(S.from+1,m.b,S.to,'to','To'):`<button class="btn" id="play">${timer?'Pause':'Play'}</button><input id="yr" type="range" min="${v=='scatter'?Math.max(m.a,mx.a):m.a}" max="${m.b}" value="${S.y}" aria-label="Year"><b id="yl">${S.y}</b>`+(v=='rank'?`<button class="btn" id="flip">${S.asc?'Show highest':'Show lowest'}</button><button class="btn" id="only">${S.only?'Show all countries':'Only my places'}</button>`:v=='scatter'?`<label>Against <select id="mx" style="max-width:min(100%,300px)">${M.filter(x=>x!=m).map(x=>`<option value="${x.id}"${x.id==S.m2?' selected':''}>${esc(x.t)}</option>`).join('')}</select></label>`:'');else if($('yl'))$('yl').textContent=S.y;
 $('foot').innerHTML=`Unit: ${esc(m.u||'index')}. ${esc(m.d)}<br>Source: ${esc(m.src)}, via Our World in Data.${m.k?` Maps and rankings use each country’s latest figure from the past ${m.k} years.`:''}${m.old?' <b>Archived series, not the latest figures.</b>':''}`;
 $('also').innerHTML='<span class="mut">Or did you mean</span>'+S.also.filter(i=>i!=S.m).map(i=>`<button class="chip" data-m="${i}">${esc(by[i].t)}</button>`).join('');
 try{history.replaceState(null,'','#'+encode(S))}catch{}}
export const stop=()=>{clearInterval(timer);timer=0};
$('tabs').onclick=e=>{const v=e.target.dataset.v;if(v){stop();S.v=v;S.sy=0;show()}};
$('chips').onclick=e=>{const b=e.target.closest('[data-x]');if(b){S.c=S.c.filter(c=>c!=b.dataset.x);show()}};
$('chips').onchange=e=>{const k=placeCode.get(plain(e.target.value));if(k&&!S.c.includes(k)){S.c.push(k);show()}};
$('also').onclick=e=>{const i=e.target.dataset.m;if(i){stop();set({m:i,v:S.v,c:S.c,also:[S.m,...S.also.filter(x=>x!=i)].slice(0,5)})}};
$('time').addEventListener('change',e=>{const t=e.target;if(t.id=='fr')S.from=+t.value;else if(t.id=='to')S.to=+t.value;else if(t.id=='mx'){S.m2=t.value;S.sy=0}else return;show()});
$('time').addEventListener('input',async e=>{if(e.target.id=='yr'){stop();if($('play'))$('play').textContent='Play';S.y=+e.target.value;S.drag=1;await show();if(S)S.drag=0}});
$('time').addEventListener('click',e=>{if(e.target.id=='flip'){S.asc=!S.asc;show()}if(e.target.id=='only'){S.only=!S.only;show()}if(e.target.id=='play'){if(timer){stop();e.target.textContent='Play';return}e.target.textContent='Pause';const a=+$('yr').min,b=by[S.m].y;if(S.y>=b)S.y=Math.max(a,b-40);timer=setInterval(async()=>{if(S.y>=b){stop();if($('play'))$('play').textContent='Play';return}S.y++;S.drag=1;if($('yr'))$('yr').value=S.y;await show();S.drag=0},350)}});
$('f').onsubmit=e=>{e.preventDefault();const t=$('q').value.trim();if(t){stop();$('q').blur();ask(t)}};
const EX=['Top 10 countries by solar power','CO2 per person in India, China and USA since 1950','Life expectancy vs income','Map of coal share of electricity','Child deaths in South Asia','Renewables in the G7','Lowest corruption'];
$('ex').innerHTML=EX.map(x=>`<button type="button">${x}</button>`).join('');$('ex').onclick=e=>{if(e.target.tagName=='BUTTON'){stop();$('q').value=e.target.textContent;ask(e.target.textContent)}};

$('dl').onclick = async () => {
  if (!S) return;
  const m = by[S.m], d = await load(S.m), q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = ['place,code,year,' + q(m.t + (m.u ? ' (' + m.u + ')' : ''))];
  for (const c in d) d[c].slice(1).forEach((v, i) => v != null && rows.push([q(N[c]), c, d[c][0] + i, v].join()));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
  a.download = m.id + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

function fromHash() {
  const o = decode(location.hash.slice(1), by, N);
  if (o) set(o);
  return !!o;
}
addEventListener('hashchange', () => { if (S && location.hash.slice(1) != encode(S)) fromHash(); });

async function start() {
  const [index, world] = await Promise.all(['index', 'map'].map(file));
  init(index, world);
  prepare();
  document.body.insertAdjacentHTML('beforeend', '<datalist id="pl">' + Object.values(N).sort().map(n => `<option value="${esc(n)}">`).join('') + '</datalist>');
  tops();
  if (!fromHash()) set({ m: 'co2_per_capita', v: 'map', c: ['IND', 'CHN', 'USA', 'GBR', 'NGA'], also: ['co2', 'share_global_cumulative_co2', 'ghg_per_capita', 'consumption_co2_per_capita', 'energy_per_capita'] });
  new IntersectionObserver(e => e[0].isIntersecting && more(), { rootMargin: '900px' }).observe($('end'));
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth != w) { w = innerWidth; show(); } });
}
start().catch(e => { console.error(e); $('ti').textContent = 'The data didn’t load. Reload the page to try again.'; });
