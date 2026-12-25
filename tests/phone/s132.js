// v0.259: 근무 종류 · 일정 종류 창의 미리보기 = 달력 칸 (바탕색을 고르면 바로 · 스크롤해도 보임)
const {chromium,boot,rich}=require('./x_common.js');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const W=(p,t)=>p.waitForTimeout(t),SHOT=process.env.SHOT;
const go=(p,a,d={})=>p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);
const tap=async(p,q,t=420)=>{await p.evaluate(q=>{const e=document.querySelector(q);if(!e)throw Error('없음 '+q);e.click();},q);await W(p,t);};
const pv=(p,id)=>p.evaluate(id=>{const e=document.querySelector(id),c=getComputedStyle(e),r=e.getBoundingClientRect(),i=e.querySelector('.bpi'),n=e.querySelector(':scope>i');return {cell:e.classList.contains('pvcell'),bg:c.backgroundColor,pic:i?i.getAttribute('src').slice(6,-4):'',t:e.textContent,day:n?n.textContent:'',vis:r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),clip:n&&i?n.getBoundingClientRect().bottom<=i.getBoundingClientRect().top+6:true};},id);
const base=(pic,look)=>{const s=rich();s.shiftPic=pic;s.calLook=look;if(process.env.VIV)s.calBg='vivid';s.link=null;s.fam2=null;const f=s.family.find(x=>x.kind==='student');f.name='유찬';return s;};
await Promise.all([
...[[390,844,'fill','light'],[344,740,'circle','dark'],[820,900,'fill','light'],[360,640,'fill','dark']].map(async([w,h,look,th])=>{const s=base(true,look),N=w+look;s.theme=th;const p=await boot(b,s,{w,h,wait:700});
  await go(p,'type-edit-page',{s:'주'});await W(p,600);const a=await pv(p,'#tdPrev');T(N+' 그림: 달력 칸 모양 · 날짜 · 숫자와 안 겹침',a.cell&&a.pic==='day'&&+a.day>0&&a.vis&&a.clip,a);
  const seen=[];for(const c of ['#e91e63','#2196f3','']){const q=await p.evaluate(c=>{const L=[...document.querySelectorAll('.pal button')],x=c?L.find(y=>y.dataset.c.toLowerCase()===c)||L[c==='#2196f3'?8:5]:L[0];x.scrollIntoView({block:'end'});window.__st=document.querySelector('#sheet').scrollTop;window.__in=document.querySelector('#tdName');x.click();return x.dataset.c;},c);await W(p,420);const r=await pv(p,'#tdPrev');seen.push(r.bg);
    T(N+' 바탕색 '+(q||'없음')+' → 바로 칠해짐 · 스크롤해도 보임',r.cell&&r.vis&&await p.evaluate(q=>document.querySelector('.pal .on').dataset.c===q&&document.querySelectorAll('.pal .on').length===1,q),r);
    T(N+' 창을 새로 안 그림 · 자리 그대로',await p.evaluate(()=>window.__in===document.querySelector('#tdName')&&Math.abs(document.querySelector('#sheet').scrollTop-window.__st)<2));
    if(SHOT&&c==='#2196f3')await p.screenshot({path:`${SHOT}/ty_${N}.png`});}
  T(N+' 고를 때마다 다른 색',new Set(seen).size===3,seen);
  if(look==='fill'){   // 달력 칸과 같은 색인지
    await p.evaluate(()=>{const x=document.querySelectorAll('.pal button')[8];x.click();});await W(p,420);const c0=(await pv(p,'#tdPrev')).bg;await tap(p,'[data-act="type-save"]',800);
    const c1=await p.evaluate(()=>{const c=document.querySelector('.track .panel:nth-child(2) .cell[data-k="2026-10-11"]');return getComputedStyle(c).backgroundColor;});T(N+' 미리보기 = 진짜 달력 칸 색',c0===c1,[c0,c1]);}
  await go(p,'type-edit-page',{s:'주'});await W(p,500);await tap(p,'#sheet [data-act="type-sp"][data-v="0"]');const g=await pv(p,'#tdPrev');T(N+' 글자: '+(look==='fill'?'칸':'동그라미'),g.cell===(look==='fill')&&/주/.test(g.t)&&g.vis,g);if(SHOT)await p.screenshot({path:`${SHOT}/tx_${N}.png`});
  await go(p,'type-back');await W(p,400);
  await go(p,'fam-edit',{id:'f2'});await W(p,500);await tap(p,'[data-act="fe-pat"]',600);await go(p,'fe-ft',{k:'on'});await W(p,500);
  const f0=await pv(p,'#ftPrev');await tap(p,'#pop [data-act="ft-col"]:nth-child(7)');const f1=await pv(p,'#ftPrev');T(N+' 유찬: 칸 모양 · 바탕색 바로',f0.cell&&f1.cell&&f0.pic==='school'&&f0.bg!==f1.bg&&f0.clip,[f0,f1]);
  if(SHOT)await p.screenshot({path:`${SHOT}/fy_${N}.png`});
  await tap(p,'#pop [data-act="ft-rest"][data-v="1"]');const f2=await pv(p,'#ftPrev');T(N+' 유찬 쉬는 날: 바탕색 없음 (달력과 같음)',f2.bg!==f1.bg&&f2.cell,f2);
  T(N+' 옆으로 안 넘침',await p.evaluate(()=>{const m=document.querySelector('#pop .menu');return m.scrollWidth<=m.clientWidth;}));T(N+' 오류 없음',!p.errs.length,p.errs);await p.close();}),
]);console.log(`s132: ${ok} 통과 ${bad} 실패`);await b.close();process.exit(bad?1:0);})();
