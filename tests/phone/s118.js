// v0.247 접히는 달력: 날짜를 누르면 그 주 한 줄만 남고 아래에서 그날 판 · 끌기 · 옆으로 밀기 · 달 넘기기 · 키보드 · 가족 달력 · 아래 창은 내용이 보이는 채로 올라옴
const {chromium,boot,rich}=require('./x_common.js');
const rich0=()=>{const s=rich();s.link=Object.assign(s.link||{},{stkAsked:1});return s;};   // (가족에게 스티커를 보일지 묻는 창이 시험 중간에 뜨지 않게)
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const W=(p,t)=>p.waitForTimeout(t);
const touch=async(p,pts,ms=16,hold=0)=>{const c=await p.context().newCDPSession(p),s=(t,q)=>c.send('Input.dispatchTouchEvent',{type:t,touchPoints:q?[{x:q[0],y:q[1]}]:[]});await s('touchStart',pts[0]);
  for(let j=1;j<pts.length;j++)for(let i=1;i<=10;i++){await s('touchMove',[pts[j-1][0]+(pts[j][0]-pts[j-1][0])*i/10,pts[j-1][1]+(pts[j][1]-pts[j-1][1])*i/10]);await W(p,ms);}if(hold)await W(p,hold);await s('touchEnd');};
const rest=p=>p.waitForFunction(()=>![document.querySelector('#sheet'),document.querySelector('#app')].some(e=>e.getAnimations({subtree:e.id==='sheet'?false:true}).some(a=>a.playState==='running'&&a.effect.getTiming().iterations!==Infinity)),null,{timeout:4000}).catch(()=>{});
const S='.track .panel:nth-child(2)';
// 지금 모습: 접힌 줄이 요일 줄 바로 아래인지 · 고른 칸 테두리가 그 칸에 딱 맞는지 · 판 위치
const V0=(p,sel=S)=>p.evaluate(sel=>{const g=document.querySelector(sel+' .grid'),dw=g.parentElement.querySelector('.dow').getBoundingClientRect(),sh=document.querySelector('#sheet'),sr=sh.getBoundingClientRect(),nav=document.querySelector('#nav').getBoundingClientRect();
  const k=(sh.dataset.rk||'').split('|')[1],c=k&&g.querySelector(`.cell[data-k="${k}"]`),r=c&&c.getBoundingClientRect(),a=getComputedStyle(g.parentElement,'::after'),m=new DOMMatrixReadOnly(a.transform),cw=g.parentElement.getBoundingClientRect();
  return {fold:document.querySelector('#app').classList.contains('fold'),open:sh.classList.contains('open'),k,title:(sh.querySelector('.dft b')||{}).textContent,ty:Math.round(new DOMMatrixReadOnly(getComputedStyle(g).transform).m42),row:r?Math.round(r.top-dw.bottom):null,
    gap:r?Math.round(sr.top-r.bottom):null,ring:r&&a.content!=='none'?[Math.round(cw.left+m.m41-r.left),Math.round(cw.top+m.m42-r.top)]:null,st:Math.round(sr.top),sb:Math.round(sr.bottom),nt:Math.round(nav.top),ih:innerHeight,mk:+(g.closest('[data-mk]')||{dataset:{}}).dataset.mk,ym:(document.querySelector(sel[1]==='p'||sel.startsWith('#page')?'#page .vcn-m b':'#top h1')||{}).textContent};},sel);
const V=async(p,sel=S)=>{await rest(p);return V0(p,sel);};
const good=(v,k)=>v.fold&&v.open&&v.k===k&&Math.abs(v.row)<=3&&v.gap>=0&&v.gap<=3&&v.ring&&Math.abs(v.ring[0])<=1&&Math.abs(v.ring[1])<=1;
const tap=(p,k,sel=S,q='')=>p.evaluate(([k,sel,q])=>document.querySelector(`${sel} .cell[data-k="${k}"]${q}`).click(),[k,sel,q]);
await Promise.all([
...[[390,844],[360,640],[412,915]].map(async([w,h])=>{const N=x=>`${w}: ${x}`;
  const p=await boot(b,rich0(),{w,h,wait:700,fold:true});
  const h0=await p.evaluate(()=>document.querySelector('.track .panel:nth-child(2) .grid').offsetHeight);
  // 여는 동안: 첫 화면부터 내용이 있고 · 달력과 판이 같이 움직임 (중간 값이 있음)
  const fr=await p.evaluate(()=>new Promise(res=>{const L=[],t0=performance.now();document.querySelector('.track .panel:nth-child(2) .cell[data-k="2026-10-14"]').click();
    const f=()=>{const sh=document.querySelector('#sheet'),g=document.querySelector('.track .panel:nth-child(2) .grid');L.push([Math.round(performance.now()-t0),new DOMMatrixReadOnly(getComputedStyle(g).transform).m42,sh.getBoundingClientRect().top,!!sh.querySelector('.memsec')&&!!sh.querySelector('.dft b')]);if(performance.now()-t0<650)requestAnimationFrame(f);else res(L);};requestAnimationFrame(f);}));
  T(N('여는 첫 화면부터 내용이 있음 · 빈 판 없음'),fr[0][3]&&!(await p.$('.dshell')),fr[0]);
  const ys=fr.map(x=>x[1]),mid=ys.filter(y=>y<-2&&y>ys[ys.length-1]+2).length;T(N('달력이 스르르 접힘'),mid>=4&&ys.every((y,i)=>!i||y<=ys[i-1]+.5),ys.slice(0,8));
  T(N('판도 같이 올라옴'),fr.map(x=>x[2]).every((y,i,a)=>!i||y<=a[i-1]+.5));
  let v=await V(p);T(N('고른 주 한 줄만 · 판이 바로 아래 · 테두리가 칸에 맞음'),good(v,'2026-10-14'),v);
  T(N('아래 탭은 그대로 보임'),v.sb===v.nt&&v.nt<h&&await p.evaluate(()=>document.elementFromPoint(40,innerHeight-30).closest('#nav')!=null),v);
  T(N('옛 날짜 줄 · ‹ › · 뒤로 글자 없음'),!(await p.$('#sheet .dstrip,#sheet .dfh,#sheet .dtop')));
  T(N('머리: 날짜 + 근무 알약 한 줄'),await p.evaluate(()=>{const a=document.querySelector('.fhd .dft b').getBoundingClientRect(),c=document.querySelector('.fhd .sh-pill').getBoundingClientRect();return Math.abs((a.top+a.bottom)/2-(c.top+c.bottom)/2)<6&&a.right<c.left;}));
  // 같은 주 다른 날 · 다른 달 흐린 칸
  await tap(p,'2026-10-16');await W(p,450);v=await V(p);T(N('같은 줄 다른 날 누르기'),good(v,'2026-10-16')&&/16일/.test(v.title),v);
  await tap(p,'2026-10-15',S,' .stz');await W(p,450);v=await V(p);T(N('접혀 있을 땐 칸 위쪽도 그날로'),good(v,'2026-10-15')&&!(await p.$('#pop.open')),v);
  await tap(p,'2026-10-15',S,' .stz');await W(p,500);T(N('고른 칸 위쪽은 스티커 창'),!!(await p.$('#pop.open .sdpop'))||!!(await p.$('#pop.open .menu')));await p.evaluate(()=>window.__onBack());await W(p,450);
  T(N('스티커 창을 닫으면 판은 그대로'),good(await V(p),'2026-10-15'));
  // 옆으로 밀기 (판)
  const y=v.st+42;await touch(p,[[300,y],[80,y]]);await W(p,800);v=await V(p);T(N('판을 밀면 다음날'),good(v,'2026-10-16'),v);
  await touch(p,[[80,y],[300,y]]);await W(p,800);v=await V(p);T(N('반대로 밀면 전날'),good(v,'2026-10-15'),v);
  await tap(p,'2026-10-17');await W(p,400);await touch(p,[[300,y],[80,y]]);await W(p,900);v=await V(p);T(N('토 → 일: 다음 줄로'),good(v,'2026-10-18'),v);
  // 줄 옆으로 = 한 주
  await touch(p,[[300,v.st-40],[90,v.st-38]]);await W(p,700);v=await V(p);T(N('줄을 밀면 다음 주'),good(v,'2026-10-25'),v);
  await touch(p,[[300,v.st-40],[90,v.st-38]]);await W(p,900);v=await V(p);T(N('달을 넘어 다음 주'),good(v,'2026-11-01')&&v.ym==='2026.11',v);
  await touch(p,[[80,y],[300,y]]);await W(p,1000);v=await V(p);T(N('11/1 에서 전날 → 10월로'),good(v,'2026-10-31')&&v.ym==='2026.10',v);
  await p.evaluate(()=>document.querySelector('#sheet .dft').click());await W(p,700);v=await V(p);T(N('제목을 누르면 오늘'),good(v,'2026-10-12'),v);
  // 끌어내리기: 조금 = 제자리 · 많이 = 펼침 · 튕기기 = 펼침
  const hy=v.st+12;await touch(p,[[190,hy],[190,hy+60]],16,160);await W(p,500);T(N('손잡이를 조금 끌면 제자리'),good(await V(p),'2026-10-12'),await V(p));
  {const c=await p.context().newCDPSession(p),s=(t,q)=>c.send('Input.dispatchTouchEvent',{type:t,touchPoints:q?[{x:190,y:q}]:[]});await s('touchStart',hy);for(let i=1;i<=12;i++){await s('touchMove',hy+i*12);await W(p,16);}await W(p,60);v=await V0(p);
   T(N('끄는 동안 달력과 테두리가 손가락을 따라옴'),v.st>hy+80&&v.row>8&&Math.abs(v.ring[1])<=1&&Math.abs(v.ring[0])<=1,v);await W(p,160);await s('touchEnd');await W(p,500);}
  await touch(p,[[190,hy],[190,hy+(h-hy)*.55]],16,160);await W(p,650);v=await V(p);T(N('많이 끌면 펼침'),!v.fold&&!v.open&&v.ty===0,v);
  T(N('펼친 뒤 달력 높이 그대로 · 남은 규칙 없음'),await p.evaluate(h=>document.querySelector('.track .panel:nth-child(2) .grid').offsetHeight===h&&!document.querySelector('#foldst').textContent.trim()&&!document.querySelector('#sheet').getAttribute('style').includes('transform'),h0));
  await tap(p,'2026-10-20');await W(p,550);await touch(p,[[190,(await V(p)).st+12],[190,(await V(p)).st+190]],1);await W(p,650);T(N('빠르게 튕기면 펼침'),!(await V(p)).fold);
  await tap(p,'2026-10-20');await W(p,550);v=await V(p);await touch(p,[[190,v.st-60],[190,v.st+h*.5]],16,160);await W(p,650);T(N('달력 줄을 끌어내려도 펼침'),!(await V(p)).fold);
  await tap(p,'2026-10-20');await W(p,550);await tap(p,'2026-10-20');await W(p,600);T(N('같은 날 또 누르면 펼침'),!(await V(p)).fold);
  await tap(p,'2026-10-20');await W(p,550);await p.click('#sheet .fgr');await W(p,600);T(N('손잡이를 누르면 펼침'),!(await V(p)).fold);
  await tap(p,'2026-10-20');await W(p,550);await p.evaluate(()=>window.__onBack());await W(p,600);T(N('뒤로 가기 = 펼침'),!(await V(p)).fold);
  await tap(p,'2026-10-20');await W(p,120);await tap(p,'2026-10-20');await W(p,120);await tap(p,'2026-10-21');await W(p,700);v=await V(p);T(N('움직이는 중에 막 눌러도 맞게 끝남'),good(v,'2026-10-21'),v);
  // 키보드: 줄은 그대로 · 판만 줄고 입력칸은 키보드 바로 위
  await tap(p,'2026-10-14');await W(p,600);await tap(p,'2026-10-14');await W(p,600);await tap(p,'2026-10-14');await W(p,600);const v0=await V(p),lh=await p.evaluate(()=>document.documentElement.style.getPropertyValue('--plh'));
  await p.focus('#memoInput');const kb=h<700?260:300;await p.setViewportSize({width:w,height:h-kb});await W(p,700);v=await V(p);
  const ib=await p.evaluate(()=>{const r=document.querySelector('#memoInput').getBoundingClientRect(),m=[...document.querySelectorAll('#sheet .mcard')].some(e=>{const q=e.getBoundingClientRect(),s=document.querySelector('#sheet').getBoundingClientRect();return q.bottom>s.top+64&&q.top<r.top;});return {b:Math.round(innerHeight-r.bottom),t:r.top,m,lh:document.documentElement.style.getPropertyValue('--plh')};});
  T(N('키보드가 올라와도 고른 주 한 줄이 그대로'),good(v,'2026-10-14')&&v.st===v0.st&&v.sb===v.ih,[v,v0]);
  T(N('입력칸은 키보드 바로 위 · 위에 메모 목록'),ib.b>=0&&ib.b<34&&ib.t>v.st&&ib.m&&ib.lh===lh,[ib,lh]);
  await p.fill('#memoInput','키보드 메모');await p.keyboard.press('Enter');await W(p,500);v=await V(p);T(N('쓴 메모가 바로 저장 · 줄 그대로'),good(v,'2026-10-14')&&(await p.$eval('#sheet .memsec',e=>e.textContent)).includes('키보드 메모'),v);
  await p.setViewportSize({width:w,height:h});await W(p,700);v=await V(p);T(N('키보드를 내리면 원래대로'),good(v,'2026-10-14')&&v.st===v0.st&&v.sb===v.nt,v);
  // 위 버튼
  await p.click('#top [data-act="next"]');await W(p,1000);v=await V(p);T(N('› 를 누르면 펼치고 다음 달'),!v.fold&&v.ym==='2026.11',v);
  await tap(p,'2026-11-11');await W(p,600);await p.click('#top .today-btn');await W(p,900);v=await V(p);T(N('접힌 채 오늘 버튼 = 오늘 날짜로'),good(v,'2026-10-12'),v);
  await p.click('#nav [data-tab="alarm"]');await W(p,600);T(N('다른 탭으로 가면 펼쳐짐'),await p.evaluate(()=>!document.querySelector('#app').classList.contains('fold')&&!document.querySelector('#sheet.open')));
  await p.click('#nav [data-tab="cal"]');await W(p,500);T(N('돌아온 달력은 펼친 모습'),(await V(p)).ty===0);
  T(N('오류 없음'),!p.errs.length,p.errs);await p.close();
}),
(async()=>{ // 유찬 달력 · 달마다 줄 수가 다름 · 접고 펴는 폰 · 날짜 창에서 다른 창 → 돌아오기
  const Q='#page #vcsl',p=await boot(b,rich0(),{w:390,wait:700,fold:true});
  await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='fam-mancal';x.dataset.id='f2';document.body.appendChild(x);x.click();x.remove();});await W(p,900);
  await tap(p,'2026-10-14',Q);await W(p,600);let v=await V(p,Q);T('유찬 달력도 접힘 · 판은 화면 아래까지',good(v,'2026-10-14')&&v.sb===v.ih,v);
  await tap(p,'2026-10-15',Q);await W(p,450);T('유찬: 다른 날',good(await V(p,Q),'2026-10-15'));
  await tap(p,'2026-10-31',Q);await W(p,500);v=await V(p,Q);await touch(p,[[300,v.st+42],[80,v.st+42]]);await W(p,1000);v=await V(p,Q);T('유찬: 다음 달로 (줄 높이가 달라도 맞음)',good(v,'2026-11-01')&&v.ym==='2026.11',v);
  await p.click('#page .pg-h .bk');await W(p,600);T('‹ 는 펼치기 먼저',await p.evaluate(()=>!document.querySelector('#sheet.open')&&!!document.querySelector('#page.open #vcsl')));
  await tap(p,'2026-11-11',Q);await W(p,600);await p.evaluate(()=>window.__onBack());await W(p,600);T('뒤로 가기도 펼치기 먼저',await p.evaluate(()=>!document.querySelector('#sheet.open')&&!!document.querySelector('#page.open #vcsl')));
  await p.click('#page .pg-h .bk');await W(p,600);await p.click('#nav [data-tab="cal"]');await W(p,500);
  await tap(p,'2026-10-14');await W(p,600);await p.setViewportSize({width:700,height:800});await W(p,1300);v=await V(p);T('폴드를 펼쳐도 그 줄',good(v,'2026-10-14'),v);
  await p.setViewportSize({width:390,height:844});await W(p,1300);v=await V(p);T('다시 접어도 그 줄',good(v,'2026-10-14'),v);
  await p.click('#sheet [data-act="memo-detail"]');await W(p,700);await p.click('#page .pg-h .bk');await W(p,700);v=await V(p);T('메모 자세히에서 돌아와도 접힌 그대로',good(v,'2026-10-14'),v);
  T('오류 없음(유찬 · 폴드)',!p.errs.length,p.errs);await p.close();
})(),
(async()=>{ // 아래 창: 처음부터 내용이 보이는 채로 아래에서
  const p=await boot(b,rich0(),{w:390,wait:700});
  const fr=await p.evaluate(()=>new Promise(res=>{const L=[],t0=performance.now();document.querySelector('.track .panel:nth-child(2) .cell[data-k="2026-10-14"] .stz').click();
    const f=()=>{const m=document.querySelector('#pop .menu');if(m){const c=m.children[1]||m.firstElementChild,r=m.getBoundingClientRect();L.push([Math.round(r.top),Math.round(r.width),+getComputedStyle(m).opacity,+getComputedStyle(c).opacity]);}if(performance.now()-t0<600)requestAnimationFrame(f);else res(L);};requestAnimationFrame(f);}));
  T('폭은 그대로 · 위로만 올라옴',fr.every(x=>x[1]===fr[0][1])&&fr[0][0]>fr[fr.length-1][0]+100&&fr.every((x,i)=>!i||x[0]<=fr[i-1][0]+1),fr.slice(0,5));
  T('내용은 처음부터 보임',fr.every(x=>x[2]===1&&x[3]===1),fr.slice(0,3));
  await p.evaluate(()=>window.__onBack());await W(p,100);T('닫을 때는 아래로',await p.evaluate(()=>{const g=document.querySelector('#pop.ghost .menu,.ghost .menu');return !!g&&g.getBoundingClientRect().width>300;}));
  T('오류 없음(아래 창)',!p.errs.length,p.errs);await p.close();
})()]);
console.log(`s118: ${ok} 통과 ${bad} 실패`);await b.close();process.exit(bad?1:0);})();
