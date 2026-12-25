// v0.257 관리자 별명: 준 사람에게 내가 부를 이름을 적음 (이 폰에만)
const {chromium,boot,rich}=require('./x_common.js');
let ok=0,ng=0;const T=(n,c,x)=>{c?ok++:ng++;console.log((c?'✓ ':'✗ ')+n+(c?'':'  '+String(x||'').slice(0,300)));};
(async()=>{const b=await chromium.launch(),SH=process.env.SHOT;
 const open=p=>p.evaluate(()=>{const C=[['u1','이지현','HKU-P4F'],['u2','남편','L4P-SJS'],['u3','새로미','JP9-CP7'],['u4','아내','LXT-J6H']];
  __wx.admTest(C.map(c=>({uid:c[0],name:c[1],code:c[2]})),C.map(c=>({to:c[0],name:c[1],code:c[2],n:0,what:'무제한 켬'})),C.map(c=>({uid:c[0],name:c[1],code:c[2],n:0,vip:true,noAds:true})));__wx.openAdmPage();});
 const txt=p=>p.evaluate(()=>document.querySelector('#page').innerText.replace(/\s+/g,' '));
 for(const [w,theme] of [[360,'light'],[390,'dark']]){
  const s=rich();s.theme=theme;const p=await boot(b,s,{w,h:760});await open(p);await p.waitForTimeout(400);
  T(w+' 별명 없으면 원래 이름',/이지현 · HKU-P4F/.test(await txt(p))&&await p.evaluate(()=>!document.querySelector('.admrn')));
  await p.click('[data-act="adm-who"][data-u="u2"]');await p.waitForTimeout(300);
  await p.fill('#admNick','<b>김반장 남편');await p.fill('#admNick','김반장 남편');await p.press('#admNick','Enter');await p.waitForTimeout(100);
  T('엔터로 자판 내려감',await p.evaluate(()=>document.activeElement.id!=='admNick'));if(SH)await p.screenshot({path:`${SH}/adm_${w}_1.png`});
  await p.click('[data-act="adm-clear"]');await p.waitForTimeout(300);let t=await txt(p);if(SH)await p.screenshot({path:`${SH}/adm_${w}_2.png`});
  T('준 사람에 별명 · 원래 이름은 옅게',/김반장 남편 남편 · L4P-SJS/.test(t),t);
  T('최근 기록도 별명',/무제한 켬 · 김반장 남편 · L4P-SJS/.test(t),t);
  await p.fill('#admQ','김반장');await p.press('#admQ','Enter');await p.waitForTimeout(250);
  T('별명으로 찾기',await p.evaluate(()=>document.querySelectorAll('[data-act="adm-pick"]').length)===1);
  const sv=await p.evaluate(()=>{const S=__wx.S;return {n:JSON.stringify(S.admNick),pay:JSON.stringify(__wx.famPayload()),back:JSON.stringify(JSON.parse(localStorage.getItem('eonjeswieo:v1')).admNick||null)};});
  T('이 폰에 저장 · 가족에게 안 감',sv.n==='{"u2":"김반장 남편"}'&&sv.back===sv.n&&!sv.pay.includes('김반장'),JSON.stringify(sv).slice(0,300));
  await p.evaluate(()=>{const e=document.querySelector('[data-act="adm-who"][data-u="u2"]');e.click();});await p.waitForTimeout(250);await p.fill('#admNick','');await p.click('[data-act="adm-clear"]');await p.waitForTimeout(250);
  T('비우면 원래 이름으로',await p.evaluate(()=>!document.querySelector('.admrn')&&!Object.keys(__wx.S.admNick).length));
  T('옆으로 안 넘침 · 오류 없음',!p.errs.length&&await p.evaluate(()=>document.querySelector('#page').scrollWidth<=innerWidth),p.errs.join());await p.ctx.close();}
 {const s=rich();s.admNick={u1:'가'.repeat(30),u2:5,u3:'  ',u4:'아내 폰'};const p=await boot(b,s,{w:390});T('깨진 저장 값 정리',await p.evaluate(()=>JSON.stringify(__wx.S.admNick))===JSON.stringify({u1:'가'.repeat(12),u4:'아내 폰'}));await p.ctx.close();}
 await b.close();console.log(`통과 ${ok} · 실패 ${ng}`);process.exit(ng?1:0);})();
