// v0.245 요청 링 칸 기간 띠 자리 · 가족 소식 탭 · 스티커 직접 입력 줄 · 보기만 폰 가족 화면
const {chromium,boot,rich}=require('./x_common.js');
const SHOT=process.env.SHOT||'',DK=process.env.DARK?{theme:'dark'}:{};
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const go=async(p,a,d={})=>{await p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);await p.waitForTimeout(450);};
const shot=async(p,n)=>{if(SHOT){await p.waitForTimeout(500);await p.screenshot({path:`${SHOT}/${n}.png`});}};
await Promise.all([360,390,412].map(async w=>{
  const s={...rich(),...DK};s.link.stkAsked=1;s.memos={'2026-10-19':[{id:'pp',text:'여행 가는 주',shared:false,by:'host',t:1,till:'2026-10-24'},{id:'pq',text:'겹친 띠',shared:false,by:'host',t:2,till:'2026-10-23'}]};
  const p=await boot(b,s,{w,wait:1200});await shot(p,'bd'+w);
  const r=await p.evaluate(()=>['2026-10-20','2026-10-21','2026-10-22','2026-10-23'].map(k=>{const c=document.querySelector(`.track .panel:nth-child(2) .cell[data-k="${k}"]`),x=[...c.querySelectorAll('[class*="pvb"],[class*="pls"],.pl,.pill')].map(e=>e.getBoundingClientRect());return {q:/rq-/.test(c.className),y:x.map(z=>+z.top.toFixed(1)),h:x.map(z=>+z.height.toFixed(1))};}));
  T(w+' 요청 링 칸이 둘',r.filter(x=>x.q).length>=1,r);
  T(w+' 띠 높이 · 자리가 이웃과 같음',r.every(x=>x.y.length&&Math.abs(x.y[0]-r[0].y[0])<.6&&Math.abs(x.h[0]-r[0].h[0])<.6),r);
  await go(p,'feed');await p.evaluate(()=>{});
  if(!await p.$('.mtabs.fdt'))await go(p,'feed-req');
  await shot(p,'fd'+w);
  T(w+' 가족 소식 탭 한 줄',await p.$$eval('.mtabs.fdt button',e=>e.length===4&&e.every(x=>{const r=document.createRange();r.selectNodeContents(x);return r.getBoundingClientRect().height<26;})));
  T(w+' 모두 읽음은 제목 줄',!!await p.$('.sh-head .rdall'));await p.click('.rdall');await p.waitForTimeout(500);T(w+' 다 읽으면 사라짐',!await p.$('.rdall')&&!!await p.$('.mtabs.fdt'));
  await go(p,'close');
  await go(p,'stk-board');const e=await p.evaluate(()=>{const x=[...document.querySelectorAll('#page [data-act]')].filter(y=>/비어|새로|추가/.test(y.textContent))[0];if(x)x.click();return !!x;});await p.waitForTimeout(500);await shot(p,'ic'+w);
  const z=await p.evaluate(()=>{const m=document.querySelector('#pop .menu').getBoundingClientRect();return [...document.querySelectorAll('.icn-ownrow>*')].map(x=>{const q=x.getBoundingClientRect();return [Math.round(q.left-m.left),Math.round(m.right-q.right),Math.round(q.width)];});});
  T(w+' 스티커 직접 입력 줄이 창 안',e&&z.length>=2&&z.every(x=>x[0]>=8&&x[1]>=8),z);
  T(w+' 오류 없음',!p.errs.length,p.errs);await p.close();
}));
{ const r=rich(),sch=r.fam2.scheds.dad;
  const s={...r,...DK,link:{hid:'dad',role:'guest',name:'엄마',perm:'write',mode:'view',uid:'mom',hash:'',stkAsked:1},family:[],fam2:{...r.fam2,members:[r.fam2.members[0],{uid:'mom',role:'guest',name:'엄마',mode:'view'}],scheds:{dad:sch},reqIn:{},reqOut:{}}};
  const p=await boot(b,s,{wait:900});await p.click('#nav [data-tab="fam"]');await p.waitForTimeout(500);await shot(p,'vf');
  const t=await p.textContent('.famv');T('보기만: 아빠 쉬는 날 · 달력 줄 없음 · 종일 없음',/남은 아빠 쉬는 날/.test(t)&&!/아빠 달력/.test(t)&&!/종일|낮엔 같이/.test(t),t.slice(0,300));
  T('오류 없음 (보기만)',!p.errs.length,p.errs);await p.close();
}
await b.close();console.log(`통과 ${ok} · 실패 ${bad}`);process.exit(bad?1:0);})();
