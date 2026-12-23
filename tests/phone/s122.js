// v0.251 다시 살펴보기에서 고친 것: 메모 글자 잘림 · 동그라미 덮기 · 고르기 넘침 · 가족 일정 종류 고르기 · 어두운 화면 색 · 연도
const {chromium,boot,rich}=require('./x_common.js');
let ok=0,bad=0;const T=(n,c,x)=>{c?ok++:bad++;console.log((c?'✓ ':'✗ ')+n+(c?'':'  '+(x||'')));};
const t=1760000000000;
const mine=()=>{const s=rich();s.link.stkAsked=1;s.requests=[];delete s.tune;s.memos={};for(const k of ['2026-10-14','2026-10-15'])s.memos[k]=[{id:'z'+k,text:'외가 가기',shared:true,by:'host',t:1},{id:'y'+k,text:'선물',shared:false,by:'host',t:2}];return s;};
const guest=()=>({onboarded:true,myset:true,addonNote:'done',addons:{},link:{hid:'dad',role:'guest',name:'아내',perm:'write',mode:'view',uid:'mom',hash:'',stkAsked:1},requests:[],family:[],fam2:{members:[{uid:'dad',role:'host',name:'남편',mode:'own'},{uid:'mom',role:'guest',name:'아내',mode:'view'}],scheds:{dad:rich().fam2.scheds.mom},memos:{a3:{by:'dad',byName:'남편',date:'2026-10-15',text:'장 봐줘',to:['dad','mom'],rev:0,t},a4:{by:'dad',byName:'남편',date:'2026-10-15',text:'둘째',to:['dad','mom'],rev:0,t}},reqIn:{},reqOut:{},reqCc:{},me:{sent:0,bonus:0},seenMemo:[],init:true,syncAt:t}});
const click=(p,s)=>p.evaluate(s=>{const e=[...document.querySelectorAll(s)].find(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.left>=-2&&r.left<innerWidth;});if(e)e.click();return !!e;},s);
(async()=>{const b=await chromium.launch();
 for(const [n,f] of [['내 달력',mine],['와이프 폰',guest]])for(const [w,h] of [[360,760],[412,880]]){const p=await boot(b,f(),{w,h,wait:1100});
  const r=await p.evaluate(()=>{const L=[...document.querySelectorAll('.cell[data-k="2026-10-15"]')].filter(c=>{const r=c.getBoundingClientRect();return r.left>=-1&&r.left<innerWidth-5&&r.height>0;})[0];const pl=[...L.querySelectorAll('.pill-wrap .pl')],a=L.querySelector('.badge').getBoundingClientRect(),c=L.getBoundingClientRect();return {n:pl.length,cut:Math.max(...pl.map(e=>parseFloat(getComputedStyle(e).lineHeight)-e.getBoundingClientRect().height)),over:a.bottom-pl[0].getBoundingClientRect().top,out:pl.pop().getBoundingClientRect().bottom-c.bottom};});
  T(`${n} ${w}: 메모 글자가 안 잘리고 동그라미를 안 덮음`,r.n>=2&&r.cut<.6&&r.over<=0&&r.out<=0,JSON.stringify(r));T(`${n} ${w}: 오류 없음`,!p.errs.length,p.errs[0]);await p.close();}
 for(const w of [340,360]){const p=await boot(b,mine(),{w,h:760,wait:700});await click(p,'[data-tab="set"]');await p.waitForTimeout(500);await click(p,'[data-act="more-look"]');await p.waitForTimeout(700);
  const r=await p.evaluate(()=>[...document.querySelectorAll('#page .npseg button')].filter(e=>e.getBoundingClientRect().right>e.closest('.pg-sec').getBoundingClientRect().right-8).map(e=>e.innerText));T(`화면 설정 ${w}: 고르기가 안 넘침`,!r.length,r.join());await p.close();}
 {const p=await boot(b,Object.assign(mine(),{theme:'dark'}),{w:360,h:760,wait:700});await click(p,'[data-tab="fam"]');await p.waitForTimeout(500);
  const c=await p.evaluate(()=>getComputedStyle([...document.querySelectorAll('#view i')].find(e=>e.textContent==='나')).backgroundColor);T('어두운 화면: "나" 동그라미가 보임',c==='rgb(90, 101, 121)',c);
  for(const a of ['fam-set','fam-add','fe-pat','fe-ft']){await click(p,`[data-act="${a}"]`);await p.waitForTimeout(650);}
  const r=await p.evaluate(()=>({t:document.querySelector('#pop .mh').innerText.trim(),h:document.querySelector('#pop .npseg button').offsetHeight,w:document.querySelector('#pop .npseg button').offsetWidth}));T('가족 일정 종류: 고르기 모양 · 제목',r.h>=36&&r.w>100&&!/^·|\n·/.test(r.t),JSON.stringify(r));
  await p.evaluate(()=>{const e=document.querySelector('#pop');e.classList.remove('open');e.innerHTML='';});await click(p,'[data-act="fe-era-add"]');await p.waitForTimeout(650);
  const y=await p.evaluate(()=>[document.querySelector('.tbtn[data-id="eraD"]').innerText,document.querySelector('#eraD').value,new Date().getFullYear()]);T('새 일정 시작 날: 올해가 아니면 연도',+y[1].slice(0,4)===y[2]||y[0].startsWith(y[1].slice(0,4)+'.'),y.join());T('오류 없음',!p.errs.length,p.errs[0]);await p.close();}
 await b.close();console.log(`${ok}/${ok+bad}`);process.exit(bad?1:0);})();
