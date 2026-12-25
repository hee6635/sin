// v0.253: 기간 띠 이름 = 띠 전체 폭 (토요일 시작이면 다음 줄로) · 넓은 폰 창 폭 · 뒤 창 숨김 · 포스트잇 배경 · 좁은 폰 한 줄
const {chromium,boot,mkT,base}=require('./lib.js');
const m=(id,text,x={})=>({id,text,by:'host',shared:true,t:1,...x});
const memos={'2027-01-09':[m('e','제주도 여행 비행기 오전 10시 김포공항 앞에서 모여 출발하기',{till:'2027-01-12'})],'2027-01-15':[m('f','처제네 집들이 겸 부산 여행 그리고 해운대',{till:'2027-01-18'})],
 '2027-01-23':[m('g','캠핑',{till:'2027-01-25'})],'2027-01-28':[m('c','평창 2박3일 가족여행',{till:'2027-01-30'})],'2027-01-16':[m('k','토요일 일요일 이틀 여행',{till:'2027-01-17'})],
 '2027-01-30':[m('j','다음 달로 넘어가는 긴 이름의 여행',{till:'2027-02-03',shared:false,color:'#ffe0c7'})]};
const T0=+new Date('2027-01-10T10:00:00'),st={...base,anchor:'2027-01-02',memos};
const Q=()=>{const o={};document.querySelectorAll('#track>.panel:nth-child(2) .pvl[data-p]').forEach(e=>{const k=e.closest('.cell').dataset.k.slice(5),v=e.querySelector('.pvi'),r=e.getBoundingClientRect(),i=v&&v.getBoundingClientRect();
  const c=v&&v.cloneNode(true);if(c)c.querySelectorAll('.pcut').forEach(x=>x.remove());
  (o[e.dataset.p]=o[e.dataset.p]||{})[k]={t:(c||e).textContent.trim(),h:!!e.querySelector('.hrt'),x:i?+i.left.toFixed(1):null,ell:!!e.querySelector('.ell2'),l:r.left,r:r.right,ir:i&&i.right};});return o;};
const tap=async(p,q)=>{await p.waitForFunction(q=>document.querySelector(q),q,{timeout:8000});await p.evaluate(q=>document.querySelector(q).click(),q);};
const act=(p,a)=>p.evaluate(a=>{const e=document.createElement('button');e.dataset.act=a;document.body.appendChild(e);e.click();e.remove();},a);
(async()=>{const T=mkT();const b=await chromium.launch();
  await Promise.all([
  (async()=>{const p=await boot(b,st,{w:412,h:880,T:T0});await p.waitForTimeout(500);let q=await p.evaluate(Q);
    const c=q.c;T('목요일 시작 사흘: 이름이 다 나오고 칸마다 같은 자리에 이어짐',c['01-28'].t==='평창 2박3일 가족여행'&&!c['01-28'].ell&&c['01-29'].x!=null&&Math.abs(c['01-28'].x-c['01-29'].x)<.6,JSON.stringify(c));
    T('금요일 시작 · 긴 이름: 금요일부터 쓰고 끝에 …',q.f['01-15'].t.startsWith('처제네 집들이')&&q.f['01-15'].ell&&q.f['01-16'].t===q.f['01-15'].t&&q.f['01-16'].ir<=q.f['01-16'].r+.5&&q.f['01-17'].t==='',JSON.stringify(q.f));
    T('토요일 시작 · 긴 이름: 토요일엔 ♥ 만 · 일요일부터 이름',q.e['01-09'].t===''&&q.e['01-09'].h&&q.e['01-10'].t.startsWith('제주도 여행 비행기')&&q.e['01-10'].ell&&q.e['01-11'].x!=null,JSON.stringify(q.e));
    T('토요일 시작 · 짧은 이름: 토요일 그대로 · 일요일엔 안 나옴',q.g['01-23'].t==='캠핑'&&q.g['01-24'].t==='',JSON.stringify(q.g));
    T('토 · 일 이틀: 토요일 그대로 (한 칸에 …)',q.k['01-16'].t.startsWith('토요일')&&q.k['01-17'].t==='',JSON.stringify(q.k));
    T('마지막 줄로 넘어가는 띠: 31일부터 이름',q.j['01-30'].t===''&&q.j['01-31'].t.startsWith('다음 달로'),JSON.stringify(q.j));
    const a=JSON.stringify(q);await p.evaluate(()=>{__wx.fitDnT(document.querySelector('#view'));__wx.fitDnT(document.querySelector('#view'));});T('다시 맞춰도 그대로',JSON.stringify(await p.evaluate(Q))===a);
    await tap(p,'[data-act="next"]');await p.waitForTimeout(900);q=await p.evaluate(Q);
    T('다음 달 화면(시작한 토요일이 안 보임)에서도 31일부터 이름',q.j&&q.j['01-31'].t.startsWith('다음 달로')&&q.j['02-01'].x!=null,JSON.stringify(q.j));
    const w=await p.evaluate(async()=>{let o='';window.AndroidBridge.setWidgetData=x=>{o=x;};__wx.pushWidgetNow();await new Promise(r=>setTimeout(r,900));return JSON.parse(o).days.filter(d=>/2027-01-(09|10|16|17|23|24)/.test(d.k)).map(d=>[d.k.slice(5),(d.pl||[]).map(x=>x?[x.mv||0,x.nx||'']:0)]);}),W=Object.fromEntries(w);
    T('위젯 자료: 토요일 mv · 일요일 nx(이름) · 이틀짜리는 없음',(W['01-09']||[[]])[0][0]===1&&/제주도/.test((W['01-10']||[[]])[0][1])&&!JSON.stringify(W['01-16']).includes('[1,')&&!JSON.stringify(W['01-17']).includes('토요일'),JSON.stringify(w));
    T('오류 없음 (폰)',!p.errs.length,JSON.stringify(p.errs));await p.close();})(),
  (async()=>{const p=await boot(b,{...st,weekStart:1},{w:344,h:640,T:T0});await p.waitForTimeout(500);const q=await p.evaluate(Q);
    T('주 시작 월요일: 토요일 시작은 일요일 칸까지 이어짐',q.e['01-09'].t.startsWith('제주도')&&q.e['01-10'].x!=null&&q.e['01-11'].t==='',JSON.stringify(q.e));
    await p.evaluate(()=>{document.querySelector('[data-tab="set"]').click();});await p.waitForTimeout(400);await tap(p,'[data-act="more-look"]');await p.waitForTimeout(600);
    T('좁은 폰: 오늘 표시 색이 한 줄',await p.evaluate(()=>new Set([...document.querySelectorAll('.tdc-row .tdc')].map(e=>Math.round(e.getBoundingClientRect().top))).size===1));
    await tap(p,'#page [data-act="page-close"]');await p.waitForTimeout(500);await act(p,'more-widget');await p.waitForTimeout(600);
    T('좁은 폰: "폰 설정 따라"가 한 줄 · 칸 안에',await p.evaluate(()=>{const e=document.querySelector('[data-act="wg-theme"][data-v="system"]'),r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1&&e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth-16;}));
    T('오류 없음 (좁은 폰)',!p.errs.length,JSON.stringify(p.errs));await p.close();})(),
  (async()=>{const p=await boot(b,st,{w:707,h:823,T:T0});await p.waitForTimeout(500);
    await tap(p,'#top [data-act="open-month-picker"],[data-act="open-month-picker"]');await p.waitForTimeout(700);
    const r=await p.evaluate(()=>{const b=document.querySelector('#sheet').getBoundingClientRect();return [b.left,b.width];});T('넓은 폰: 아래 창 폭 520 · 가운데',Math.abs(r[1]-520)<1&&Math.abs(r[0]-93.5)<1,JSON.stringify(r));
    await p.evaluate(()=>{document.querySelector('#scrim').click();});await p.waitForTimeout(600);
    await p.evaluate(()=>__wx.openDay('2027-01-12'));await p.waitForTimeout(700);const op=()=>p.evaluate(()=>+getComputedStyle(document.querySelector('#sheet')).opacity);
    const o0=await op();
    await act(p,'tdc-pick');await p.waitForTimeout(700);
    const isPop=await p.evaluate(()=>document.querySelector('#pop').classList.contains('open')),o1=await op();
    T('넓은 폰: 날짜 창 위에 창이 뜨면 뒤 창 숨김',o0===1&&isPop&&o1===0,JSON.stringify([o0,isPop,o1]));
    await p.evaluate(()=>{const e=document.querySelector('#pop');e.dispatchEvent(new MouseEvent('click',{bubbles:true}));});await p.waitForTimeout(800);
    T('넓은 폰: 창을 닫으면 날짜 창이 다시 보임',!(await p.evaluate(()=>document.querySelector('#pop').classList.contains('open')))&&await op()===1);
    T('오류 없음 (넓은 폰)',!p.errs.length,JSON.stringify(p.errs));await p.close();})(),
  (async()=>{const p=await boot(b,st,{w:344,h:640,T:T0});await p.waitForTimeout(400);await tap(p,'[data-act="open-board"]');await p.waitForTimeout(700);await tap(p,'[data-act="pi-new"]');await p.waitForTimeout(700);
    const c=await p.evaluate(()=>[document.querySelector('#pop').className,getComputedStyle(document.querySelector('#pop')).backgroundColor]);T('포스트잇 쓰기: 뒤 메모가 안 비침 (불투명 배경)',/onb/.test(c[0])&&!/rgba|\/ ?0?\./.test(c[1]),JSON.stringify(c));
    T('오류 없음 (포스트잇)',!p.errs.length,JSON.stringify(p.errs));await p.close();})()]);
  await b.close();T.sum();
})();
