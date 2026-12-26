// v0.271: 알람 "울릴 날" — 이어지는 근무 · 쉬는 날의 몇째 날에 울릴지 (시안 design/alarm-nth 2안)
const {chromium,mkT}=require('./lib.js');const {boot,rich}=require('./x_common.js');const SH=process.env.SHOT;
(async()=>{
  const T=mkT(),J=JSON.stringify,b=await chromium.launch();
  const P8=['주','주','휴','휴','야','야','휴','휴'];
  const st=(o={},al={})=>{const s=JSON.parse(J(rich()));s.link.stkAsked=1;s.tut=1;Object.assign(s,{pattern:P8,anchor:'2026-10-12',overrides:{},pers:[],personal:false,holRest:false},o);
    s.alarms=(o.alarms||[{id:'a1',shift:'주',time:'05:30'}]).map(a=>({label:'',offset:0,on:true,sound:true,vib:true,vol:100,ramp:false,tone:'',toneName:'기본 알람음',snMin:5,snMax:3,once:false,until:0,...a}));return s;};
  const mk=async(s,o={})=>{const p=await boot(b,s,{w:412,h:892,wait:1200,fold:true,preInit:`window.__al=[];const f=j=>{window.__al=JSON.parse(j);};if(window.AndroidBridge)window.AndroidBridge.setAlarms=f;`,...o});await p.evaluate(()=>window.__refresh&&window.__refresh());return p;};
  const days=(p,id='a1',n=6)=>p.evaluate(([id,n])=>window.__al.filter(x=>x.id.startsWith(id+'_')).slice(0,n).map(x=>{const d=new Date(x.at);return `${d.getMonth()+1}/${d.getDate()}`;}).join(' '),[id,n]);
  const edit=async(p,id='a1')=>{await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(400);await p.click(`.acard[data-id="${id}"] .acard-left`);await p.waitForSelector('#page.open .nphero');await p.waitForTimeout(500);};
  const row=p=>p.evaluate(()=>{const r=document.querySelector('#page .nthrow');return r?{b:[...r.querySelectorAll('.nthb button')].map(e=>[e.querySelector('span:last-child').textContent,e.classList.contains('on')]),x:r.querySelector('.nthx').textContent}:null;});
  const tap=async(p,n)=>{await p.click(`#page .nthb button[data-n="${n}"]`);await p.waitForTimeout(350);};
  const save=async p=>{await p.click('#page [data-act="asave"]');await p.waitForTimeout(600);};
  const err=(n,p)=>T(n+' 오류 없음',!p.errs.filter(e=>/PAGEERR/.test(e)).length,p.errs);
  // 오늘 10/12(월) 오전 10시 = 1번째 칸 주 → 주 10/12·13 · 20·21 / 야 16·17 / 휴 14·15 · 18·19
  await Promise.all([
    (async()=>{const p=await mk(st());T('전부 울리는 알람 카드엔 표시 없음',await p.evaluate(()=>{document.querySelector('#nav [data-tab="alarm"]').click();return !document.querySelector('.acard .anth');}));T('예전 알람 그대로: 주간마다 전부',await days(p)==='10/13 10/20 10/21 10/28 10/29 11/5',await days(p));
      await edit(p);let r=await row(p);T('동그라미 2개 · 전부 ✓ · 다음 날짜',J(r)===J({b:[['첫째 날',true],['둘째 날',true]],x:'다음 10/13 (화)'}),J(r));
      if(SH)await p.screenshot({path:SH+'/a.png'});
      const al=await p.evaluate(()=>{const f=s=>document.querySelector(s).getBoundingClientRect().left;const n=[...document.querySelectorAll('#page .pg-sec')][0].querySelectorAll('.pl2');return [...n].map(e=>Math.round(e.getBoundingClientRect().left));});T('줄 이름 왼쪽 맞춤',new Set(al).size===1,J(al));
      await tap(p,2);r=await row(p);T('둘째 날을 끄면 다음 = 첫째 날(10/20)',!r.b[1][1]&&r.x==='다음 10/20 (화)',J(r));
      await tap(p,1);r=await row(p);T('하나는 꼭 남음',r.b[0][1]&&!r.b[1][1],J(r));
      await tap(p,2);await tap(p,1);if(SH)await p.screenshot({path:SH+'/b.png'});await save(p);T('둘째 날만 울림',await days(p)==='10/13 10/21 10/29 11/6 11/14 11/22',await days(p));
      const c=await p.evaluate(()=>document.querySelector('.acard[data-id="a1"] .acard-n').textContent);T('목록에 둘째 날',/둘째 날$/.test(c),c);T('목록 점: 둘째만 채움',await p.evaluate(()=>[...document.querySelectorAll('.acard[data-id="a1"] .nd i')].map(e=>+e.classList.contains('on')).join(''))==='01');if(SH)await p.screenshot({path:SH+'/c.png'});
      await edit(p);r=await row(p);T('다시 열면 고른 그대로',J(r.b.map(x=>x[1]))==='[false,true]');
      await p.click('#page [data-act="doff"][data-v="-1"]');await p.waitForTimeout(400);r=await row(p);T('전날 = 둘째 날의 전날',r.x==='다음 10/20 (화)'&&!r.b[0][1],J(r));
      await p.click('#page [data-act="drep"][data-v="1"]');await p.waitForTimeout(400);T('한 번만: 날짜가 두 번 안 나옴',(await row(p)).x===''&&/10\/20 한 번 울려요/.test(await p.$eval('#page',e=>e.innerText)));
      await tap(p,1);await tap(p,2);T('한 번만 줄 날짜도 따라 바뀜',/10\/19 한 번 울려요/.test(await p.$eval('#page',e=>e.innerText)));await tap(p,2);
      await p.click('#page [data-act="dshift"][data-v="야"]');await p.waitForTimeout(400);T('근무를 바꾸면 전부로',J((await row(p)).b.map(x=>x[1]))==='[true,true]');
      await p.click('#page [data-act="dshift"][data-v="*"]');await p.waitForTimeout(400);T('매일 알람엔 줄 없음',(await row(p))===null);
      await p.click('#page [data-act="dshift"][data-v="연"]');await p.waitForTimeout(400);T('패턴에 없는 근무(연차)엔 줄 없음',(await row(p))===null);err('기본',p);})(),
    (async()=>{   // 쉬는 날 · 연차 · 대근
      const al=[{id:'a1',shift:'휴',time:'09:00',days:[2]},{id:'a2',shift:'주',time:'05:30'},{id:'a3',shift:'주',time:'05:40',days:[2]},{id:'a4',shift:'휴',time:'09:10',days:[1]}];
      let p=await mk(st({alarms:al}));T('쉬는 둘째 날만',await days(p)==='10/15 10/19 10/23 10/27 10/31 11/4',await days(p));T('쉬는 첫째 날만',await days(p,'a4',3)==='10/14 10/18 10/22',await days(p,'a4',3));await p.close();
      p=await mk(st({alarms:al,overrides:{'2026-10-16':'연','2026-10-17':'연','2026-10-22':'주'}}));
      T('연차가 끼면 이어서 세서 넘어간 날은 안 울림',await days(p,'a1',2)==='10/15 10/27',await days(p));
      T('10/18 · 19 (다섯째 · 여섯째 쉬는 날)은 첫째 알람도 안 울림',!/10\/1[89]/.test(await days(p,'a4')),await days(p,'a4'));
      T('대근으로 주간 3일: 전부면 셋째 날도 울림',/10\/20 10\/21 10\/22/.test(await days(p,'a2')),await days(p,'a2'));
      T('대근으로 주간 3일: 둘째 날만 고르면 셋째 날은 안 울림',/10\/21/.test(await days(p,'a3'))&&!/10\/22/.test(await days(p,'a3')),await days(p,'a3'));err('쉬는 날',p);})(),
    (async()=>{   // 야 · 비 · 휴 처럼 쉬는 종류가 붙은 패턴: 휴의 첫째 날은 휴
      const s=st({pattern:['주','야','비','휴','휴'],alarms:[{id:'a1',shift:'휴',time:'09:00',days:[1]}]});s.types.push({k:'비',name:'비번',color:'',rest:true});const p=await mk(s);T('비번 다음 휴무 = 첫째 날',await days(p,'a1',2)==='10/15 10/20',await days(p));err('비번',p);})(),
    (async()=>{   // 7일 · 어두운 화면 · 좁은 폰
      const p=await mk(st({theme:'dark',pattern:['주','주','주','주','주','주','주','휴','휴'],alarms:[{id:'a1',shift:'주',time:'05:30',days:[1,7]}]}),{w:344,h:760});
      T('7일 근무: 첫째 · 7일째',await days(p,'a1',3)==='10/18 10/21 10/27',await days(p));await edit(p);const r=await row(p);T('동그라미 7개 두 줄',r.b.length===7&&r.b[6][0]==='7일째'&&r.b[6][1],J(r));
      const g=await p.evaluate(()=>{const f=[...document.querySelectorAll('#page .nthb button')].map(e=>e.getBoundingClientRect()),s=[...document.querySelectorAll('#page .nthb button>span:last-child')].map(e=>e.getBoundingClientRect());return {rows:new Set(f.map(x=>Math.round(x.top))).size,over:Math.max(...f.map(x=>x.right))>innerWidth-16,hit:s.slice(0,4).some((x,i)=>x.right>s[i+1].left)};});
      T('두 줄 · 넘치지 않음 · 글자 안 겹침',g.rows===2&&!g.over&&!g.hit,J(g));if(SH){await p.evaluate(()=>document.querySelector('#page .nthrow').scrollIntoView({block:'center'}));await p.screenshot({path:SH+'/d.png'});}err('7일',p);})(),
    (async()=>{   // 패턴이 바뀌어 고른 날이 없어지면 전부 울림 · 깨진 값 · 불규칙
      let p=await mk(st({alarms:[{id:'a1',shift:'주',time:'05:30',days:[2]}],pattern:['주','휴','야','휴']}));T('하루짜리 패턴으로 바뀌면 전부 울림',await days(p,'a1',2)==='10/16 10/20',await days(p));await edit(p);T('하루짜리 근무엔 줄 없음',(await row(p))===null);await p.close();
      p=await mk(st({alarms:[{id:'a1',shift:'주',time:'05:30',days:['x',0,99,null]},{id:'a2',shift:'주',time:'05:30',days:'2'}]}));T('깨진 값은 전부로',await days(p,'a1',2)==='10/13 10/20'&&await days(p,'a2',2)==='10/13 10/20');await p.close();
      p=await mk(st({noPat:true,overrides:{'2026-10-13':'주','2026-10-14':'주','2026-10-15':'주','2026-10-20':'주'},alarms:[{id:'a1',shift:'주',time:'05:30',days:[3]}]}));T('불규칙 근무: 적어 둔 날로 셈',await days(p)==='10/15',await days(p));await edit(p);T('불규칙 근무: 동그라미 3개',(await row(p)).b.length===3);err('불규칙',p);})(),
  ]);
  await Promise.all([344,412,717].map(async w=>{const n='아주 긴 알람 이름 적은 경우 스무 글자';const p=await mk(st({pattern:['주','주','주','주','주','주','주','휴','휴'],alarms:[{id:'a1',shift:'주',time:'05:30',label:n,days:[1,3,7]},{id:'a2',shift:'주',time:'05:30',label:n,days:[1,2,3,4,5,6]},{id:'a3',shift:'휴',time:'21:00',label:'출근 준비',days:[2]}]}),{w});await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(400);
    const g=await p.evaluate(()=>[...document.querySelectorAll('.acard')].map(c=>{const r=e=>c.querySelector(e).getBoundingClientRect(),q=c.getBoundingClientRect(),s=r('.sw'),a=r('.anth'),e=c.querySelector('.anth em');return [q.right-s.right>8&&r('.acard-n b').width>=48,a.right<=s.left+1,e.scrollWidth<=e.clientWidth+1,e.textContent];}));
    T(w+' 긴 이름 · 여러 날: 스위치 제자리 · 날 글자 안 잘림',g.length===3&&g.every(x=>x[0]&&x[1]&&x[2]),J(g));await p.close();}));
  await b.close();T.sum();
})();
