// v0.257 유찬(직접 추가) · 와이프(연결) 달력도 내 달력과 같게: 되돌리기 버튼 · 색 있는 휴일 칸 채우기 · 여러 날 요청 버튼 안 잘림 · 기간 띠 안 눌림
const {chromium,boot,rich}=require('./x_common.js');
let ok=0,ng=0;const T=(n,c,x)=>{c?ok++:ng++;console.log((c?'✓ ':'✗ ')+n+(c?'':'  '+JSON.stringify(x||'').slice(0,300)));};
const SH=process.env.SHOT,t=1760000000000;
const st=(o,G)=>{const s=Object.assign(rich(),o);s.link.stkAsked=1;s.memos={};s.requests=[];
 s.family=[{id:'yc',name:'유찬',color:'#10b981',kind:'student',days:[1,2,3,4,5],start:'08:30',end:'15:00',holOff:true,vac:[],team:0},{id:'co',name:'동료',color:'#e5484d',kind:'shift',days:[1,2,3,4,5],start:'09:00',end:'18:00',holOff:true,vac:[],team:1,ov:{'2026-10-23':'연'}}];
 const q=(id,date,st)=>({[id]:{from:G?'mom':'dad',to:G?'dad':'mom',fromName:'나',toName:'상대',date,want:'휴',msg:'',st,reply:st==='accepted'?'좋아요':'',held:false,grp:'',gn:1,lead:false,t,u:t}});
 Object.assign(s.fam2,{memos:{g1:{by:G?'dad':'mom',byName:'상대',date:'2026-10-19',till:'2026-10-22',text:'평창 2박3일 여행',to:['dad','mom'],rev:0,t,color:'#7b5cf0'}},reqIn:{},reqOut:{...q('q1','2026-10-19','pending'),...q('q2','2026-10-27','accepted')},init:true});
 if(G)Object.assign(s,{family:[],link:{hid:'dad',role:'guest',name:'아내',perm:'write',mode:'view',uid:'mom',hash:'',stkAsked:1}}),s.fam2.members=[{uid:'dad',role:'host',name:'남편',mode:'own'},{uid:'mom',role:'guest',name:'아내',mode:'view'}],s.fam2.scheds={dad:s.fam2.scheds.mom};
 return s;};
(async()=>{const b=await chromium.launch();
 const ck=(p,s)=>p.evaluate(s=>{const e=[...document.querySelectorAll(s)].find(e=>{const r=e.getBoundingClientRect();return r.width&&r.left>=-1&&r.right<=innerWidth+1&&getComputedStyle(e).visibility!=='hidden';});if(e)e.click();return !!e;},s);
 const W=(p,n)=>p.waitForTimeout(n);
 const fam=async(p,s)=>{await p.evaluate(()=>document.querySelector('#nav [data-tab="fam"]').click());await W(p,450);await ck(p,s);await W(p,600);};
 for(const [w,h,o] of [[390,700,{}],[344,760,{theme:'dark',shiftPic:true}],[707,700,{calLook:'fill'}]]){
  for(const id of ['yc','co']){const p=await boot(b,st(o),{w,h,fold:true});await fam(p,`[data-act="fam-mancal"][data-id="${id}"]`);const k=id==='yc'?'2026-10-14':'2026-10-22',n=id+' '+w+': ';
   if(id==='co')T(n+'연차 칸에 색이 실림',await p.evaluate(()=>[...document.querySelectorAll('#vcsl .cell[data-k="2026-10-23"]')].some(e=>e.style.getPropertyValue('--cb'))));
   await ck(p,`#vcsl [data-act="man-day"][data-k="${k}"]`);await W(p,650);
   T(n+'안 바꾼 날엔 되돌리기 없음',!await p.$('#sheet .ub')&&!await p.$('#sheet .orig'));
   const r=await p.evaluate(()=>new Promise(res=>{document.querySelector('#sheet .tchips .tchip:not(.on)').click();const X=new Set(),t0=performance.now();let g=0;const f=()=>{const u=document.querySelector('#sheet .ub');if(u)X.add(Math.round(u.getBoundingClientRect().left));g=Math.max(g,document.querySelectorAll('.celgh').length);performance.now()-t0<750?requestAnimationFrame(f):res({n:X.size,g,o:!!document.querySelector('#sheet .orig'),u:!!document.querySelector('#sheet .ub')});};f();}));
   T(n+'바꾸면 되돌리기가 미끄러져 나오고 칸이 톡 · 원래 딱지',r.u&&r.o&&r.n>4&&r.g===1,r);if(SH)await p.screenshot({path:`${SH}/${id}_${w}_chg.png`});
   await ck(p,'#sheet .ub');await W(p,750);
   T(n+'되돌리면 사라지고 원래대로',await p.evaluate(([id,k])=>{const m=__wx.S.family.find(x=>x.id===id);return !document.querySelector('#sheet .ub,.celgh,.rowgh')&&!(m.ov&&m.ov[k]);},[id,k]));
   await ck(p,'#sheet [data-act="man-paint"]');await W(p,500);
   T(n+'칠하기 끝내기 버튼이 화면 안',await p.evaluate(()=>document.querySelector('[data-act="man-paint-off"]').getBoundingClientRect().bottom<=innerHeight));
   T(n+'오류 없음',!p.errs.length,p.errs);await p.ctx.close();}
  for(const G of [0,1]){const p=await boot(b,st(o,G),{w,h,fold:true}),n=(G?'와이프 폰 ':'와이프 달력 ')+w+': ';if(!G)await fam(p,'[data-act="fam-viewcal"]');
   T(n+'기간 띠',await p.evaluate(()=>document.querySelectorAll('#vcsl .pvl:not(.pve)').length)>=4);
   await ck(p,'#vcsl [data-act="vc-day"][data-k="2026-10-19"]');await W(p,650);
   T(n+'요청한 날은 답 기다리는 중 카드',/답 기다리는 중/.test(await p.evaluate(()=>document.querySelector('#sheet').innerText)));if(SH)await p.screenshot({path:`${SH}/vc${G}_${w}_req.png`});
   await p.evaluate(()=>window.__onBack());await W(p,550);await ck(p,'#vcsl [data-act="vc-day"][data-k="2026-10-14"]');await W(p,600);
   if(!await p.$('.vcrq.open .tchips')){await ck(p,'#sheet [data-act="vc-rq"]');await W(p,550);}
   await ck(p,'#sheet [data-act="vc-multi-from"]');await W(p,650);if(SH)await p.screenshot({path:`${SH}/vc${G}_${w}_multi.png`});
   const m=await p.evaluate(()=>{const g=document.querySelector('#vsGo').getBoundingClientRect(),e=document.querySelector('#vcsl .cell[data-k="2026-10-19"] .pvl').getBoundingClientRect();return {b:g.bottom,h:innerHeight,band:e.height,cut:[...document.querySelectorAll('#vcsl .cell:not(.out) .badge')].filter(x=>x.getBoundingClientRect().bottom>x.closest('.cell').getBoundingClientRect().bottom+1).length};});
   T(n+'요청 보내기가 화면 안 · 띠 안 눌림 · 근무 글자 안 잘림',m.b<=m.h&&m.band>=11&&!m.cut,m);T(n+'오류 없음',!p.errs.length,p.errs);await p.ctx.close();}
 }
 await b.close();console.log(`통과 ${ok} · 실패 ${ng}`);process.exit(ng?1:0);})();
