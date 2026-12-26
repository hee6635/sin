// v0.270: 근무를 바꾸면 날짜 창을 닫거나 앱을 나갈 때 가족에게 한 번 올림 (열어 둔 동안은 모아 둠 · 되돌리면 안 올림)
const {chromium,mkT}=require('./lib.js');const {boot,rich}=require('./x_common.js');
(async()=>{
  const T=mkT();const b=await chromium.launch();const s=rich();s.link.stkAsked=1;s.tut=1;s.myset=true;s.link.mode='own';
  // 가짜 서버: 근무표 올린 것만 적어 둠 (읽기는 실패 = 오프라인처럼 → 연결 정보는 그대로)
  const preInit=`window.FIREBASE_CONFIG={apiKey:'x',projectId:'x'};window.__up=[];const no=()=>Promise.reject(new Error('offline'));const u={uid:'meuid0000000000000000000001'};
    const doc=(...a)=>({path:a.slice(1).join('/')});
    window.FB={initializeApp:()=>({}),auth:{initializeAuth:()=>({currentUser:u}),onAuthStateChanged:(a,f)=>{setTimeout(()=>f(u),0);return ()=>{};}},
      fs:new Proxy({initializeFirestore:()=>({}),persistentLocalCache:()=>({}),persistentSingleTabManager:()=>({}),doc,collection:doc,query:x=>x,where:()=>0,serverTimestamp:()=>0,onSnapshot:()=>()=>{},
        setDoc:async(r,d)=>{if(/schedules/.test(r.path))window.__up.push(JSON.parse(JSON.stringify(d.overrides)));}},{get:(o,k)=>k in o?o[k]:no})};`;
  const mk=async()=>{const p=await boot(b,s,{w:412,h:892,wait:1500,fold:true,preInit});await p.waitForTimeout(3500);await p.evaluate(()=>{window.__up.length=0;});return p;};
  const up=p=>p.evaluate(()=>window.__up),K='2026-10-20',K2='2026-10-21';
  const open=async(p,k)=>{await p.evaluate(k=>{const c=[...document.querySelectorAll(`.cell[data-k="${k}"]`)].find(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width;});c.click();},k);await p.waitForSelector('#sheet.open.fold');await p.waitForTimeout(700);};
  const set=async(p,i)=>{await p.evaluate(i=>{const l=[...document.querySelectorAll('#sheet [data-act="setshift"]:not(.on)')];l[i].click();},i);await p.waitForTimeout(250);};
  const cur=p=>p.evaluate(()=>document.querySelector('#sheet [data-act="setshift"].on').dataset.s);
  const pick=async(p,v)=>{await p.evaluate(v=>document.querySelector(`#sheet [data-act="setshift"][data-s="${v}"]`).click(),v);await p.waitForTimeout(250);};
  const hide=(p,h)=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));},h);
  await Promise.all([
    (async()=>{const p=await mk();await open(p,K);const o=await cur(p);
      await set(p,0);await p.waitForTimeout(3200);T('창을 연 채 3초: 아직 안 올림',(await up(p)).length===0,JSON.stringify(await up(p)));
      const v=await p.evaluate(o=>[...document.querySelectorAll('#sheet [data-act="setshift"]:not(.on)')].map(e=>e.dataset.s).find(x=>x!==o),o);await pick(p,v);await p.waitForTimeout(2800);T('다시 바꿔도 아직',(await up(p)).length===0);
      await p.evaluate(()=>window.__onBack());await p.waitForTimeout(400);let l=await up(p);T('창을 닫으면 바로 한 번 · 마지막 근무',l.length===1&&l[0][K]===v,JSON.stringify([l,v]));
      await p.waitForTimeout(3000);T('그 뒤로 더 안 올림',(await up(p)).length===1);
      await open(p,K);await pick(p,o);await p.waitForTimeout(2800);T('되돌리는 중에도 안 올림',(await up(p)).length===1);await pick(p,v);await p.waitForTimeout(2800);await p.evaluate(()=>window.__onBack());await p.waitForTimeout(3200);
      T('바꿨다가 닫기 전에 되돌리면 안 올림',(await up(p)).length===1,JSON.stringify(await up(p)));
      await open(p,K);await set(p,0);await p.evaluate(()=>window.__onBack());await p.waitForTimeout(3200);T('바꾸고 바로 닫아도 올라감 (한 번)',(await up(p)).length===2);
      T('오류 없음',!p.errs.filter(e=>/PAGEERR/.test(e)&&!/offline/.test(e)).length,p.errs);})(),
    (async()=>{const p=await mk();await open(p,K);await set(p,0);const v=await cur(p);await hide(p,true);await p.waitForTimeout(300);let l=await up(p);
      T('바꾸자마자 앱을 나가면 바로 올림',l.length===1&&l[0][K]===v,JSON.stringify(l));
      await hide(p,false);await p.waitForTimeout(3000);T('돌아와서 또 안 올림',(await up(p)).length===1);
      await set(p,1);await p.waitForTimeout(3000);T('돌아온 뒤 창이 열려 있으면 다시 모아 둠',(await up(p)).length===1);
      await hide(p,true);await p.waitForTimeout(300);T('3초 넘게 열어 두다 나가도 올림',(await up(p)).length===2);
      T('오류 없음(2)',!p.errs.filter(e=>/PAGEERR/.test(e)&&!/offline/.test(e)).length,p.errs);})(),
    (async()=>{const p=await mk();await open(p,K);await set(p,0);await p.waitForTimeout(2800);
      await p.evaluate(k=>{const e=document.querySelector(`#sheet [data-k="${k}"]`)||[...document.querySelectorAll(`.cell[data-k="${k}"]`)].find(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width;});e.click();},K2);await p.waitForTimeout(900);
      await set(p,0);await p.waitForTimeout(2800);const n=(await up(p)).length;await p.evaluate(()=>window.__onBack());await p.waitForTimeout(500);const l=await up(p);
      T('옆 날짜까지 바꾸고 닫으면 두 날이 한 번에',n===0&&l.length===1&&K in l[0]&&K2 in l[0],JSON.stringify([n,l]));})(),
  ]);
  await b.close();T.sum();
})();
