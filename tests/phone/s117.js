// v0.246 스티커 바로 붙기 · 떠 있는 창 끌어내려 닫기 · 화면 넘김 · 가족 메모 색과 하트 · 유찬 메모 여러 개 · 어두운 화면 카드
const {chromium,boot,rich}=require('./x_common.js');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')||'{}'));
const go=async(p,a,d={},t=600)=>{await p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);await p.waitForTimeout(t);};
const drag=async(p,x,y,dy,ms=16,n=10)=>{const c=await p.context().newCDPSession(p),s=(t,y)=>c.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y}]});await s('touchStart',y);for(let i=1;i<=n;i++){await s('touchMove',y+dy*i/n);await p.waitForTimeout(ms);}await s('touchEnd');await p.waitForTimeout(500);await c.detach();};
const box=(p,q)=>p.$eval(q,e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:innerHeight-r.bottom};});
const isOpen=(p,q)=>p.$eval(q,e=>e.classList.contains('open'));
const K='2026-10-14',cell=(p,k)=>p.evaluate(k=>document.querySelector(`.track .panel:nth-child(2) .cell[data-k="${k}"]`).click(),k);
await Promise.all([
(async()=>{ // 스티커
  const p=await boot(b,rich(),{w:390,wait:700});
  const openStk=async()=>{await p.evaluate(k=>document.querySelector(`.track .panel:nth-child(2) .cell[data-k="${k}"] .stz`).click(),K);await p.waitForTimeout(500);};
  await openStk();const n0=await p.$$eval('#pop .sdr2',l=>l.length);
  T('아래 버튼은 붙이기 하나 · 톱니는 위',await p.evaluate(()=>document.querySelectorAll('#pop .sdfoot button').length===1&&!!document.querySelector('#pop .sdh .sdgear')));
  T('전부 떼기는 2개 이상일 때',(n0>=2)===!!(await p.$('#pop .sdh .sdall')),n0);
  T('붙이기 전엔 반복 · 알림 칩 없음',!(await p.$('#pop .sdrep')));
  await p.click('#pop [data-act="sd-add"]');await p.waitForTimeout(400);
  T('빈 칸은 "새로" 하나',await p.$$eval('#pop .sgrid button.emp',l=>l.length)<=1);
  await p.click('#pop [data-act="sp-fill"]');await p.waitForTimeout(400);
  T('새 스티커: 취소 버튼 · 안내 줄 없음 · 내 것이 맨 앞',await p.evaluate(()=>!document.querySelector('#pop [data-act="icn-cancel"]')&&!document.querySelector('#pop .icn-top')&&document.querySelector('#pop .icn-tabs button').textContent==='내 것'));
  await p.click('#pop [data-act="icn-pick"] >> nth=3');await p.waitForTimeout(600);
  const s=await st(p),d=s.stamps.defs.find(x=>(x.dates||[]).includes(K)&&!rich().stamps.defs.some(y=>y.id===x.id&&(y.dates||[]).includes(K)));
  T('등록 화면 없이 이날만 · 1번으로 바로 붙음',!!d&&(d.rep||'none')==='none'&&(d.times||1)===1&&!(await isOpen(p,'#page')),d);
  T('그 줄에만 반복 · 알림 칩',await p.$$eval('#pop .sdrep',l=>l.length)===1&&await p.$$eval('#pop .sdr2',l=>l.length)===n0+1);
  await p.click('#pop .sdrep');await p.waitForTimeout(600);T('칩을 누르면 등록 화면',!!(await p.$('#page.open .srpg')));
  await p.click('#page .pg-h .bk');await p.waitForTimeout(700);
  await p.evaluate(()=>window.__onBack());await p.waitForTimeout(400);if(!(await isOpen(p,'#pop')))await openStk();
  T('다시 열면 칩이 없음',!(await p.$('#pop .sdrep')));
  await p.click('#pop [data-act="sd-more"] >> nth=0');await p.waitForTimeout(400);
  T('⋯ 메뉴: 고치기가 먼저 · 닫기 없음',await p.evaluate(()=>{const l=[...document.querySelectorAll('#pop .menu>.mi')];return l[0].dataset.act==='sd-edit'&&!l.some(x=>/^닫기|전부/.test(x.textContent.trim()));}));
  // 끌어내려 닫기
  let m=await box(p,'#pop .menu');await drag(p,190,m.y+20,60,20,12);T('조금 끌면 제자리',await isOpen(p,'#pop')&&Math.abs((await box(p,'#pop .menu')).y-m.y)<2);
  await drag(p,190,m.y+20,m.h*.6,16);T('⋯ 메뉴를 끌어내리면 스티커 창으로',await isOpen(p,'#pop')&&!!(await p.$('#pop .sdr2'))&&!(await p.$('#pop .sdmh')));
  await p.waitForTimeout(400);m=await box(p,'#pop .menu');await drag(p,190,m.y+20,m.h*.6,16);T('많이 끌면 닫힘',!(await isOpen(p,'#pop')));
  await openStk();m=await box(p,'#pop .menu');await drag(p,190,m.y+20,Math.min(100,m.h/3),1,4);T('빠르게 튕기면 닫힘',!(await isOpen(p,'#pop')));
  await p.waitForTimeout(400);await openStk();T('닫힌 뒤 다시 열면 그 자리',Math.abs((await box(p,'#pop .menu')).y-m.y)<2);
  T('오류 없음(스티커)',!p.errs.length,p.errs);await p.close();
})(),
(async()=>{ // 떠 있는 창 · 화면 넘김 · 유찬
  const s0=rich();const f2=(s0.family||[]).find(x=>x.id==='f2');f2.notes={[K]:'옛 메모 한 줄'};
  const p=await boot(b,s0,{w:390,wait:700});
  await go(p,'feed-req');let m=await box(p,'#sheet');
  T('가족 소식은 떠 있는 창 (옆 · 아래 8px) · ✕ 없음',Math.abs(m.x-8)<1&&Math.abs(m.b-8)<1&&!/✕/.test(await p.$eval('#sheet .sh-head',e=>e.textContent)),m);
  await drag(p,190,m.y+20,m.h*.6);T('끌어내려 닫힘',!(await isOpen(p,'#sheet')));
  await cell(p,K);await p.waitForTimeout(1100);m=await box(p,'#sheet');T('날짜 창은 달력 한 줄 아래 · 탭 위 (v0.247)',m.x===0&&m.y>120&&m.y<260&&m.b>=0&&m.b<90,m);
  await drag(p,120,m.y+40,320);await p.waitForTimeout(400);T('날짜 창을 끌어내리면 달력이 펼쳐짐',!(await isOpen(p,'#sheet'))&&!(await p.$('#app.fold')));
  await go(p,'more-look',{},100);T('넘기는 중엔 뒤 화면을 덮는 그늘',await p.$$eval('.pgdim',l=>l.length)===1);
  await p.waitForTimeout(700);T('넘긴 뒤 남는 것 없음',await p.$$eval('.pgdim,.pgghost',l=>l.length)===0);
  await p.evaluate(()=>{document.querySelector('#page .pg-b').scrollTop=60;});
  await go(p,'fam-mancal',{id:'f2'},120);T('페이지 → 페이지: 앞 화면이 뒤에서 같이 밀림',await p.$$eval('.pgghost',l=>l.length)===1);
  await p.waitForTimeout(800);T('옮긴 앞 화면은 사라짐',await p.$$eval('.pgghost',l=>l.length)===0);
  T('머리는 한 줄 (달 + 작은 이름)',await p.evaluate(()=>document.querySelectorAll('#page .pg-h').length===1&&/2026\.10/.test(document.querySelector('#page .pg-h').textContent)&&/달력/.test(document.querySelector('#page .pg-h small').textContent)));
  T('달력에 옛 메모 한 줄',await p.$eval(`#vcsl .cell[data-k="${K}"] .pill-wrap`,e=>e.textContent)==='옛 메모 한 줄');
  await p.evaluate(k=>document.querySelector(`#vcsl .cell[data-k="${k}"]`).click(),K);await p.waitForTimeout(1100);
  await p.fill('#manNote','우산');await p.click('#sheet [data-act="man-note"]');await p.waitForTimeout(400);
  T('메모를 더해도 창이 열려 있고 카드 두 개',await isOpen(p,'#sheet')&&await p.$$eval('#sheet .mcard',l=>l.map(x=>x.textContent.trim()).join())==='옛 메모 한 줄,우산');
  await p.click('#sheet [data-act="mn-tap"] >> nth=0');await p.waitForTimeout(300);await p.fill('#manNoteE','고친 메모');await p.click('#sheet [data-act="mn-save"]');await p.waitForTimeout(400);
  T('눌러서 고치기',JSON.stringify((await st(p)).family.find(x=>x.id==='f2').notes[K])==='["고친 메모","우산"]');
  await p.click('#sheet [data-act="mn-tap"] >> nth=1');await p.waitForTimeout(300);await p.click('#sheet [data-act="mn-del"]');await p.waitForTimeout(400);
  T('지우기',JSON.stringify((await st(p)).family.find(x=>x.id==='f2').notes[K])==='["고친 메모"]');
  await p.click('#sheet .fhd .fgr');await p.waitForTimeout(500);
  await p.click('#sheet,#page .pg-h .bk',{timeout:3000}).catch(()=>{});await p.waitForTimeout(600);
  T('오류 없음(창)',!p.errs.length,p.errs);await p.close();
})(),
(async()=>{ // 메모 색 · 하트 · 어두운 화면
  const s0=rich();s0.theme='dark';s0.memos[K]=[{id:'q1',text:'💜 하트 흉내',shared:false,by:'host',t:1},{id:'q2',text:'가족 메모',shared:true,by:'host',t:2,pc:'#d6f5df'}];
  const p=await boot(b,s0,{w:390,wait:700});
  T('가족 메모 색은 기간이 없어도 남음',(await st(p)).memos[K].find(x=>x.id==='q2').pc==='#d6f5df');
  T('달력: 개인 메모 앞 💜 는 안 보임',!/💜/.test(await p.$eval(`.track .panel:nth-child(2) .cell[data-k="${K}"]`,e=>e.textContent)));
  await cell(p,K);await p.waitForTimeout(1100);
  T('날짜 창: 가족 메모에만 하트',await p.evaluate(()=>[...document.querySelectorAll('#sheet .mcard')].every(e=>!!e.querySelector('.hrt')===e.classList.contains('fam'))));
  const lum=q=>p.$eval(q,e=>{const c=getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number);return c[0]+c[1]+c[2];});
  T('어두운 화면: 카드가 바탕보다 밝음',await lum('#sheet .dsbody .memsec')>await lum('#sheet .dsbody')+20,[await lum('#sheet .dsbody .memsec'),await lum('#sheet .dsbody')]);
  T('근무 줄: 더보기가 맨 끝',await p.evaluate(()=>{const l=[...document.querySelectorAll('#sheet .shsec .tchip')],i=l.findIndex(e=>/더보기/.test(e.textContent));return i<0||i===l.length-1;}));
  T('오류 없음(메모)',!p.errs.length,p.errs);await p.close();
})()]);
console.log(ok,'통과',bad,'실패');await b.close();if(bad)process.exit(1);})();
