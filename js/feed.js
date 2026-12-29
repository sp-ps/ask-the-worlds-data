// The endless list of related charts under the main one.
import { $, M, by, rel, load, low, esc } from './data.js';
import { line, map, rank, scatter, mover } from './charts.js';
import { S, set, setNote, stop } from './app.js';

const SETS=['WRL HICX UMCX LMCX LICX','BRA RUS IND CHN ZAF','IND PAK BGD LKA NPL','USA CHN IND JPN DEU','DEU FRA GBR ITA ESP POL','NGA ETH EGY KEN ZAF','IDN VNM THA PHL MYS','ASIX AFRX EURX NAMX SAMX','MEX BRA ARG COL CHL','SAU ARE IRN TUR ISR','AUS CAN KOR SWE NOR'].map(s=>s.split(' '));
let fi=0,pool=[],topic='',busy=0,fk=0;
export function feed(){fk++;fi=0;const m=by[S.m];let r=rel(m);if(topic)r=r.filter(x=>x.g==topic);else{const near=r.slice(0,18),far=r.slice(18).filter(x=>!/change/.test(x.t));for(let i=far.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[far[i],far[j]]=[far[j],far[i]]}r=[];while(near.length||far.length){if(near.length)r.push(near.shift());if(far.length)r.push(far.shift())}}pool=r;$('grid').innerHTML='';more()}
export async function more(){if(busy||!pool.length)return;busy=1;const k=fk;for(let j=0;j<6&&k==fk;j++)await card(fi++);busy=0;if(k!=fk)return more();if($('end').getBoundingClientRect().top<innerHeight+900)requestAnimationFrame(more)}
async function card(i){const K=['line','map','rank','scatter','mover'],lap=Math.floor(i/pool.length),m=pool[i%pool.length];let kind=K[(i+lap)%5];const y=Math.max(m.a+20<m.y?m.a+20:m.a,m.y-Math.floor(lap/5)*5),c=i%3?SETS[(i*7+lap*3)%SETS.length]:S.c.length>1?S.c.slice(0,6):SETS[0];if((m.b-m.a<21||/change|growth/i.test(m.t))&&kind=='mover')kind='rank';
 let mx=by[['gdp_per_capita','life_expectancy','urban_share','hdi','fertility_rate'][(i+lap)%5]];if(mx==m)mx=by.population;let d,dx;const k=fk;try{d=await load(m.id);if(kind=='scatter')dx=await load(mx.id)}catch{return}if(k!=fk)return;
 const yy=kind=='scatter'?Math.min(y,mx.y,m.y):y,a=document.createElement('article'),t={line:m.t,map:`${m.t}, ${y}`,rank:`Highest: ${low(m)}, ${y}`,mover:`Biggest rises and falls: ${low(m)}, ${y-20} to ${y}`,scatter:`${m.t} against ${low(mx)}, ${yy}`}[kind],o={small:1,c,y:yy,n:8,from:Math.max(m.a,m.b-[60,35,120][(i+lap)%3]),to:m.b,col:x=>`var(--c${c.indexOf(x)+1})`};
 a.innerHTML=`<h3>${esc(t)}</h3><p class="mut">${esc(m.u||'')}</p><div class="c"></div><p class="mut" style="margin-bottom:10px">${esc(m.src.slice(0,90))}${m.src.length>90?'…':''}</p><button class="btn">Open this chart</button>`;$('grid').append(a);const el=a.querySelector('.c');
 try{({line:()=>line(el,m,d,o),map:()=>map(el,m,d,o),rank:()=>rank(el,m,d,o),mover:()=>mover(el,m,d,o),scatter:()=>scatter(el,m,d,o,mx,dx)})[kind]()}catch(e){console.error(e);a.remove();return}
 a.querySelector('button').onclick=()=>{stop();setNote('');set({m:m.id,m2:kind=='scatter'?mx.id:null,c:kind=='line'||kind=='scatter'?c.slice():S.c,v:kind=='mover'?'table':kind,y:yy,from:kind=='mover'?y-20:o.from,to:kind=='mover'?y:null});scrollTo({top:0,behavior:'smooth'})}}
$('top').onclick=e=>{const b=e.target.closest('button');if(b){topic=b.dataset.g;tops();feed()}};
export const tops=()=>$('top').innerHTML=['',...new Set(M.map(m=>m.g))].map(g=>`<button class="btn" data-g="${g}" aria-pressed="${g==topic}">${g?esc(g):'Everything'}</button>`).join('');
