// v0.263: 개인 캘린더 · 근무표 없는 폰의 알람은 매일 · 가족 탭 두 줄 · 설정 타일 3개 · 뗀 포스트잇 제목 · 동기화 시간 글자 · 긴 가족 이름 한 줄
const {chromium,boot,mkT,base}=require('./lib.js');const SH=process.env.SHOT||'';const J=JSON.stringify,cl=o=>JSON.parse(J(o));
const E0={...base,overrides:{},memos:{},alarms:[],family:[],link:null,fam2:null},PERS={...E0,personal:true,pers:[{f:'2026-10-12',t:''}]},NONE={...E0,myset:false,noPat:true,patternName:''};
(async()=>{const T=mkT();const b=await chromium.launch();
 const mk=async(st,o={})=>{const p=await boot(b,cl(st),{w:412,h:892,fold:true,...o});p.E=(f,a)=>p.evaluate(f,a);p.W=ms=>p.waitForTimeout(ms);
  p.act=async(a,d={})=>{await p.E(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);await p.W(600);};
  p.tab=async t=>{await p.click(`#nav [data-tab="${t}"]`);await p.W(600);};p.shot=async n=>{if(SH)await p.screenshot({path:`${SH}/${n}.png`});};
  p.al=()=>p.E(()=>({chips:[...document.querySelectorAll('#page .tchip')].map(e=>e.dataset.v+(e.classList.contains('on')?'!':'')).join(),off:!!document.querySelector('#page [data-act="doff"]')}));return p;};
 const end=async(p,n)=>{T(n+': 오류 없음',!p.errs.length,p.errs.join('|'));await p.close();};
 await Promise.all([
 ...[['개인 캘린더',PERS,{}],['근무표 안 만든 폰',NONE,{}],['개인 캘린더 344 큰 글씨 어둡게',{...PERS,fontScale:120,theme:'dark'},{w:344,h:760}]].map(async([n,st,o],i)=>{const p=await mk(st,o);
   await p.E(()=>{window.__al=[];const B=window.AndroidBridge=window.AndroidBridge||{};B.setAlarms=j=>{window.__al.push(j);};});
   await p.tab('alarm');await p.act('aadd');let r=await p.al();T(n+': 알람 추가 = 매일만 · 전날/당일 없음',r.chips==='*!'&&!r.off,J(r));await p.shot('al'+i);
   await p.act('asave');await p.W(500);r=await p.E(()=>({a:__wx.S.alarms.map(a=>a.shift+a.offset),j:String(window.__al.slice(-1)[0]||''),v:document.querySelector('#view').innerText}));
   T(n+': 저장하면 폰에 울릴 시각이 실제로 넘어감',r.a.join()==='*0'&&r.j.length>40&&!/울릴 날이 없/.test(r.v),J([r.a,r.j.slice(0,80)]));
   await p.tab('fam');r=await p.E(()=>({row:[...document.querySelectorAll('#view .prow')].map(e=>e.dataset.act).join(),ftt:!!document.querySelector('#view .ftt'),t:document.querySelector('#view').innerText,c:[...document.querySelectorAll('#view .prow')].every(e=>e.scrollWidth<=e.clientWidth+1)}));
   T(n+': 가족 탭 = 초대 · 내 폰에만 추가 두 줄',r.row==='link-invite,fam-add'&&!r.ftt&&r.c&&!/없음|–/.test(r.t),J(r));await p.shot('fam'+i);
   await p.click('#view .prow[data-act="fam-add"]');await p.W(700);T(n+': 내 폰에만 추가가 열림',await p.E(()=>!!document.querySelector('#pop.open,#sheet.open,#page.open,.page.open')));await p.shot('add'+i);await p.E(()=>window.__onBack());await p.W(500);
   await p.tab('set');r=await p.E(()=>[...document.querySelectorAll('#view .stile')].slice(0,4).map(e=>e.dataset.act).join());
   T(n+': 설정 내 달력 타일',i===1?/^more-pattern,stk-board/.test(r):/^personal-off,stk-board,fam-set,more-look/.test(r),r);await p.shot('set'+i);await end(p,n);}),
 (async()=>{const n='개인 캘린더 · 전에 만든 주간 알람',p=await mk({...PERS,alarms:[{id:'x1',time:'06:00',shift:'주',offset:-1,on:true,sound:true,vib:true,vol:100}]});await p.tab('alarm');
   await p.act('aedit',{id:'x1'});let r=await p.al();T(n+': 근무가 그대로 보임',/주!/.test(r.chips)&&/\*/.test(r.chips)&&r.off,J(r));
   await p.click('#page .tchip[data-v="*"]');await p.W(400);r=await p.al();T(n+': 매일로 바꾸면 매일만',r.chips==='*!'&&!r.off,J(r));
   await p.act('asave');r=await p.E(()=>__wx.S.alarms.map(a=>a.shift+a.offset).join());T(n+': 전날 값도 풀림','*0'===r,r);await end(p,n);})(),
 (async()=>{const n='근무표 있는 폰',p=await mk(E0);await p.tab('alarm');await p.act('aadd');let r=await p.al();T(n+': 알람은 전과 같음',/^주!/.test(r.chips)&&/\*$/.test(r.chips)&&r.off,J(r));await p.E(()=>window.__onBack());await p.W(500);
   await p.tab('fam');T(n+': 가족 시간표 그대로',await p.E(()=>!!document.querySelector('#view .ftt')&&!document.querySelector('#view .fam0')));
   await p.tab('set');T(n+': 근무 패턴 타일 그대로',await p.E(()=>!!document.querySelector('#view [data-act="more-pattern"]')&&!document.querySelector('#view [data-act="personal-off"]')));
   await p.tab('cal');await p.act('pi-past');r=await p.E(()=>document.querySelector('#pop .mh').innerText.replace(/\s+/g,' ').trim());T(n+': 뗀 포스트잇 제목',/^(뗀 포스트잇 10월|10월 뗀 포스트잇)$/.test(r),r);await p.shot('past');await end(p,n);})(),
 (async()=>{const n='동기화 글자',p=await mk(E0);for(const [m,re] of [[10,/^$/],[45,/^45분 전 동기화$/],[185,/^3시간 전 동기화$/],[3000,/^2일 전 동기화$/]]){
   const r=await p.E(m=>{const S=__wx.S;S.link={role:'host',mode:'share',fid:'x',uid:'u'};S.fam2={...(S.fam2||{}),syncAt:Date.now()-m*60000,members:[],scheds:{},memos:{}};try{return [document.querySelector("#nav [data-tab=\"cal\"]").click(),document.querySelector("#nav [data-tab=\"fam\"]").click(),(document.querySelector('#syncl')||{}).textContent];}catch(e){return [0,'!'+e.message];}},m);await p.W(450);r[1]=await p.E(()=>(document.querySelector("#syncl")||{}).textContent);T(n+`: ${m}분`,re.test(r[1]),J(r));}await p.close();})(),
 (async()=>{const n='긴 이름 큰 글씨',nm=['우리집막내유찬이','사랑하는우리와이프'];const p=await mk({...E0,fontScale:120,family:nm.map((x,i)=>({id:'m'+i,name:x,kind:'manual',color:'#a6c6e2',events:[]}))},{w:344,h:760});await p.tab('fam');
   const r=await p.E(()=>{const c=[...document.querySelectorAll('.nc.fc2')].filter(e=>e.querySelector('.cst>small'));return c.map(e=>{const s=e.querySelector('.cst>small');return [s.textContent,s.offsetHeight,parseFloat(getComputedStyle(s).lineHeight),e.offsetHeight];});});
   T(n+': 한 줄 · 카드 높이 같음',r.length===2&&r.every(x=>x[1]<=x[2]*1.4)&&r[0][3]===r[1][3],J(r));await p.shot('name');await end(p,n);})()]);
 await b.close();T.sum();})();
