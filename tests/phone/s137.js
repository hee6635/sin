// v0.264: 가족 시간표 [오늘 가운데 · 주 단위]가 한 번에 미끄러짐 · 근무표 없는 폰은 가족 것만
const {chromium,boot,mkT,base}=require('./lib.js');const SH=process.env.SHOT||'';const J=JSON.stringify,cl=o=>JSON.parse(J(o));
const fam=[{id:'f1',name:'유찬',kind:'student',vac:[],color:'#ec4899'},{id:'f2',name:'엄마',kind:'work',days:[1,2,3,4,5],color:'#2f6bf0'}];
const E0={...base,family:fam,addons:{...base.addons,together:true}},PERS={...E0,personal:true,pers:[{f:'1900-01-01',t:''}],overrides:{}};
(async()=>{const T=mkT();const b=await chromium.launch();
 const mk=async(st,o={})=>{const p=await boot(b,cl(st),{w:412,h:892,fold:true,...o});p.E=(f,a)=>p.evaluate(f,a);p.W=ms=>p.waitForTimeout(ms);p.shot=async n=>{if(SH)await p.screenshot({path:`${SH}/${n}.png`});};await p.click('#nav [data-tab="fam"]');await p.W(700);return p;};
 const end=async(p,n)=>{T(n+': 오류 없음',!p.errs.length,p.errs.join('|'));await p.close();};
 // 오늘 칸의 화면 위치를 프레임마다 적음
 const rec=(p,v,again)=>p.E(([v,again])=>new Promise(r=>{const out=[],tab=document.querySelector('.famv'),t0=performance.now();const q=()=>{const s=document.querySelector('#fgs'),w=s.clientWidth/7,h=[...s.querySelectorAll('.fh')].find(e=>e.classList.contains('tdc'));const pi=document.querySelector('.fmode>.npind');
    return {t:performance.now()-t0,x:(h.getBoundingClientRect().left-s.getBoundingClientRect().left)/w,o:+getComputedStyle(s).opacity*+getComputedStyle(s.parentElement).opacity,p:pi?pi.getBoundingClientRect().left:0};};
   out.push(q());document.querySelector(`.fmode [data-v="${v}"]`).click();let did=0;
   const f=()=>{const now=performance.now()-t0;out.push(q());if(again&&!did&&now>150){did=1;document.querySelector(`.fmode [data-v="${again}"]`).click();}if(now<1000)requestAnimationFrame(f);else r({out,same:tab.isConnected,m:document.querySelector('#fgs').dataset.m,on:document.querySelector('.fmode .on').dataset.v,fw:__wx.S.famWk,title:document.querySelector('#fwkT').textContent});};requestAnimationFrame(f);}),[v,again||'']);
 const chk=(n,r,x0,x1)=>{const X=r.out.map(a=>a.x),dir=Math.sign(x1-x0);let back=0,jump=0;for(let i=1;i<X.length;i++){if((X[i]-X[i-1])*dir<-.03)back++;const dt=Math.max(16,r.out[i].t-r.out[i-1].t);jump=Math.max(jump,Math.abs(X[i]-X[i-1])/dt*16);}
   T(n+': 시작 · 끝 자리',Math.abs(X[0]-x0)<.05&&Math.abs(X[X.length-1]-x1)<.05,J([X[0],X[X.length-1]]));
   T(n+': 첫 프레임에 안 튐 · 되돌아가지 않음 · 중간 자리가 있음',Math.abs(X[1]-x0)<Math.abs(x1-x0)*.35+.05&&!back&&X.filter(x=>Math.abs(x-x0)>.1&&Math.abs(x-x1)>.1).length>=4,J([X.slice(0,6).map(x=>+x.toFixed(2)),back,+jump.toFixed(2)]));
   T(n+': 흐려지지 않음 · 화면을 새로 안 그림',r.out.every(a=>a.o===1)&&r.same);};
 await Promise.all([
 (async()=>{const n='모션',p=await mk(E0,{T:undefined});   // 2026-10-12(월): 가운데 = 3번 칸, 주 단위 = 1번 칸
   let r=await rec(p,'w');chk('가운데 → 주 단위',r,3,1);T(n+': 저장 · 제목',r.m==='w'&&r.on==='w'&&r.fw==='w'&&r.title==='10월 11일 ~ 17일',J(r.title));
   const P=r.out.map(a=>a.p);T(n+': 알약도 미끄러짐',P[P.length-1]>P[0]+20&&P.filter(x=>x>P[0]+3&&x<P[P.length-1]-3).length>=3,J(P.filter((_,i)=>i%6===0).map(Math.round)));
   r=await rec(p,'c');chk('주 단위 → 가운데',r,1,3);
   r=await rec(p,'w','c');const X=r.out.map(a=>a.x);let mx=0;for(let i=1;i<X.length;i++)mx=Math.max(mx,Math.abs(X[i]-X[i-1])/Math.max(16,r.out[i].t-r.out[i-1].t)*16);T(n+': 움직이는 중에 다시 눌러도 이어짐',Math.abs(X[X.length-1]-3)<.05&&mx<.9&&r.m==='c',J([mx,r.m]));
   await p.E(()=>{const s=document.querySelector('#fgs');s.scrollLeft+=14*s.clientWidth/7;});await p.W(500);r=await rec(p,'c');chk('두 주 넘긴 뒤 오늘로',r,-11,3);T(n+': 제목도 오늘로',r.title==='10월 9일 ~ 15일',r.title);
   await p.E(()=>{const s=document.querySelector('#fgs');s.scrollLeft+=7*s.clientWidth/7;});await p.W(500);T(n+': 그 뒤에도 쓸면 제목이 바뀜',await p.E(()=>document.querySelector('#fwkT').textContent)==='10월 16일 ~ 22일');await end(p,n);})(),
 (async()=>{const n='모션 줄이기',p=await mk(E0);await p.emulateMedia({reducedMotion:'reduce'});const r=await rec(p,'w');T(n+': 바로 바뀜',Math.abs(r.out[1].x-1)<.05,J(r.out[1].x));await end(p,n);})(),
 ...[['412',PERS,{}],['344 큰 글씨 어둡게',{...PERS,fontScale:120,theme:'dark'},{w:344,h:760}],['근무표 안 만든 폰',{...E0,myset:false,noPat:true,patternName:'',overrides:{}},{}]].map(async([m,st,o],i)=>{const n='개인 캘린더 + 가족 '+m,p=await mk(st,o);
   const r=await p.E(()=>({c:[...document.querySelectorAll('.nc.fc2')].map(e=>e.innerText.split('\n')[1]||e.innerText),fn:[...document.querySelectorAll('.fgn .fn')].map(e=>e.textContent),none:/없음/.test(document.querySelector('.ftt').innerText),lr:document.querySelectorAll('.fc.tdc.lr').length,lg:document.querySelector('.flg').innerText,all:document.querySelectorAll('.fh.all').length,tg:document.querySelectorAll('.tg-chip.all').length}));
   T(n+': 나 카드 · 나 줄 없음',r.c.length===2&&r.fn.length===2&&!r.none&&!r.fn.some(x=>/^나/.test(x))&&r.lr===1,J(r));T(n+': 가족이 다 쉬는 날이 노랗게 · 같이 쉬는 날 목록에도',r.all>5&&r.tg>=3&&!/낮엔/.test(r.lg),J(r));await p.shot('p'+i);await end(p,n);}),
 (async()=>{const n='근무표 있는 폰',p=await mk(E0);const r=await p.E(()=>[document.querySelectorAll('.nc.fc2').length,document.querySelectorAll('.fgn .fn').length,document.querySelector('.fgn .fn').textContent,/낮엔/.test(document.querySelector('.flg').innerText)]);T(n+': 나 카드 · 줄 그대로',J(r)==='[3,3,"나",true]',J(r));await p.shot('me');await end(p,n);})(),
 (async()=>{const n='다음 주에 근무표로 돌아감',p=await mk({...E0,personal:true,overrides:{},pers:[{f:'1900-01-01',t:'2026-10-19'}]});const r=await p.E(()=>document.querySelector('.fgn .fn').textContent);T(n+': 앞으로 근무가 있으면 나 줄은 남음',r==='나',r);await end(p,n);})()]);
 await b.close();T.sum();})();
