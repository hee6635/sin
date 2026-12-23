// v0.248 근무 그림: 기본은 글자 · 설정에서 그림으로 · 이름으로 저절로 짝 · 직접 고르기 · 요청 링 · 빨간 점 · 가족 · 위젯 데이터 · 저장/불러오기
const {chromium,boot,rich}=require('./x_common.js');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const W=(p,t)=>p.waitForTimeout(t),C='.track .panel:nth-child(2) .cell[data-k="';
const pic=(p,k)=>p.evaluate(s=>{const c=document.querySelector(s),i=c.querySelector('.bpi');return i?i.getAttribute('src').replace(/^shift\/|\.png$/g,'')+(i.complete&&i.naturalWidth?'':'!못 읽음'):(c.querySelector('.badge')||{textContent:''}).textContent.trim();},C+k+'"]');
const go=(p,a,d={})=>p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')));
const base=()=>{const s=rich();s.link=Object.assign(s.link||{},{stkAsked:1});return s;};
await Promise.all([
(async()=>{   // 기본 글자 → 설정에서 그림 → 다시 글자
  const p=await boot(b,base(),{w:390,wait:700});
  T('기본은 글자',!(await p.$('.bpi'))&&await pic(p,'2026-10-11')==='주');
  await go(p,'type-edit-page',{s:'주'});await W(p,300);T('글자일 때는 그림 고르는 줄 없음',!(await p.$('.picrow')));await p.evaluate(()=>window.__onBack());await W(p,400);
  await go(p,'more-look');await W(p,500);
  const seg=await p.evaluate(()=>[...document.querySelectorAll('#page [data-act="shiftpic"]')].map(x=>x.textContent+(x.classList.contains('on')?'*':'')));T('설정 › 화면에 글자 · 그림',seg.join()==='글자*,그림',seg);
  await p.click('#page [data-act="shiftpic"][data-v="1"]');await W(p,500);T('저장됨',(await st(p)).shiftPic===true);
  await p.evaluate(()=>window.__onBack());await W(p,500);
  T('주간 · 야간 · 휴무 그림',[await pic(p,'2026-10-11'),await pic(p,'2026-10-14'),await pic(p,'2026-10-12')].join()==='day,night,off',[await pic(p,'2026-10-11'),await pic(p,'2026-10-14'),await pic(p,'2026-10-12')]);
  T('바꾼 날 빨간 점은 그대로',await p.evaluate(s=>!!document.querySelector(s+' .badge.pic .dot'),C+'2026-10-14"]'));
  T('요청 링은 그대로 · 동그란 모양',await p.evaluate(s=>{const e=document.querySelector(s+' .badge.pic'),c=getComputedStyle(e);return /rgb/.test(c.boxShadow)&&c.borderTopLeftRadius==='50%';},C+'2026-10-22"]'));
  T('그림이 칸 안에 있음 · 메모와 안 겹침',await p.evaluate(()=>[...document.querySelectorAll('.track .panel:nth-child(2) .cell .bpi')].every(i=>{const r=i.getBoundingClientRect(),c=i.closest('.cell').getBoundingClientRect();return r.left>=c.left&&r.right<=c.right&&r.top>=c.top&&r.bottom<=c.bottom&&r.width>14;})));
  await p.evaluate(s=>document.querySelector(s).click(),C+'2026-10-14"]');await W(p,700);
  T('날짜 창 알약 · 고르기도 그림',await p.evaluate(()=>!!document.querySelector('#sheet .sh-pill .bpi')&&document.querySelectorAll('#sheet .tchips .bpi').length>=3));
  await p.evaluate(()=>window.__onBack());await W(p,500);
  await p.click('#nav [data-tab="fam"]');await W(p,600);T('가족 시간표도 그림',await p.evaluate(()=>document.querySelectorAll('#view .bpi').length>10));
  await go(p,'more-look');await W(p,400);await p.click('#page [data-act="shiftpic"][data-v="0"]');await W(p,300);await p.evaluate(()=>window.__onBack());await W(p,400);await p.click('#nav [data-tab="cal"]');await W(p,500);
  T('글자로 되돌리면 그대로',!(await p.$('#view .bpi'))&&await pic(p,'2026-10-11')==='주');
  T('오류 없음(설정)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{   // 이름으로 짝짓기 (근무 이름 → 그림 · 짝이 없으면 글자)
  const L={'데이':'day','D':'day','주간근무':'day','나이트':'night','N':'night','이브닝':'eve','E':'eve','중번':'eve','미드':'mid','M':'mid','오프':'off','OFF':'off','쉬는 날':'off','비번':'sleep','당직':'duty','온콜':'call','킵':'keep','연차':'vac','여름휴가':'vac','반차':'half','공가':'gong','병가':'sick','신청':'want','경조사':'event','교육':'edu','유치원':'school','출장':'out','파견':'help','대근':'sub','파트':'part','잔업':'over','재택':'home','외래':'clinic','이송':'move','연구':'lab','휴일근무':'extra','새벽':'early','격일':'full','야근':'night','휴일':'off','constructor':'constructor','초번':'초번','말번':'말번','DE':'DE'},N=Object.keys(L);
  const out={};
  for(let i=0;i<N.length;i+=20){const s=base();s.shiftPic=true;s.types=[{k:'주',name:'주간',color:'v:day',rest:false},{k:'휴',name:'휴무',color:'',rest:true},{k:'야',name:'야간',color:'v:night',rest:false}];s.overrides={};s.memos={};s.requests=[];
    N.slice(i,i+20).forEach((n,j)=>{s.types.push({k:'t'+j,name:n,color:'#ffe0b2',rest:false});s.overrides['2026-10-'+String(j+5).padStart(2,'0')]='t'+j;});
    const p=await boot(b,s,{w:390,wait:600});for(let j=0;j<Math.min(20,N.length-i);j++){const v=await pic(p,'2026-10-'+String(j+5).padStart(2,'0'));out[N[i+j]]=v==='t'+j?N[i+j]:v;}await p.close();}
  const X=N.filter(n=>out[n]!==L[n]).map(n=>[n,out[n],L[n]]);T('이름 '+N.length+'개가 맞는 그림으로',!X.length,X);})(),
(async()=>{   // 직접 고르기
  const s=base();s.shiftPic=true;s.types.push({k:'말',name:'말번',color:'#f1dc8f',rest:false});s.overrides['2026-10-16']='말';
  const p=await boot(b,s,{w:390,wait:700});T('짝이 없으면 글자 동그라미',await pic(p,'2026-10-16')==='말');
  await go(p,'type-edit-page',{s:'말'});await W(p,400);
  let r=await p.evaluate(()=>({n:document.querySelectorAll('.picrow button').length,on:(document.querySelector('.picrow .on')||{dataset:{}}).dataset.v,all:[...document.querySelectorAll('.picrow .bpi')].every(i=>i.naturalWidth===144)}));
  T('그림 30개 + 글자 · 지금은 글자가 골라짐',r.n===31&&r.on==='-'&&r.all,r);
  await p.evaluate(()=>{document.querySelector('.picrow').scrollLeft=200;document.querySelector('.picrow [data-v="keep"]').click();});await W(p,150);
  r=await p.evaluate(()=>({on:document.querySelector('.picrow .on').dataset.v,pv:document.querySelector('#tdPrev .bpi').getAttribute('src')}));T('고르면 위 미리보기도 바뀜',r.on==='keep'&&/keep/.test(r.pv),r);
  await p.evaluate(()=>document.querySelector('[data-act="type-kind"][data-v="1"]').click());await W(p,150);T('다른 것을 바꿔도 고른 그림은 그대로',await p.evaluate(()=>document.querySelector('.picrow .on').dataset.v)==='keep');
  await p.evaluate(()=>document.querySelector('[data-act="type-kind"][data-v="0"]').click());await W(p,150);
  await p.evaluate(()=>document.querySelector('[data-act="type-save"]').click());await W(p,700);T('저장하면 달력에 그 그림',await pic(p,'2026-10-16')==='keep',await pic(p,'2026-10-16'));
  T('저장 값에 남음',(await st(p)).types.find(t=>t.k==='말').pic==='keep');
  // 짝이 있는 근무를 글자로
  await go(p,'type-edit-page',{s:'주'});await W(p,300);T('짝지은 그림이 맨 앞 · 골라짐',await p.evaluate(()=>{const f=document.querySelector('.picrow button');return f.dataset.v==='day'&&f.classList.contains('on');}));
  await p.evaluate(()=>{document.querySelector('.picrow [data-v="-"]').click();document.querySelector('[data-act="type-save"]').click();});await W(p,700);T('글자로 고르면 글자',await pic(p,'2026-10-11')==='주',await pic(p,'2026-10-11'));
  await go(p,'type-edit-page',{s:'주'});await W(p,300);await p.evaluate(()=>{document.querySelector('.picrow [data-v="day"]').click();document.querySelector('[data-act="type-save"]').click();});await W(p,700);
  T('원래 짝으로 돌리면 따로 저장 안 함',await pic(p,'2026-10-11')==='day'&&(await st(p)).types.find(t=>t.k==='주').pic===undefined);
  // 새로 만들며 이름을 치면 그림이 따라옴
  await go(p,'type-new-page');await W(p,300);await p.fill('#tdName','대근');await W(p,100);
  T('이름을 치면 맞는 그림이 바로',await p.evaluate(()=>document.querySelector('#tdPrev .bpi')&&/sub/.test(document.querySelector('#tdPrev .bpi').getAttribute('src'))&&document.querySelector('.picrow button').dataset.v==='sub'&&document.activeElement.id==='tdName'));
  T('오류 없음(고르기)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{   // 위젯 데이터 · 가족에게 가는 값 · 백업 · 이상한 값
  const s=base();s.shiftPic=true;s.types.push({k:'말',name:'말번',color:'#f1dc8f',rest:false,pic:'lab'},{k:'이',name:'이상',color:'#f1dc8f',rest:false,pic:'../x'});s.overrides['2026-10-16']='말';s.overrides['2026-10-17']='이';
  const p=await boot(b,s,{w:390,wait:700});
  T('없는 그림 이름은 버림 → 글자',await pic(p,'2026-10-17')==='이'&&await pic(p,'2026-10-16')==='lab');
  const j=async()=>JSON.parse(await p.evaluate(async()=>{let o='';window.AndroidBridge.setWidgetData=x=>{o=x;};window.__wx.pushWidgetNow();await new Promise(r=>setTimeout(r,900));return o;}));
  let w=await j(),D=k=>w.days.find(x=>x.k===k);T('위젯 내 근무에 그림 이름',D('2026-10-16').pc==='lab'&&D('2026-10-14').pc==='night'&&D('2026-10-12').pc==='off'&&!D('2026-10-17').pc,[D('2026-10-16'),D('2026-10-12')]);
  const pp=w.people||w.ppl||[];T('위젯 가족 근무에도',pp.length>0&&pp.some(x=>x.pm&&Object.values(x.pm).includes('night')),pp.map(x=>x.pm));
  await go(p,'more-look');await W(p,300);await p.click('#page [data-act="shiftpic"][data-v="0"]');await W(p,400);w=await j();T('글자일 때는 위젯에 그림 이름 없음',!/"pc"|"pm"/.test(JSON.stringify(w)));
  T('오류 없음(위젯)',!p.errs.length,p.errs);await p.close();
  for(const v of [undefined,null,'1',1,{}]){const s2=base();s2.shiftPic=v;s2.types.forEach(t=>{t.pic=v;});const q=await boot(b,s2,{w:360,wait:500});T('이상한 값 '+JSON.stringify(v)+' → 글자로 켜짐',!q.errs.length&&!(await q.$('.bpi'))&&await pic(q,'2026-10-11')==='주',q.errs);await q.close();}})(),
(async()=>{   // 어두운 화면 · 좁은 폭 · 칸 채우기 · 동료 근무표는 글자
  const s=base();Object.assign(s,{shiftPic:true,theme:'dark',calLook:'fill'});const p=await boot(b,s,{w:340,wait:700});
  T('칸 채우기: 칸 색은 그대로',await p.evaluate(s=>{const c=document.querySelector(s);return [c,...c.querySelectorAll('*')].some(e=>[null,'::before','::after'].some(x=>{const m=getComputedStyle(e,x);return /rgb|color/.test(m.backgroundColor)&&!/rgba\(0, 0, 0, 0\)/.test(m.backgroundColor);}));},C+'2026-10-11"]'));
  await go(p,'go-colleague');await W(p,700);T('동료 근무표(작은 칸)는 글자',await p.evaluate(()=>document.querySelectorAll('#page .badge').length>50&&!document.querySelector('#page .bpi')));
  T('오류 없음(어둡게)',!p.errs.length,p.errs);await p.close();})()
]);
console.log(`s119: ${ok} 통과 ${bad} 실패`);await b.close();process.exit(bad?1:0);})();
