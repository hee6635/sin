// v0.261: 특보 카드(얼마나 · 할 일 · 아랫줄) · 공유할 때 한 달이 다 보임(찍을 땐 원래 크기) · 위젯 설정 줄 · 어두운 포스트잇 · 가족 나 카드 가운데 · 패턴 판 · 말 맞추기
const {chromium,boot,mkT,base}=require('./lib.js');const SH=process.env.SHOT||'';
const KST=(y,mo,d,h)=>Date.UTC(y,mo-1,d,h-9),p2=n=>String(n).padStart(2,'0');
const raw=(c,l,pcp)=>{const h={};for(let d=29;d<=31;d++)for(let x=0;x<24;x++)h[`202610${p2(d)}${p2(x)}`]=[x>9&&x<16?3:1,pcp?90:10,pcp?1:0,1,pcp,x<12?9:11,50];return {v:1,r:c,n:'',s:{b:'202610300500',h,n:{}},m:{b:'',d:{}},a:{b:'',d:{'20261030':[1,1]}},q:{t:'2026-10-30 05:00',p10:20,p25:6,st:'효곡동'},w:{t:'202610300500',l}};};
(async()=>{const T=mkT();const b=await chromium.launch();
 const wx=async(n,l,pcp,want,o={},st={})=>{
  const routes=[['https://asia-northeast3-demo-wx.cloudfunctions.net/wx**',r=>{const cs=(new URL(r.request().url()).searchParams.get('r')||'').split(',');r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(cs.length>1?{list:cs.map(c=>raw(c,l,pcp))}:raw(cs[0],l,pcp))});}]];
  const p=await boot(b,{...base,anchor:'2026-10-30',shiftTimes:{'주':{start:'07:00',end:'19:00'},'야':{start:'19:00',end:'07:00'}},addons:{...base.addons,wx:true},wx:{home:'4711158000',work:'4711162000',fw:{},nm:{'4711158000':'효곡동','4711162000':'제철동'}},...st},{tz:'Asia/Seoul',T:KST(2026,10,30,5),cfg:"window.FIREBASE_CONFIG={projectId:'demo-wx',apiKey:'x',authDomain:'x',appId:'x'};",routes,w:412,h:900,...o});
  await p.waitForTimeout(2300);await p.evaluate(()=>__wx.openDay('2026-10-30'));await p.waitForTimeout(700);if(SH)await p.screenshot({path:`${SH}/${n}-day.png`});
  const c=await p.evaluate(()=>{const e=document.querySelector('#wxDay');return {t:e.innerText,ov:e.scrollWidth>e.clientWidth+1};});
  await p.evaluate(()=>document.querySelector('#wxDay').click());await p.waitForTimeout(1200);if(SH)await p.screenshot({path:`${SH}/${n}-wx.png`});
  const r=await p.evaluate(()=>{const e=document.querySelector('#pop .wxk');return {t:[...e.querySelectorAll('b,small')].map(x=>x.innerText.trim()),c:e.className,ov:e.scrollWidth>e.clientWidth+1};});
  T(n+': 특보 카드 글',JSON.stringify(r.t)===JSON.stringify(want.t)&&r.c.includes(want.c)&&!r.ov,JSON.stringify(r));
  T(n+': 날짜 창 카드 = 이름 + 윗줄만 · 안 넘침',c.t.includes(want.t[0])&&c.t.includes(want.t[1])&&!/평균 바람|한 시간 비/.test(c.t)&&!c.ov,JSON.stringify(c));
  T(n+': 오류 없음',!p.errs.length,p.errs.join('|'));await p.close();};
 const W1='평균 바람: 출근 때 9m · 퇴근 때 11m';
 const run=async(n,o,st={})=>{const fam=[{id:'yc',name:'유찬',color:'#10b981',kind:'student',days:[1,2,3,4,5],start:'08:30',end:'15:00',holOff:true,vac:[],team:0,notes:{},sdefs:[]}];
  const p=await boot(b,{...base,family:fam,...st},{...o,fold:true});const W=ms=>p.waitForTimeout(ms),E=(f,a)=>p.evaluate(f,a),shot=x=>SH?p.screenshot({path:`${SH}/${n}-${x}.png`}):0;
  // 가족 나 카드
  await E(()=>document.querySelector('#nav [data-tab="fam"]').click());await W(700);await shot('fam');
  let r=await E(()=>[...document.querySelectorAll('.now.fams>.nc')].map(c=>{const R=c.getBoundingClientRect(),k=[...c.children].filter(e=>e.getBoundingClientRect().height&&getComputedStyle(e).position!=='absolute').map(e=>e.getBoundingClientRect());return [Math.round(k[0].top-R.top),Math.round(R.bottom-Math.max(...k.map(q=>q.bottom)))];}));
  T(n+': 나 카드 내용이 위아래 가운데',Math.abs(r[0][0]-r[0][1])<=3,JSON.stringify(r));
  await E(()=>{window.AndroidBridge=window.AndroidBridge||{};window.AndroidBridge.setWidgetData=()=>{};});
  await E(()=>document.querySelector('#nav [data-tab="set"]').click());await W(500);
  // 위젯 설정
  await E(()=>document.querySelector('[data-act="more-widget"]').click());await W(700);await shot('widget');
  r=await E(()=>{const P=document.querySelector('#page');return {row:P.querySelectorAll('.prow .npi svg').length,cap:[...P.querySelectorAll('.pg-cap')].map(e=>e.innerText.trim()),look:[...P.querySelectorAll('[data-act="wg-look"]')].map(e=>e.innerText.trim()),on:P.querySelectorAll('.npseg button.on').length,ov:[...P.querySelectorAll('.prow')].some(e=>e.scrollWidth>e.clientWidth+1),rg:P.querySelector('#wgAlpha').getBoundingClientRect().width};});
  T(n+': 위젯 설정 = 그림 있는 줄 5개 · 이름 둘 · 고른 것 4개 · 안 넘침',r.row===5&&r.cap.join()==='모양,한 달 위젯'&&r.look.join()==='동그라미,칸 채우기'&&r.on===4&&!r.ov&&r.rg>80,JSON.stringify(r));
  await E(()=>document.querySelector('[data-act="wg-look"][data-v="circle"]').click());await W(300);T(n+': 위젯 달력 모양 저장',await E(()=>__wx.S.widget.look==='circle'&&document.querySelector('[data-act="wg-look"][data-v="circle"]').classList.contains('on')));
  await E(()=>window.__onBack());await W(600);
  // 패턴 판
  await E(()=>document.querySelector('[data-act="more-pattern"]').click());await W(700);T(n+': "공휴일엔 쉬기"',await E(()=>/공휴일엔 쉬기/.test(document.querySelector('#page').innerText)&&!/쉬어요/.test(document.querySelector('#page').innerText)));
  await E(()=>document.querySelector('#page [data-act="padd"]').click());await W(800);await shot('pat');
  r=await E(()=>{const e=document.querySelector('.patbar'),R=e.getBoundingClientRect(),P=document.querySelector('#page').getBoundingClientRect(),q=document.querySelector('#page .pg-b');q.scrollTop=1e6;const L=[...q.querySelectorAll('.prow')].pop().getBoundingClientRect();return {l:R.left-P.left,r:P.right-R.right,b:P.bottom-R.bottom,rad:getComputedStyle(e).borderBottomLeftRadius,gap:R.top-L.bottom,ov:[...e.querySelectorAll('.btn')].some(x=>x.scrollWidth>x.clientWidth+1)};});
  T(n+': 패턴 판이 떠 있음(옆 · 아래 8px 이상 · 둥근 26) · 마지막 줄을 안 가림',r.l>=8&&Math.abs(r.l-r.r)<=1&&r.b>=8&&r.rad==='26px'&&r.gap>=0&&!r.ov,JSON.stringify(r));
  await E(()=>document.querySelector('[data-act="pd-drop"]').click());await W(600);T(n+': 취소하면 판이 사라짐',await E(()=>!document.querySelector('.patbar')));
  await E(()=>window.__onBack());await W(600);
  // 공유
  const G=()=>E(()=>{const g=document.querySelector('#track .panel:nth-child(2) .grid').getBoundingClientRect(),s=document.querySelector('#share-action-bar').getBoundingClientRect(),c=document.querySelector('#track .panel:nth-child(2) .cell:last-child').getBoundingClientRect(),v=document.querySelector('#view');return {b:Math.round(Math.max(g.bottom,c.bottom)),h:Math.round(g.height),s:Math.round(s.top),sc:v.scrollHeight-v.clientHeight};});
  await E(()=>document.querySelector('#nav [data-tab="cal"]').click());await W(600);const g0=await G();
  await E(()=>document.querySelector('#nav [data-tab="set"]').click());await W(500);await E(()=>document.querySelector('[data-act="more-share"]').click());await W(900);const g1=await G();await shot('share');
  T(n+': 공유 창 위로 한 달이 다 보임',g1.b<=g1.s&&g1.h<g0.h&&g1.h>150&&g1.sc<=1,JSON.stringify([g0,g1]));
  T(n+': 공유할 때 근무 글자가 칸 안에',await E(()=>[...document.querySelectorAll('#track .panel:nth-child(2) .cell .bwrap .badge')].every(e=>e.getBoundingClientRect().bottom<=e.closest('.cell').getBoundingClientRect().bottom)));
  await E(()=>{window.AndroidBridge=window.AndroidBridge||{};window.AndroidBridge.copyScreen=()=>{const g=document.querySelector('#track .panel:nth-child(2) .grid').getBoundingClientRect(),v=document.querySelector('#view');window.__cap={h:Math.round(g.height),bar:getComputedStyle(document.querySelector('#share-action-bar')).display,pb:getComputedStyle(v).paddingBottom,an:document.querySelector('#view .calwrap').getAnimations().length};};document.querySelector('[data-act="copy-share"]').click();});await W(400);await shot('cap');await W(800);
  r=await E(()=>window.__cap);T(n+': 찍을 때는 원래 크기 (줄지 않음)',r&&r.pb==='76px'&&r.bar==='none'&&r.h>g1.h+40&&!r.an,JSON.stringify([r,g0,g1]));
  await W(400);const g2=await G();T(n+': 끝나면 처음 크기',g2.h===g0.h&&!(await E(()=>/share-mode|capturing/.test(document.querySelector('#app').className))),JSON.stringify([g0,g2]));
  T(n+': 오류 없음',!p.errs.length,p.errs.join('|'));await p.close();};
 const dark=async(n,o,st)=>{const p=await boot(b,{...base,...st},{w:412,h:892,...o,fold:true});
  const r=await p.evaluate(()=>{const o=[];for(const k of 'ygbokp'){const e=document.createElement('div');e.className='pi-view c-'+k;e.innerHTML='<div class="pvh"><b>가</b></div><button class="btn ghost">닫기</button>';document.body.appendChild(e);const w=document.createElement('div');w.className='pi c-'+k;document.body.appendChild(w);o.push([getComputedStyle(e).backgroundColor,getComputedStyle(w).backgroundColor,getComputedStyle(e.querySelector('.btn')).backgroundColor,getComputedStyle(e.querySelector('.btn')).color]);e.remove();w.remove();}return o;});
  T(n+': 연 포스트잇 = 벽과 같은 색 · 닫기 버튼 검지 않음',r.every(x=>x[0]===x[1]&&x[2]==='rgba(0, 0, 0, 0.14)'&&x[3]==='rgb(31, 35, 40)'),JSON.stringify(r));await p.close();};
 const J=[
  ()=>wx('강풍주의보',[['강풍','주의보']],0,{t:['강풍주의보','순간 초속 20m 안팎 · 걷기 힘들어요',W1],c:'al1'}),
  ()=>wx('강풍주의보 344 큰 글씨',[['강풍','주의보']],0,{t:['강풍주의보','순간 초속 20m 안팎 · 걷기 힘들어요',W1],c:'al1'},{w:344},{fontScale:120}),
  ()=>wx('호우경보 어둡게',[['호우','경보']],12,{t:['호우경보','3시간에 90mm 안팎 · 하천 근처 가지 마세요','한 시간 비: 출근 때 12mm · 퇴근 때 12mm'],c:'al2'},{},{theme:'dark'}),
  ()=>wx('폭염중대경보 + 강풍주의보',[['폭염','중대경보'],['강풍','주의보']],0,{t:['폭염중대경보','체감 38° 넘어요 · 강풍주의보도','바깥일은 멈추세요'],c:'al2'}),
  ()=>run('412',{w:412,h:892}),()=>run('344 큰 글씨',{w:344,h:760},{fontScale:120}),()=>run('707 어둡게',{w:707,h:823},{theme:'dark'}),()=>run('360 낮은 폰',{w:360,h:640}),
  ()=>dark('어둡게',{}, {theme:'dark'})];
 await Promise.all([0,1,2].map(async()=>{while(J.length)await J.shift()();}));
 await b.close();T.sum();})();
