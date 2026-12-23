// v0.249 공휴일 이름 · 스티커 자리: 스티커가 없으면 이름은 숫자 옆 · 하나라도 있으면 숫자 아래(전체 이름) · 크기는 칸 폭으로만
const {chromium,boot,rich}=require('./x_common.js');
let ok=0,no=0;const T=(n,c,x)=>{if(c)ok++;else{no++;console.log('FAIL',n,x===undefined?'':typeof x==='string'?x:JSON.stringify(x));}};
const D=(id,e,dates,x={})=>({id,kind:'mark',emoji:e,name:id,times:1,rep:'dates',days:[],dates,skip:[],ats:[],...x});
const mk=(o={})=>{const s=rich();s.link.stkAsked=1;s.requests=[];s.overrides={};s.memos={'2026-10-09':[{id:'b',text:'외가 가기',shared:true,by:'host',t:1},{id:'c',text:'선물',shared:false,by:'host',t:2}]};
  s.stamps.defs=[D('a','👟',['2026-10-05','2026-10-09','2026-10-13','2026-10-14','2026-10-15','2026-10-16','2026-12-25']),D('b','💪',['2026-10-09','2026-10-14','2026-10-15','2026-10-16'],{times:2}),D('c','🦷',['2026-10-09','2026-10-15','2026-10-16']),D('d','📖',['2026-10-09','2026-10-16'])];
  s.stamps.log={};return Object.assign(s,o);};
const read=(p,root)=>p.evaluate(root=>{const R=document.querySelector(root),o={},R4=r=>({l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width});
  R.querySelectorAll('.cell[data-k]').forEach(c=>{if(c.classList.contains('out'))return;const q=s=>c.querySelector(s),hn=q('.hn'),hnb=q('.hnb'),g=document.createRange();const tx=e=>{if(!e)return null;g.selectNodeContents(e);return R4(g.getBoundingClientRect());};
    o[c.dataset.k]={c:R4(c.getBoundingClientRect()),num:tx(q('.num')),hn:hn&&hn.textContent,hnb:hnb&&hnb.textContent,nr:tx(hn||hnb),s1:[...c.querySelectorAll('.stp>*')].map(e=>R4(e.getBoundingClientRect())),s2:[...c.querySelectorAll('.s2>*')].map(e=>R4(e.getBoundingClientRect())),bd:q('.bwrap .badge')&&R4(q('.bwrap .badge').getBoundingClientRect()),pl:q('.pill-wrap>*')&&R4(q('.pill-wrap>*').getBoundingClientRect())};});return o;},root);
const MAIN='.track .panel:nth-child(2)';
const rules=(nm,o)=>{const E=Object.entries(o),bad=(f)=>E.filter(([,x])=>f(x)).map(([k])=>k);
  const st=x=>[...x.s1,...x.s2];
  T(`${nm}: 첫 줄 2개까지 · 둘째 줄 2개까지`,!bad(x=>x.s1.length>2||x.s2.length>2||(x.s2.length&&x.s1.length<2)).length,bad(x=>x.s1.length>2||x.s2.length>2));
  T(`${nm}: 이름은 스티커 없으면 옆 · 있으면 아래`,!bad(x=>x.s1.length?x.hn:x.hnb).length,bad(x=>x.s1.length?x.hn:x.hnb));
  T(`${nm}: 스티커가 숫자와 안 겹치고 칸 밖으로 안 나감`,!bad(x=>x.s1.some(s=>s.l<x.num.r-.5)||st(x).some(s=>s.r>x.c.r+.6||s.b>x.c.b)).length,bad(x=>x.s1.some(s=>s.l<x.num.r-.5)||st(x).some(s=>s.r>x.c.r+.6)));
  T(`${nm}: 이름이 칸 안 · 둘째 줄 스티커 · 메모와 안 겹침`,!bad(x=>x.nr&&(x.nr.r>x.c.r+.6||(x.hnb&&x.s2.some(s=>s.l<x.nr.r-1.5&&s.t<x.nr.b-1))||(x.pl&&x.nr.b>x.pl.t+.6))).length,E.filter(([,x])=>x.nr).map(([k,x])=>[k,x.nr,x.s2,x.pl&&x.pl.t]));
  const W=E.flatMap(([,x])=>st(x).map(s=>s.w));T(`${nm}: 스티커 크기가 모두 같음`,W.length>3&&Math.max(...W)-Math.min(...W)<.3,W);
  const Y=E.filter(([,x])=>x.bd&&x.c.w).map(([,x])=>+(x.bd.t+x.bd.b-2*x.c.t).toFixed(1));T(`${nm}: 근무 글자 높이가 날마다 같음`,Y.length>5&&Math.max(...Y)-Math.min(...Y)<=1.6,Y);
  return W[0];};
(async()=>{
  const b=await chromium.launch(),SZ={};
  const jobs=[];
  for(const w of [320,360,390,412,700])for(const look of ['circle','fill'])jobs.push(async()=>{
    const p=await boot(b,mk({calLook:look}),{w,h:800,wait:700});const o=await read(p,MAIN),nm=w+' '+look;
    const z=rules(nm,o);if(look==='circle')SZ[w]=z;
    T(`${nm}: 개천절 = 숫자 옆 전체 이름 · 한글날(스티커 4개) = 숫자 아래 전체 이름`,o['2026-10-03'].hn==='개천절'&&o['2026-10-09'].hnb==='한글날'&&o['2026-10-09'].s2.length===2,[o['2026-10-03'].hn,o['2026-10-09'].hnb]);
    T(`${nm}: 대체공휴일(스티커 1개) = 숫자 아래`,!!o['2026-10-05'].hnb&&!o['2026-10-05'].hn,o['2026-10-05']);
    T(`${nm}: 오류 없음`,!p.errs.length,p.errs);await p.ctx.close();});
  jobs.push(async()=>{ // 예전에 저장한 스티커 조정 값이 있어도 같은 자리
    const a=await boot(b,mk(),{wait:700}),A=await read(a,MAIN);const t={stk:1.6,stkX:-1,stkY:1,stkGX:1,stkGY:1};
    const s=mk();s.tune={appCover:t,appInner:t,cover:t,inner:t};s.stzMode='3';const q=await boot(b,s,{wait:700}),B=await read(q,MAIN);
    T('옛 스티커 조정 값은 안 씀 (자리 · 크기 그대로)',JSON.stringify(A['2026-10-09'].s1.concat(A['2026-10-09'].s2).map(r=>[r.w.toFixed(1),(r.l-A['2026-10-09'].c.l).toFixed(1),(r.t-A['2026-10-09'].num.t).toFixed(1)]))===JSON.stringify(B['2026-10-09'].s1.concat(B['2026-10-09'].s2).map(r=>[r.w.toFixed(1),(r.l-B['2026-10-09'].c.l).toFixed(1),(r.t-B['2026-10-09'].num.t).toFixed(1)])));
    T('옛 값은 지워지지 않고 남아 있음',await q.evaluate(()=>{__wx.save();return JSON.parse(localStorage.getItem('eonjeswieo:v1')).tune.appCover.stk===1.6;}));
    await a.ctx.close();await q.ctx.close();});
  jobs.push(async()=>{ // 첫 스티커를 붙이면 이름이 아래로 · 떼면 다시 옆으로 (움직이며)
    const p=await boot(b,mk(),{wait:800});
    const go=on=>p.evaluate(on=>{const d=__wx.S.stamps.defs[0];d.dates=on?[...d.dates,'2026-10-03']:d.dates.filter(k=>k!=='2026-10-03');__wx.save();__wx.render();const e=document.querySelector('.track .panel:nth-child(2) .cell[data-k="2026-10-03"] :is(.hn,.hnb)');return [e.className.split(' ')[0],e.getAnimations().filter(a=>!a.transitionProperty).length];},on);
    const x=await go(true);await p.waitForTimeout(400);const y=await go(false);
    T('첫 스티커 → 이름이 숫자 아래로 움직여 감',x[0]==='hnb'&&x[1]>0,x);T('다 떼면 → 숫자 옆으로 움직여 옴',y[0]==='hn'&&y[1]>0,y);T('움직임: 오류 없음',!p.errs.length,p.errs);await p.ctx.close();});
  jobs.push(async()=>{ // 회사 휴무일 이름 · 유찬 달력
    const s=mk();const p=await boot(b,s,{w:360,wait:700});
    await p.evaluate(()=>{const b=document.createElement('button');b.dataset.act='fam-mancal';const f=(__wx.S.family||[])[0];b.dataset.id=f?f.id:'';document.body.appendChild(b);b.click();b.remove();});await p.waitForTimeout(700);
    const has=await p.evaluate(()=>!!document.querySelector('#page.open .cell'));
    if(has){const r=await p.evaluate(()=>[...document.querySelectorAll('#page .cell')].filter(c=>c.querySelector('.hn,.hnb')).map(c=>[!!c.querySelector('.stp>*'),!!c.querySelector('.hn'),!!c.querySelector('.hnb')]));T('유찬 달력도 같은 규칙',r.length>0&&r.every(x=>x[0]?x[2]&&!x[1]:x[1]&&!x[2]),r);}
    else console.log('  (유찬 달력은 이 자료로 못 열음)');
    T('유찬 달력: 오류 없음',!p.errs.length,p.errs);await p.ctx.close();});
  let i=0;await Promise.all([0,1,2].map(async()=>{while(i<jobs.length)await jobs[i++]();}));
  T('스티커 크기는 칸 폭을 따라 커짐',SZ[320]<SZ[360]&&SZ[360]<SZ[390]&&SZ[390]<SZ[412]&&SZ[412]<SZ[700],SZ);console.log('  크기',JSON.stringify(SZ));
  console.log(`s120: ${ok} 통과 ${no} 실패`);await b.close();if(no)process.exit(1);
})();
