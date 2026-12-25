// v0.260: 창 번쩍임(층 유지) · 옆으로 밀 때 판 키 고정 · 가족 메모엔 일지 만들기 없음 · 메모 칸 ⊕ · 둥근 오늘 칸 · 화면 설정 미리보기 · 알약 버튼 · 낮은 가족 카드 · 6줄 · 공유 창
const {chromium,boot,mkT,base}=require('./lib.js');
(async()=>{const T=mkT();const b=await chromium.launch();
 const run=async(n,o,st={})=>{const fam=[{id:'yc',name:'유찬',color:'#10b981',kind:'student',days:[1,2,3,4,5],start:'08:30',end:'15:00',holOff:true,vac:[],team:0,notes:{},sdefs:[]},{id:'co',name:'동료',color:'#e5484d',kind:'shift',days:[1,2,3,4,5],start:'09:00',end:'18:00',holOff:true,vac:[],team:1,ov:{}}];
  const p=await boot(b,{...base,family:fam,...st},{...o,fold:true});const W=ms=>p.waitForTimeout(ms),E=(f,a)=>p.evaluate(f,a);
  const today=await E(()=>document.querySelector('#track .panel:nth-child(2) .cell.today').dataset.k);
  await E(()=>{const S=__wx.S;S.addons={...(S.addons||{}),wlog:true};__wx.save();});
  // 오늘 칸
  T(n+': 오늘 칸 모서리가 둥글다',await E(()=>parseFloat(getComputedStyle(document.querySelector('#track .panel:nth-child(2) .cell.today')).borderTopLeftRadius)>=9));
  // 메모 칸
  await E(k=>__wx.openDay(k),today);await W(800);
  let r=await E(()=>{const m=document.querySelector('#sheet .memsec'),x=m.querySelector('.irow .mplus'),i=m.querySelector('#memoInput'),R=e=>{const q=e.getBoundingClientRect();return [q.left,q.right,q.top,q.bottom,q.width];};return {t:!!m.querySelector('.sec-t'),x:x&&R(x),i:R(i),s:R(m.querySelector('.send')),m:R(m)};});
  T(n+': 제목 줄 없음 · ⊕ 가 입력칸 왼쪽 같은 줄 · 카드 안',!r.t&&r.x&&r.x[1]<=r.i[0]+1&&r.x[0]>=r.m[0]&&r.x[4]>=30&&Math.abs((r.x[2]+r.x[3])/2-(r.i[2]+r.i[3])/2)<=1&&r.s[1]<=r.m[1]&&r.i[4]>120,JSON.stringify(r));
  await p.fill('#memoInput','안녕');await W(400);r=await E(()=>{const l=document.querySelector('#sheet .flab').getBoundingClientRect(),i=document.querySelector('#memoInput').getBoundingClientRect();return [l.left-i.left,l.top-i.top];});
  T(n+': 쓰면 작은 이름이 입력칸 안에',r[0]>=8&&r[0]<=20&&r[1]>=0,JSON.stringify(r));
  // 옆으로 밀기: 판 키 그대로
  const g=()=>E(()=>{const q=document.querySelector('#sheet').getBoundingClientRect();return [Math.round(q.top),Math.round(q.bottom)];});
  await p.fill('#memoInput','');const y=await E(()=>document.querySelector('#sheet').getBoundingClientRect().top+170),x1=(o.w||390)-60,a=[await g()];await p.mouse.move(x1,y);await p.mouse.down();
  for(let i=1;i<=5;i++){await p.mouse.move(x1-i*40,y);await W(25);a.push(await g());}await p.mouse.up();for(let i=0;i<9;i++){await W(50);a.push(await g());}await W(400);
  T(n+': 옆으로 미는 동안 판 키가 안 바뀜',a.every(q=>q[0]===a[0][0]&&q[1]===a[0][1]),JSON.stringify(a));
  T(n+': 다음 날로 넘어감',(await E(()=>document.querySelector('#sheet .fhd').innerText))!==''&&(await E(()=>document.querySelector('#sheet').dataset.rk||''))!=='day|'+today);
  // 입력칸 위에서 밀기: 안 쓸 땐 넘어가고 · 쓰는 중엔 그대로
  const hd=()=>E(()=>document.querySelector('#sheet .fhd').innerText),drag=async()=>{const q=await E(()=>{const r=document.querySelector('#memoInput').getBoundingClientRect();return [r.left+r.width-20,r.top+r.height/2];});await p.mouse.move(...q);await p.mouse.down();for(let i=1;i<=5;i++){await p.mouse.move(q[0]-i*25,q[1]);await W(20);}await p.mouse.up();await W(800);};
  await E(()=>document.activeElement.blur());let h0=await hd();
  await E(()=>{const i=document.querySelector('#memoInput'),r=i.getBoundingClientRect(),ev=(t,x)=>i.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:x,clientY:r.top+20,pointerId:7}));ev('pointerdown',r.right-20);for(let k=1;k<=5;k++)ev('pointermove',r.right-20-k*25);ev('pointerup',r.right-145);});await W(900);
  T(n+': 안 쓰는 입력칸 위에서 밀면 다음 날',(await hd())!==h0);h0=await hd();await p.focus('#memoInput');await p.fill('#memoInput','쓰는 중');await drag();T(n+': 쓰는 중엔 밀어도 그대로 · 글도 그대로',(await hd())===h0&&(await E(()=>document.querySelector('#memoInput').value))==='쓰는 중');await p.fill('#memoInput','');
  // 가족에게 = 일지 만들기 없음
  await E(()=>document.querySelector('#sheet .irow .mplus').click());await W(700);
  const wl=()=>E(()=>!!document.querySelector('#page [data-act="wl-new"]'));T(n+': 나만 = 일지 만들기 있음',await wl());
  if(await E(()=>{const e=document.querySelector('#page [data-act="md-share"][data-v="1"]');if(e)e.click();return !!e;})){await W(500);T(n+': 가족에게 = 일지 만들기 없음',!(await wl()));
   await E(()=>document.querySelector('#page [data-act="md-share"][data-v="0"]').click());await W(500);T(n+': 다시 나만 = 있음',await wl());}
  await E(()=>window.__onBack());await W(600);await E(()=>__wx.closeSheet());await W(600);
  // 창: 다 열린 뒤에도 층 유지
  await E(()=>document.querySelector('#track .panel:nth-child(2) .cell.today .stz').click());await W(900);
  T(n+': 창이 다 열린 뒤에도 will-change 유지',await E(()=>{const m=document.querySelector('#pop.open .menu');return !!m&&(matchMedia('(prefers-reduced-motion: reduce)').matches||getComputedStyle(m).willChange==='transform');}));
  await E(()=>__wx.closePop());await W(600);
  // 가족 탭
  await E(()=>document.querySelector('#nav [data-tab="fam"]').click());await W(700);
  r=await E(()=>{const L=[...document.querySelectorAll('.now.fams>.nc')],R=e=>e.getBoundingClientRect();return {n:L.length,h:L.map(e=>Math.round(R(e).height)),l:Math.round(R(L[0]).left),pen:document.querySelectorAll('.nc .mced').length,ov:L.some(e=>e.scrollWidth>e.clientWidth+1),t:L.map(e=>e.innerText.replace(/\n/g,'|')),ftt:Math.round(R(document.querySelector('.ftt')).left)};});
  T(n+': 가족 카드가 낮음(110px 아래) · 연필 없음 · 여백 16 · 안 넘침',r.n===3&&Math.max(...r.h)<=110&&!r.pen&&r.l===16&&r.ftt===16&&!r.ov,JSON.stringify(r));
  T(n+': 카드에 이름 · 상태가 다 있음',/^나\|.+/.test(r.t[0])&&/유찬\|.+/.test(r.t[1])&&/동료\|.+/.test(r.t[2]),JSON.stringify(r.t));
  r=await E(()=>{const e=document.querySelector('.fh.tdc'),c=document.documentElement,v=getComputedStyle(c).getPropertyValue('--tdc').trim()||getComputedStyle(c).getPropertyValue('--today').trim(),t=document.createElement('i');t.style.color=v;document.body.append(t);const q=getComputedStyle(t).color;t.remove();return [getComputedStyle(e).boxShadow.includes(q),q];});T(n+': 시간표 오늘 색 = 달력 오늘 색',r[0],JSON.stringify(r));
  await E(()=>document.querySelector('[data-act="fam-mancal"]').click());await W(900);
  T(n+': 유찬 달력도 6줄',await E(()=>document.querySelectorAll('#page #vcsl .cell').length)===42);
  await E(k=>document.querySelector(`#page #vcsl .cell[data-k="${k}"]`).click(),today);await W(800);
  T(n+': 유찬 날짜 창 메모 칸에도 제목 줄 없음',await E(()=>{const m=document.querySelector('#sheet .memsec');return !!m&&!m.querySelector('.sec-t')&&!!m.querySelector('#manNote');}));
  await E(()=>__wx.closeSheet());await W(500);await E(()=>__wx.closePage());await W(600);
  // 화면 설정
  await E(()=>document.querySelector('#nav [data-tab="set"]').click());await W(500);await E(()=>document.querySelector('[data-act="more-look"]').click());await W(700);
  const pv=()=>E(()=>{const e=document.querySelector('#lkPv'),L=[...e.querySelectorAll('.cell')];return {n:L.length,t:L.some(x=>x.classList.contains('today')),act:e.querySelectorAll('[data-act],[data-k]').length,h:Math.round(e.getBoundingClientRect().height),fill:document.documentElement.dataset.cal||'',d0:e.querySelector('.dow').innerText.trim()[0]};});
  r=await pv();T(n+': 미리보기 = 오늘이 있는 한 줄 · 눌리지 않음 · 높이 200 아래',r.n===7&&r.t&&!r.act&&r.h>100&&r.h<200,JSON.stringify(r));
  await E(()=>[...document.querySelectorAll('#page [data-act="callook"]')].find(e=>!e.classList.contains('on')).click());await W(500);const r2=await pv();T(n+': 달력 모양을 바꾸면 미리보기도 바로',r2.fill!==r.fill&&r2.n===7,JSON.stringify(r2));
  await E(()=>[...document.querySelectorAll('#page [data-act="weekstart"]')].find(e=>!e.classList.contains('on')).click());await W(500);T(n+': 주 시작도 바로',(await pv()).d0!==r.d0);
  T(n+': 작은 고르기 버튼도 알약',await E(()=>[...document.querySelectorAll('#page .npseg.sm button')].every(e=>parseFloat(getComputedStyle(e).borderRadius)>=17)));
  T(n+': 화면 설정 좌우로 안 넘침',await E(()=>[...document.querySelectorAll('#page .prow')].every(e=>e.scrollWidth<=e.clientWidth+1)));
  await E(()=>window.__onBack());await W(500);
  // 이미지 공유 창: 떠 있음 · 손잡이 · 끌어 내려 닫기
  await E(()=>document.querySelector('[data-act="more-share"]').click());await W(700);
  r=await E(()=>{const e=document.querySelector('#share-action-bar'),q=e.getBoundingClientRect(),h=e.querySelector('.shgr').getBoundingClientRect();return [q.left,innerWidth-q.right,innerHeight-q.bottom,h.width];});T(n+': 공유 창이 떠 있고 손잡이가 있음',r[0]>=8&&r[1]>=8&&r[2]>=8&&r[3]===40,JSON.stringify(r));
  await E(async()=>{const m=document.querySelector('#share-action-bar'),q=m.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+20,ev=(t,yy)=>{const o=new Touch({identifier:1,target:m,clientX:x,clientY:yy});m.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t==='touchend'?[]:[o],changedTouches:[o]}));};ev('touchstart',y);for(let i=1;i<=8;i++){ev('touchmove',y+i*20);await new Promise(r=>setTimeout(r,16));}ev('touchend',y+160);});await W(500);
  T(n+': 끌어 내리면 닫힘',await E(()=>!document.querySelector('#app').classList.contains('share-mode')));
  T(n+': 오류 없음',!p.errs.length,JSON.stringify(p.errs));await p.close();};
 await Promise.all([run('412',{w:412}),run('344',{w:344,h:640}),run('707어둡게',{w:707,h:823},{theme:'dark',calLook:'fill'}),run('360큰글씨',{w:360},{fontScale:120,todayColor:'#8a65c9'})]);
 await b.close();T.sum();})();
