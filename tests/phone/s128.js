// v0.257: 근무 그림 색 (t.pcol 1~13 · 없으면 원래 색): 창에서 고르기 · 저장 · 달력 · 위젯 · 가족 · 이상한 값 · 그림 파일
const {chromium,boot,rich}=require('./x_common.js');const fs=require('fs');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const W=(p,t)=>p.waitForTimeout(t),C='.track .panel:nth-child(2) .cell[data-k="';
const pic=(p,k)=>p.evaluate(s=>{const i=document.querySelector(s+' .bpi');return i?i.getAttribute('src').slice(6,-4)+(i.naturalWidth?'':'!못 읽음'):'';},C+k+'"]');
const go=(p,a,d={})=>p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);
const tap=async(p,q,t=450)=>{await p.evaluate(q=>{const e=document.querySelector(q);if(!e)throw Error('없음 '+q);e.click();},q);await W(p,t);};
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')));
const sheet=p=>p.evaluate(()=>{const q=s=>document.querySelector(s),pv=q('#tdPrev .bpi');return {pv:pv&&pv.getAttribute('src').slice(6,-4),on:(q('.pcrow .on')||{dataset:{}}).dataset.v,n:document.querySelectorAll('.pcrow button').length,lb:q('#tdCl').textContent,tile:(q('.picrow .on .bpi')||{getAttribute:()=>'xxxxxx----'}).getAttribute('src').slice(6,-4),h:q('.pcw')?q('.pcw').offsetHeight:0};});
const base=()=>{const s=rich();s.link=Object.assign(s.link||{},{stkAsked:1});s.shiftPic=true;return s;};
{const D=__dirname+'/../../app/src/main/assets/shift/',L=fs.readdirSync(D),B=L.filter(f=>!/c\d+\.png$/.test(f));T('그림 30개 × 색 13개가 모두 있음 · 위젯이 읽는 이름',B.length===30&&B.every(f=>Array.from({length:13},(_,i)=>f.replace('.png','c'+(i+1)+'.png')).every(x=>L.includes(x)&&/^[a-z0-9]+\.png$/.test(x))),L.length);}
await Promise.all([
(async()=>{const p=await boot(b,base(),{w:390,wait:700});await go(p,'type-edit-page',{s:'주'});await W(p,500);let r=await sheet(p);
  T('처음은 원래 색 · 색 13개',r.pv==='day'&&r.on==='0'&&r.n===14&&r.lb==='바탕색',r);
  await p.evaluate(()=>{document.querySelector('.pcrow').scrollLeft=120;});await tap(p,'.pcrow [data-v="11"]');r=await sheet(p);T('고르면 미리보기 · 고른 그림 칸 색이 바뀜',r.pv==='dayc11'&&r.tile==='dayc11'&&r.on==='11',r);
  T('밀어 둔 자리 그대로',await p.evaluate(()=>document.querySelector('.pcrow').scrollLeft)===120);
  T('확인 전에는 달력 그대로',await pic(p,'2026-10-11')==='day');
  await tap(p,'.picrow [data-v="-"]');r=await sheet(p);T('글자 칸을 고르면 그림 색 줄이 접힘',r.h===0&&r.n===0&&r.lb==='색',r);
  await tap(p,'.picrow [data-v="sub"]');r=await sheet(p);T('다른 그림을 골라도 색은 그대로',r.h>40&&r.pv==='subc11'&&r.on==='11',r);
  T('안 고른 그림은 원래 색',await p.evaluate(()=>document.querySelectorAll('.picrow .bpi[src*="c11"]').length===1));
  await tap(p,'[data-act="type-kind"][data-v="1"]');await tap(p,'[data-act="type-kind"][data-v="0"]');r=await sheet(p);T('종류를 바꿔도 그대로 · 고른 색이 보임',r.pv==='subc11'&&await p.evaluate(()=>{const a=document.querySelector('.pcrow'),o=a.querySelector('.on');return o.offsetLeft>=a.scrollLeft&&o.offsetLeft+o.offsetWidth<=a.scrollLeft+a.clientWidth;}),r);
  await tap(p,'.picrow [data-v="day"]');await tap(p,'[data-act="type-save"]',700);T('저장하면 달력도 그 색',await pic(p,'2026-10-11')==='dayc11'&&(await st(p)).types.find(t=>t.k==='주').pcol===11,await pic(p,'2026-10-11'));
  await go(p,'type-edit-page',{s:'주'});await W(p,500);r=await sheet(p);T('다시 열어도 고른 색',r.pv==='dayc11'&&r.on==='11',r);
  await tap(p,'.pcrow [data-v="0"]');await tap(p,'[data-act="type-save"]',700);T('원래 색으로 되돌리면 저장 값도 없음',await pic(p,'2026-10-11')==='day'&&(await st(p)).types.find(t=>t.k==='주').pcol===undefined);
  T('오류 없음(창)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{const p=await boot(b,base(),{w:344,wait:700});await go(p,'type-new-page');await W(p,500);let r=await sheet(p);T('새 근무: 그림이 없으면 색 줄도 없음',r.n===0&&r.lb==='색',r);
  await p.fill('#tdK','대');await p.fill('#tdName','대근');await W(p,450);r=await sheet(p);T('이름을 치면 그림 · 그림 색 줄이 같이',r.pv==='sub'&&r.n===14&&r.h>40,r);T('쓰던 칸 그대로',await p.evaluate(()=>document.activeElement.id==='tdName'));
  await tap(p,'.pcrow [data-v="2"]');await p.fill('#tdName','당직');await W(p,300);r=await sheet(p);T('이름을 고쳐도 고른 색 유지',r.pv==='dutyc2'&&r.on==='2',r);
  await tap(p,'[data-act="type-sp"][data-v="0"]');r=await sheet(p);T('글자로 바꾸면 모두 접힘',!r.pv&&r.n===0&&r.lb==='색',r);await tap(p,'[data-act="type-sp"][data-v="1"]');r=await sheet(p);T('그림으로 다시',r.pv==='dutyc2'&&r.on==='2',r);
  T('옆으로 안 넘침',await p.evaluate(()=>document.querySelector('#sheet').scrollWidth<=document.querySelector('#sheet').clientWidth));T('오류 없음(새 근무)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{const s=base();s.types.find(t=>t.k==='주').pcol=7;s.types.find(t=>t.k==='야').pcol=99;s.types.find(t=>t.k==='휴').pcol='3';
  const p=await boot(b,s,{w:390,wait:700});T('이상한 색 번호는 버림',[await pic(p,'2026-10-11'),await pic(p,'2026-10-14'),await pic(p,'2026-10-12')].join()==='dayc7,night,off',[await pic(p,'2026-10-11'),await pic(p,'2026-10-14'),await pic(p,'2026-10-12')]);
  const w=JSON.parse(await p.evaluate(async()=>{let o='';window.AndroidBridge.setWidgetData=x=>{o=x;};window.__wx.pushWidgetNow();await new Promise(r=>setTimeout(r,900));return o;}));
  T('위젯에도 색 입힌 그림 이름',w.days.find(x=>x.k==='2026-10-11').pc==='dayc7',w.days.find(x=>x.k==='2026-10-11').pc);
  if(process.env.OUTW)fs.writeFileSync(process.env.OUTW,JSON.stringify(w));
  const f=await p.evaluate(()=>{const o=__wx.famPayload(),c=__wx.famCleanSched(JSON.parse(JSON.stringify(o)));const bad=__wx.famCleanSched(Object.assign({},o,{types:[{k:'주',name:'주간',color:'',pcol:'../x'},{k:'야',name:'야간',color:'',pcol:14}]}));return [o.types.find(t=>t.k==='주').pcol,o.types.find(t=>t.k==='휴').pcol===undefined,c.types.find(t=>t.k==='주').pcol,bad.types.every(t=>t.pcol===undefined)];});
  T('가족에게 보내고 받는 값에 색 · 이상한 값은 버림',f[0]===7&&f[1]&&f[2]===7&&f[3],f);
  T('오류 없음(위젯)',!p.errs.length,p.errs);await p.close();})()
]);console.log(`s128: ${ok} 통과 ${bad} 실패`);await b.close();process.exit(bad?1:0);})();
