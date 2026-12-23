// v0.80 고침: 스티커 두 줄 정렬 · 예전에 저장한 스티커 조정 값은 안 씀 · 조정 화면 미리보기와 실제 달력의 스티커 크기 같음
const {chromium,boot,mkT,base}=require('./lib.js');
(async()=>{
  const T=mkT();const b=await chromium.launch();
  const mk=(id,e,n,x={})=>({id,kind:'mark',emoji:e,name:n,times:1,rep:'none',days:[],dates:[],skip:[],ats:[],...x});
  const defs=['👟','📖','🏀','🦷'].map((e,i)=>mk('m'+i,e,'s'+i,{dates:['2026-10-09','2026-10-13']}));
  const geo=(p,k)=>p.evaluate(k=>{const c=document.querySelector(`.track .panel:nth-child(2) .cell[data-k="${k}"]`);const r1=[...c.querySelectorAll('.dn>.stp>*')].map(e=>e.getBoundingClientRect()),r2=[...c.querySelectorAll('.s2>*')].map(e=>e.getBoundingClientRect());const R=a=>a.length?Math.max(...a.map(r=>r.right)):null,L=a=>a.length?Math.min(...a.map(r=>r.left)):null;return {r1:R(r1),r2:R(r2),w1:L(r1)&&R(r1)-L(r1),w2:L(r2)&&R(r2)-L(r2),n1:r1.length,n2:r2.length,sz:r1[0]?r1[0].width:null};},k);
  for(const [nm,k] of [['이름 있는 날(한글날)','2026-10-09'],['이름 없는 날','2026-10-13']]){
    for(const [stk,x,gx] of [[1,0,0],[1.2,.3,.5],[.9,-.2,-.5]]){
      const tune={...base.tune,appCover:{...base.tune.appCover,stk,stkX:x,stkGX:gx}};
      const p=await boot(b,{...base,tune,stamps:{defs,log:{},v3:1,v4:1,lastAt:[]}},{w:390,h:844,touch:true});
      const g=await geo(p,k);
      T(`${nm} · 스티커 ${stk} 좌우 ${x} 간격 ${gx}: 첫 줄과 둘째 줄 오른쪽 끝이 맞음(±1px)`,g.n2>0&&Math.abs(g.r1-g.r2)<=1.2,JSON.stringify(g));
      await p.close();
    }
  }
  // 조정 화면 미리보기의 스티커 크기 = 실제 달력의 스티커 크기
  {
    const st={...base,stamps:{defs,log:{},v3:1,v4:1,lastAt:[]}};
    const p=await boot(b,st,{w:390,h:844,touch:true});
    const real=await p.evaluate(()=>{const x=document.querySelector('#track .panel:nth-child(2) .stp>*');return x?x.getBoundingClientRect().width.toFixed(1):'없음';});
    const realW=await p.evaluate(()=>Math.round(document.querySelector('.track .panel:nth-child(2) .cell').getBoundingClientRect().width));
    await p.click('#nav [data-tab="set"]');await p.waitForTimeout(250);
    await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='tune-open';document.body.appendChild(x);x.click();x.remove();});await p.waitForTimeout(600);
    const prev=await p.evaluate(()=>{const x=document.querySelector('#tnPrev .stp>*');return x?x.getBoundingClientRect().width.toFixed(1):'없음';});
    const cw=await p.evaluate(rw=>[Math.round(document.querySelector('#tnPrev .grid .cell').getBoundingClientRect().width),rw],realW);
    T('미리보기 칸 폭 = 실제 달력 칸 폭',Math.abs(cw[0]-cw[1])<=1,JSON.stringify(cw));
    T('미리보기 스티커 크기 = 실제 달력',Math.abs(real-prev)<=.4,real+' / '+prev);
    T('오류 없음',p.errs.length===0,p.errs.join('|'));await p.close();
  }
  // 스티커 크기는 칸 폭으로만 정함: 명절이 있는 달 · 없는 달을 넘겨도 크기가 같음
  {
    const st={...base,stamps:{defs:defs.map(d=>({...d,rep:'daily'})),log:{},v3:1,v4:1,lastAt:[]}};
    const p=await boot(b,st,{w:390,h:844,touch:true});
    const stz=()=>p.evaluate(()=>{const x=document.querySelector('#track .panel:nth-child(2) .stp>*');return x?x.getBoundingClientRect().width.toFixed(1):'없음';});
    const sz=[await stz()];
    const t0=Date.now();
    for(let i=0;i<3;i++){await p.evaluate(()=>document.querySelector('[data-act="next"]').click());await p.waitForTimeout(450);sz.push(await stz());}
    const ms=Date.now()-t0;
    T('10월 → 11월 → 12월 → 1월: 스티커 크기가 같음(칸 폭으로만)',sz[0]!=='없음'&&sz.every(x=>Math.abs(x-sz[0])<=.2),JSON.stringify(sz));
    T('달을 넘기는 속도: 3번 넘기는 데 3.5초 이내',ms<3500,String(ms));
    T('오류 없음',p.errs.length===0,p.errs.join('|'));await p.close();
  }
  // 오늘 표시(칸 채우기): 모양 조정 화면에서 4가지 중 고름 · 띠는 오른쪽 둥근 선을 따라 휨
  {
    const p=await boot(b,{...base,calLook:'fill'},{w:390,h:844,touch:true});
    const r=await p.evaluate(()=>{const c=document.querySelector('.track .panel:nth-child(2) .cell.today'),a=getComputedStyle(c,'::after'),cs=getComputedStyle(c);return {bw:cs.outlineWidth,rad:cs.borderTopRightRadius,bg:cs.backgroundColor,sh:cs.boxShadow,t:document.documentElement.getAttribute('data-today')};});
    T('기본(v0.145 · v0.172 경계에 걸침): 칸 전체 3px 테두리 · 둥근 모서리 · 바탕 없음 · 그림자 없음',r.t==='b'&&r.bw==='3px'&&parseFloat(r.rad)>=8&&/rgba\(0, 0, 0, 0\)|transparent/.test(r.bg)&&r.sh==='none',JSON.stringify(r));
    // v0.145 오늘 표시 모양 고르기 없앰 (앱 달력은 테두리 하나) — 옛 저장값 a 여도 바탕 · 그림자 없음
    await p.evaluate(()=>{__wx.S.todayLook='a';__wx.save();__wx.render();});await p.waitForTimeout(300);
    const A=await p.evaluate(()=>{const c=document.querySelector('.track .panel:nth-child(2) .cell.today'),cs=getComputedStyle(c);return {t:document.documentElement.getAttribute('data-today'),bg:cs.backgroundColor,sh:cs.boxShadow};});
    T('옛 저장값 a 여도 앱 달력은 테두리 하나(바탕 · 그림자 없음)',A.t==='b'&&A.sh==='none'&&/rgba\(0, 0, 0, 0\)|transparent/.test(A.bg),JSON.stringify(A));
    T('오류 없음',p.errs.length===0,p.errs.join('|'));await p.close();
  }
  T.sum();await b.close();
})();
