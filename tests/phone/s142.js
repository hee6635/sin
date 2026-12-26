// v0.268: 이미지 공유를 닫을 때 창은 내려가고 · 보이는 달력이 스르르 커지고 · 아래 버튼 줄이 올라옴 (뒤로가기 · 닫기 버튼 · 끌어내리기 · 바로 다시 열기)
const {chromium,mkT}=require('./lib.js');const {boot,rich}=require('./x_common.js');const J=JSON.stringify,cl=o=>JSON.parse(J(o)),SH=process.env.SHOT||'';
(async()=>{const T=mkT(),b=await chromium.launch(),L=[];
 for(const [n,o] of [['밝게',{}],['어둡게 344 채우기',{w:344,h:760,s:{theme:'dark',calLook:'fill'}}],['펼친 폴드',{w:707,h:820}]])L.push(async()=>{const s=cl(rich());s.tut=1;if(s.link)s.link.stkAsked=1;Object.assign(s,o.s||{});
  const p=await boot(b,s,{w:412,h:892,wait:3800,fold:true,dsf:1,touch:true,...o});const E=(f,a)=>p.evaluate(f,a),W=ms=>p.waitForTimeout(ms);
  const open=async()=>{await E(()=>{const x=document.createElement('button');x.dataset.act='more-share';document.body.appendChild(x);x.click();x.remove();});await W(900);};
  const g=()=>E(()=>{const r=q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.height)];};return {bar:r('#share-action-bar'),nav:r('#nav'),cal:r('#track .panel:nth-child(2) .calwrap'),row:r('#track .panel:nth-child(2) .cell[data-k="2026-10-30"]'),H:innerHeight};});
  const G0=await g();
  await E(()=>document.querySelector('#nav [data-tab="set"]').click());await W(1200);await E(()=>{const x=document.querySelector('[data-act="more-share"]');x.click();});
  T(n+' 설정에서 열기: 화면이 옆으로',await E(()=>!!document.querySelector('.tgh')));await W(900);const G1=await g();T(n+' 열림: 창 위로 한 달',G1.bar[0]>=G1.cal[0]+G1.cal[1]-2&&!await E(()=>document.querySelector('.tgh')),J(G1));
  await E(()=>{window.__onBack();window.__A=document.getAnimations().filter(a=>a.playState==='running');window.__A.forEach(a=>a.pause());});
  const fr=[];for(const t of [0,60,120,200,339]){await E(t=>window.__A.forEach(a=>{a.currentTime=t;}),t);fr.push(await g());if(SH&&(t===60||t===120))await p.screenshot({path:`${SH}/${n}_${t}.png`});}
  const inc=f=>fr.every((x,i)=>!i||f(x)>=f(fr[i-1])-1)&&f(fr[2])>f(fr[0])+8;
  T(n+' 닫기: 처음은 열린 모습 그대로',Math.abs(fr[0].bar[0]-G1.bar[0])<=2&&Math.abs(fr[0].row[0]-G1.row[0])<=2,J([G1,fr[0]]));
  T(n+' 닫기: 창 내려감 · 달력 커짐 · 버튼 줄 올라옴',inc(x=>x.bar[0])&&inc(x=>x.row[0])&&inc(x=>-x.nav[0]),J(fr));
  await E(()=>window.__A.forEach(a=>a.play()));await W(900);const G2=await g();T(n+' 끝나면 원래 달력',J(G2.cal)===J(G0.cal)&&J(G2.row)===J(G0.row)&&J(G2.nav)===J(G0.nav)&&G2.bar[1]===0&&await E(()=>!document.querySelector('#app').matches('.share-out,.share-mode')),J([G0,G2]));
  await open();await E(()=>document.querySelector('[data-act="cancel-share"]').click());await W(80);await open();const G3=await g();T(n+' 닫자마자 다시 열기',J(G3.bar)===J(G1.bar)&&await E(()=>!document.querySelector('#app').matches('.share-out')&&!document.querySelector('#share-action-bar').style.transform),J(G3));
  const cd=await p.context().newCDPSession(p),x=(o.w||412)/2,y0=G3.bar[0]+40,tc=(type,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});await tc('touchStart',y0);for(let i=1;i<=8;i++){await tc('touchMove',y0+i*17);await W(16);}const yb=(await g()).bar[0];await tc('touchEnd');
  const d=await E(()=>Math.round(document.querySelector('#share-action-bar').getBoundingClientRect().top));T(n+' 끌어내려 닫기: 놓은 자리에서 이어짐',yb>G1.bar[0]+60&&(d>=yb-3||d===0),J([yb,d]));await W(900);const G4=await g();T(n+' 끌어내린 뒤 원래대로',J(G4.cal)===J(G0.cal)&&G4.bar[1]===0);
  await open();await E(()=>document.querySelector('[data-act="do-share"],[data-act="share-go"],#share-action-bar .btn:not([data-act="cancel-share"])').click());await W(1800);const G5=await g();T(n+' 보낸 뒤에도 원래 달력',J(G5.cal)===J(G0.cal)&&G5.bar[1]===0&&await E(()=>!document.querySelector('#app').matches('.share-out,.share-mode,.capturing')),J(G5));
  T(n+': 오류 없음',!p.errs.length,p.errs.join('|'));await p.close();});
 await Promise.all(L.map(f=>f().catch(e=>T('끝까지 돎',false,e.message.slice(0,300)))));await b.close();T.sum();})();
