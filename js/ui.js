import { letterStill } from './vanname.js';
// Words, sections and history. Works on its own, so the page is complete even if WebGL never arrives.
const q=new URLSearchParams(location.search); const $=id=>document.getElementById(id);
export const biz=(window.BUSINESSES||[]).find(b=>b.slug==='demo')||window.BUSINESSES[0];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); const tie=s=>esc(s).replace(/&amp; /g,'&amp;\u00a0');
const R=Number(biz.rating), NR=biz.reviews|0, N=NR.toLocaleString('en-US'), WORDS=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];
const rating=!NR?'':NR<10&&R===5?`${WORDS[NR]} review${NR>1?'s':''} on Google, all five stars`:R>=4.5&&NR>=10?`${R.toFixed(1)} out of 5, from ${N} people on Google`:`${N} reviews on Google`;
export const PLACES=[['homes','Services','Homes and shops'],['reviews','Reviews','In your own words']];   // the order path lives in order.js

$('name').innerHTML=tie(biz.name); $('town').textContent=biz.city?'Window cleaning in '+biz.city:'Window cleaning';
const TEL=biz.phone&&biz.phoneHref; $('tel').hidden=!TEL; if(TEL){ $('tel').innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.2 2.8 8.4 6c.3.5.2 1.1-.2 1.5L7 8.6c.9 1.9 2.5 3.5 4.4 4.4l1.1-1.2c.4-.4 1-.5 1.5-.2l3.2 2.2c.5.3.6 1 .3 1.5l-1 1.5c-.5.7-1.3 1-2.1.8C8.9 16.4 3.6 11.1 2.4 5.6c-.2-.8.1-1.6.8-2.1l1.5-1c.5-.3 1.2-.2 1.5.3Z"/></svg><span>'+esc(biz.phone)+'</span><em>Call</em>'; $('tel').href='tel:'+biz.phoneHref; $('tel').setAttribute('aria-label',`Call ${biz.name}, ${biz.phone}`); } $('proof').hidden=true;
const BRIEF={reviews:NR&&R>=4.5&&NR>=10?`Reviews ${R.toFixed(1)}`:'Reviews'};   // a phone has room for one or two words
const nav=$('places'); PLACES.forEach(([id,l,s])=>{ const b=document.createElement('button'); b.className='place'; b.type='button'; b.dataset.id=id; b.innerHTML=`<span><i aria-hidden="true"></i><em class="n">${l}</em><em class="m">${BRIEF[id]||l}</em><small>${s}</small></span>`; b.onclick=()=>{ b.classList.add('tapped'); go(id); }; nav.append(b); });
const price=`<button class="pane" type="button" data-go="quote">Get my <br>price</button>`, acts=l=>`<div class="acts">${l||''}${price}</div>`;
const maps=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([biz.name,biz.city,biz.state].filter(Boolean).join(' '))}`;
const photos=biz.photos||[], num=R>=4.5&&NR>=10, said=(biz.quotes||[]).filter(t=>t&&t.length<120).slice(0,2);   // only words real customers wrote
// past customers, near the name: the number large, the stars, who said it, and a way to read them
{ const p=$('proof'), star='<path d="M8 1.2l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.4 3.8 13.8l1-4.6L1.3 6l4.7-.5z"/>', stars=`<svg class="stars" viewBox="0 0 80 16" aria-hidden="true">${[0,16,32,48,64].map(x=>`<g transform="translate(${x})">${star}</g>`).join('')}</svg>`; p.href=maps; p.target='_blank'; p.rel='noopener'; p.innerHTML=num?`<b>${R.toFixed(1)}</b>${stars}<span class="l">out of 5, from ${N} people on Google</span><span class="s">${N} on Google</span>`:`${R>=4.5?stars:''}<span class="l">${esc(rating)}</span><span class="s">${N}${R>=4.5?'':` review${NR>1?'s':''}`} on Google</span>`; p.setAttribute('aria-label',rating+'. Read the reviews on Google');
  const m=document.createElement('button'); m.type='button'; m.className='again'; m.innerHTML='Had us before? <b>Same again.</b>'; m.onclick=()=>{ if(view) go(null); dispatchEvent(new Event('again')); }; { const r=document.createElement('div'); r.className='more'; r.append(m,nav); p.parentNode.append(r); }   /* the way back for past customers, and Services as a plain link */ }
// the town on one line of the column: a long name is set a little smaller, a very long one on two lines
{ const t=$('town'), fit=()=>{ t.style.fontSize=''; t.classList.remove('two'); const w=t.clientWidth; if(!w) return; const r=document.createRange(); r.selectNodeContents(t); t.style.whiteSpace='nowrap'; const k=w/r.getBoundingClientRect().width; t.style.whiteSpace=''; if(k<.74) t.classList.add('two'); else if(k<1) t.style.fontSize=(parseFloat(getComputedStyle(t).fontSize)*k*.995).toFixed(1)+'px'; }; fit(); document.fonts?.ready.then(fit); document.fonts?.addEventListener?.('loadingdone',fit); addEventListener('resize',fit); }
const VIEWS={
 homes:()=>`<h2 class="title long">Services</h2><h3 class="sort">Homes</h3><p class="copy">Ask about the insides as well as the outsides, the screens, and the tracks the windows slide in.</p><h3 class="sort">Shops and offices</h3><p class="copy">Ask about early mornings, how often, and the pane above the door that everyone forgets.</p>${photos.length?`<div class="shots">${photos.slice(0,9).map(p=>`<img src="${esc(p)}" alt="Work by ${esc(biz.short)}" loading="lazy" onerror="this.remove()">`).join('')}</div>`:''}${acts()}`,
 reviews:()=>`<h2 class="title">Reviews</h2><p class="copy">What your customers say goes here. And a gold star comes out in the sky for every one of them.</p>${acts()}`,
};
const panel=$('panel'), back=$('back'), stage=$('stage'); let view=null, last=null, calm=0;
function render(id,instant){
  if(id===view) return; const prev=view; view=id; stage.classList.toggle('away',!!id); back.hidden=!id; panel.hidden=!id; 
  if(id){ panel.innerHTML=VIEWS[id](); panel.setAttribute('role','region'); panel.classList.toggle('tall',id==='homes'&&!!photos.length); panel.classList.remove('settled'); clearTimeout(calm); calm=setTimeout(()=>panel.classList.add('settled'),2600); panel.scrollTop=0; [...panel.children].forEach((c,i)=>c.style.setProperty('--i',i)); panel.setAttribute('aria-label',PLACES.find(p=>p[0]===id)[1]);
    panel.querySelectorAll('[data-go]').forEach(b=>b.onclick=quote);
    if(!prev) last=document.activeElement; back.focus({preventScroll:true}); }
  else { document.querySelectorAll('.tapped').forEach(b=>b.classList.remove('tapped')); if(last&&last.focus) last.focus({preventScroll:true}); }
  window.dispatchEvent(new CustomEvent('place',{detail:{id,prev,instant}}));
}
const quote=()=>{ go(null); dispatchEvent(new Event('order')); };
export function go(id){ if(id===view) return; render(id); try{ location.hash=id||''; }catch(e){} }
const fromHash=()=>{ const h=location.hash.slice(1); return PLACES.some(p=>p[0]===h)?h:null; };
addEventListener('hashchange',()=>render(fromHash())); back.onclick=()=>go(null);
addEventListener('keydown',e=>{ if(e.key==='Escape'&&view) go(null); if(view&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){ const i=PLACES.findIndex(p=>p[0]===view); go(PLACES[(i+(e.key==='ArrowRight'?1:PLACES.length-1))%PLACES.length][0]); } });
export const current=()=>view; export const start=()=>{ const h=fromHash(); if(h) render(h,true); };

stage.classList.add('placed'); letterStill(biz);
// the headline waits a moment for its own letters, never long; without them the plain serif is narrowed to the same width
{ const C=document.documentElement.classList, own=()=>{ C.remove('plainface'); C.add('lettered'); }; setTimeout(()=>{ if(!C.contains('lettered')) C.add('plainface','lettered'); },1400); (async()=>{ for(let i=0;i<400&&![...document.fonts].some(f=>/Imbue/.test(f.family));i++) await new Promise(r=>setTimeout(r,30+i)); if((await document.fonts.load('260 60px Imbue',"You’re")).length) own(); })().catch(()=>{}); }
// everything heavy, asked for at once and only after the words are painted
const CDN='https://cdn.jsdelivr.net/npm/three@0.187.0/', ahead=(href,as)=>{ const l=document.createElement('link'); l.rel=as?'preload':'modulepreload'; l.href=href; if(as){ l.as=as; l.crossOrigin=as==='fetch'?'anonymous':''; } document.head.append(l); };
const painted=Promise.race([new Promise(r=>{ try{ new PerformanceObserver((l,o)=>{ if(l.getEntriesByName('first-contentful-paint').length){ o.disconnect(); setTimeout(r); } }).observe({type:'paint',buffered:true}); }catch(e){ r(); } }),new Promise(r=>setTimeout(r,600))]);      // the words are on the glass before the engine takes the thread
let asked=false; const heavy=async()=>{ if(asked) return; asked=true; if(performance.now()>1700&&document.documentElement.classList.contains('opening')) await Promise.race([window.__early?.(),new Promise(r=>setTimeout(r,4500))]);      // a slow line: the finished picture first
   const core=document.createElement('link'); core.rel='modulepreload'; core.href=CDN+'build/three.core.min.js'; core.onload=()=>{ window.__three=true; for(const m of [matchMedia('(pointer:coarse)').matches?'avatar-phone':'avatar-desk','van']) ahead(`data/${m}.js`); }; document.head.append(core);      // models after the engine, cleaner first
  [CDN+'build/three.module.min.js',CDN+'examples/jsm/loaders/GLTFLoader.js',CDN+'examples/jsm/utils/BufferGeometryUtils.js',CDN+'examples/jsm/utils/SkeletonUtils.js',...['main','galaxy','glsl','palette','town','street','streetgeo','livery','liverymap','air','haze','earth','river-path','current','layouts','phone','layout','cast','models','filmed','kitavatar','unpack','vanenv','stroke','water','reveal','moments','moments-sky','moments-water','bytes'].map(n=>'js/'+n+'.js')].forEach(h=>ahead(h));  await painted; import('./main.js').catch(e=>{ console.error(e); window.__finished?.(); }); }; requestAnimationFrame(()=>setTimeout(heavy)); setTimeout(heavy,150);
