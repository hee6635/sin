// v0.245 알람 설정 · 저장 묻기 · 전체 끄기 되돌리기 · 근무 패턴 미리보기 · 보기만 폰 · 설정 찾기
const {chromium,boot,rich}=require('./x_common.js');
const SHOT=process.env.SHOT||'',DK=process.env.DARK?{theme:'dark'}:{};
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')||'{}'));
const act=async(p,a,x='')=>{await p.evaluate(([a,x])=>{const e=[...document.querySelectorAll(`[data-act="${a}"]${x}`)].pop();if(!e)throw new Error('없음 '+a+x);e.click();},[a,x]);await p.waitForTimeout(120);};
const go=async(p,a)=>{await p.evaluate(a=>{const x=document.createElement('button');x.dataset.act=a;document.body.appendChild(x);x.click();x.remove();},a);await p.waitForTimeout(350);};
const shot=async(p,n)=>{if(SHOT){await p.waitForTimeout(600);await p.screenshot({path:`${SHOT}/${n}.png`});}};
const base=()=>{const r=rich();r.link=null;r.fam2=undefined;return {...r,...DK};};
const pat=async p=>(await st(p)).pattern.join('');
{ // 알람 목록 · 전체 끄기
  const s=base();s.alarms=[...s.alarms,{...s.alarms[0],id:'a3',label:'',shift:'*',on:false,sound:false},{...s.alarms[1],id:'a4',label:'퇴근 전',time:'06:00',offset:1,noHol:true}];
  const p=await boot(b,s,{w:360});await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(400);await shot(p,'al1');
  const tx=await p.$$eval('.acard',e=>e.map(x=>x.querySelector('.anx')?x.querySelector('.anx').textContent:''));
  T('카드에 다음에 울리는 날',tx.some(x=>/^(오늘|내일|모레|\d+\/\d+ \(.\))$/.test(x)),tx);T('야간 다음날 · 공휴일 쉼',tx.some(x=>/야간 다음날 · 공휴일 쉼/.test(x)),tx);
  await act(p,'alloff');T('모두 꺼짐',(await st(p)).alarms.every(a=>!a.on));T('다 꺼지면 전체 끄기 버튼 없음',!await p.$('[data-act="alloff"]'));
  await p.click('#toast');await p.waitForTimeout(150);
  T('되돌리면 켜져 있던 것만 켜짐',JSON.stringify((await st(p)).alarms.map(a=>a.on))==='[true,true,false,true]',(await st(p)).alarms.map(a=>a.on));
  // 알람 설정
  await p.click('.acard .acard-n');await p.waitForTimeout(450);await shot(p,'al2');
  T('매일까지 화면 안에 다 보임',await p.$$eval('.alsh .tchip',e=>e.length>=4&&e.every(x=>{const r=x.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})&&e.pop().textContent.trim()==='매일'));
  await act(p,'page-close');T('안 바꿨으면 묻지 않음',!await p.$('#pop.open')&&!await p.$('#page.open'));
  await p.click('.acard .acard-n');await p.waitForTimeout(350);await act(p,'dshift','[data-v="*"]');await act(p,'dsnd-open','[data-v="snz"]');await shot(p,'al3');
  T('다시 울림을 누르면 다시 울림만',await p.evaluate(()=>!!document.querySelector('[data-act="dsnmin"]')&&!document.querySelector('#aVol')));
  await act(p,'dsnd-open','[data-v="snd"]');await shot(p,'al4');T('소리를 누르면 소리만',await p.evaluate(()=>!document.querySelector('[data-act="dsnmin"]')&&!!document.querySelector('#aVol')));
  await act(p,'page-close');T('바꿨으면 물음',await p.evaluate(()=>/저장할까요/.test(document.querySelector('#pop').textContent)));await shot(p,'al5');
  await act(p,'lv-no');T('저장 안 함 = 그대로 · 닫힘',(await st(p)).alarms.every((a,i)=>a.shift===s.alarms[i].shift)&&!await p.$('#page.open'));
  await p.click('.acard .acard-n');await p.waitForTimeout(350);const id=await p.evaluate(()=>document.querySelector('.acard').dataset.id);await act(p,'dshift','[data-v="*"]');await act(p,'page-close');await act(p,'lv-ok');
  T('저장하면 바뀜',(await st(p)).alarms.find(a=>a.id===id).shift==='*'&&!await p.$('#page.open'));
  T('오류 없음 (알람)',!p.errs.length,p.errs);await p.close();
}
{ // 알람 없음
  const p=await boot(b,{...base(),alarms:[]});await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(300);await shot(p,'al0');await p.click('.alempty [data-act="aadd"]');await p.waitForTimeout(300);
  T('알람이 없으면 [알람 추가]',/알람 추가/.test(await p.textContent('#page')));await p.close();
}
{ // 근무 패턴 미리보기
  const s=base(),p=await boot(b,s),old=s.pattern.join('');await go(p,'more-pattern');
  await act(p,'pdel');await p.waitForTimeout(350);await shot(p,'pt1');
  T('칸을 빼도 저장 안 됨 · 아래에서 물음',await pat(p)===old&&/8칸 → 7칸/.test(await p.textContent('.patbar')));
  T('미리보기는 7칸',await p.$$eval('#pgrid .pc',e=>e.length)===7);
  await act(p,'pat-reset');T('정하기 전엔 다른 줄 막음',!await p.$('#pop.open'));
  await act(p,'page-close');T('나가면 버릴지 물음',/버릴까요/.test(await p.textContent('#pop')));await act(p,'pop-close');
  await act(p,'padd');await p.waitForTimeout(100);T('다시 더하면(휴) 원래와 같아져 줄이 사라짐',!await p.$('.patbar'));
  await act(p,'pdel');await p.waitForTimeout(300);await act(p,'pd-drop');T('취소하면 8칸',await p.$$eval('#pgrid .pc',e=>e.length)===8&&await pat(p)===old);
  await act(p,'pcell','[data-i="0"]');await act(p,'pset','[data-s="야"]');T('칸 근무 바꾸기도 미리보기',await pat(p)===old&&!!await p.$('.patbar'));
  await act(p,'pd-today');let z=await st(p);
  T('오늘부터: 새 패턴 · 옛 패턴은 어제까지',z.pattern[0]==='야'&&z.patOld.some(o=>o.until==='2026-10-12'&&o.pattern.join('')===old),z.patOld);
  T('오늘부터 바꿔도 지난 날은 그대로',await p.evaluate(()=>!!localStorage.getItem('eonjeswieo:before-anchor')));
  await act(p,'padd');await act(p,'pd-all');z=await st(p);T('처음부터: 기록이 더 안 쌓임',z.pattern.length===9&&z.patOld.filter(o=>o.until==='2026-10-12').length===1);
  await act(p,'pat-reset');await shot(p,'pt2');T('되돌리기 창 날짜 칸이 창 안',await p.$$eval('#pop .prd',e=>e.length===2&&e.every(x=>x.getBoundingClientRect().right<=document.querySelector('#pop .menu').getBoundingClientRect().right-12)));
  await act(p,'pr-d','[data-v="e"]');await act(p,'tpk-d','[data-v="2026-10-20"]');T('날짜를 고르면 창으로 돌아옴',/10월 20일/.test(await p.textContent('#pop')));
  await act(p,'pr-d','[data-v="s"]');await act(p,'pop-close');T('날짜 고르기를 닫아도 창으로 돌아옴',!!await p.$('#pop .prd'));await act(p,'pop-close');
  await act(p,'personal-on');await p.waitForTimeout(200);await act(p,'page-close');await p.waitForTimeout(300);T('개인 캘린더 ‹ = 근무 패턴',/근무 패턴/.test(await p.textContent('#page .pg-h')));
  await go(p,'fam-edit');T('오류 없음 (패턴)',!p.errs.length,p.errs);await p.close();
}
{ // 가족 고치기 · 메모 자세히 저장 묻기
  const p=await boot(b,base());await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='fam-edit';x.dataset.id='f2';document.body.appendChild(x);x.click();x.remove();});await p.waitForTimeout(350);
  await act(p,'page-close');T('가족: 그대로면 안 물음',!await p.$('#pop.open'));
  await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='fam-edit';x.dataset.id='f2';document.body.appendChild(x);x.click();x.remove();});await p.waitForTimeout(350);
  await p.fill('#feName','조카님');await act(p,'page-close');T('가족: 이름을 바꾸면 물음',/저장할까요/.test(await p.textContent('#pop')));await act(p,'lv-ok');await p.waitForTimeout(200);T('가족: 저장',(await st(p)).family[1].name==='조카님');
  T('오류 없음 (가족)',!p.errs.length,p.errs);await p.close();
}
{ // 설정 첫 화면 · 찾기 · 알림
  const p=await boot(b,base(),{h:780});await p.click('#nav [data-tab="set"]');await p.waitForTimeout(350);await shot(p,'st1');
  T('묶음 이름',(await p.$$eval('.mset .pg-cap',e=>e.map(x=>x.textContent)))+''==='내 달력,보이기,앱');
  await act(p,'more-notif');await p.waitForTimeout(300);await shot(p,'st2');T('알림 화면이 열림',/알림/.test(await p.textContent('#page .pg-h')));await act(p,'page-close');
  await act(p,'srch-open');await p.fill('#srchQ','글자');await p.waitForTimeout(250);await shot(p,'st3');
  T('글자 → 글자 크기',await p.$eval('#srchRes .prow .pl2',e=>e.textContent)==='글자 크기');await p.click('#srchRes [data-act="srch-set"]');await p.waitForTimeout(350);T('누르면 화면 설정',/화면/.test(await p.textContent('#page .pg-h')));
  await act(p,'page-close');await p.waitForTimeout(350);T('‹ 하면 찾기로',!!await p.$('#srchQ')&&await p.inputValue('#srchQ')==='글자');
  await p.fill('#srchQ','인수인계');await p.waitForTimeout(250);await p.evaluate(()=>{const e=[...document.querySelectorAll('[data-act="srch-set"]')].find(x=>x.dataset.a==='tip');e.click();});await p.waitForTimeout(300);T('팁도 바로 펼쳐짐',await p.evaluate(()=>!!document.querySelector('#page .tipg[open] details.tip[open]')));
  await go(p,'more-look');T('모양 세부 조정은 아직 화면에 있음 (스티커 크기 자동 맞춤 뒤 뺌)',!!await p.$('#page [data-act="tune-open"]'));
  T('오류 없음 (설정)',!p.errs.length,p.errs);await p.close();
}
{ // 보기만 폰
  const r=rich(),sch=r.fam2.scheds.dad;sch.overrides={};
  const s={...r,...DK,link:{hid:'dad',role:'guest',name:'엄마',perm:'write',mode:'view',uid:'mom',hash:'',stkAsked:1},anchor:'2026-10-05',overrides:{},family:[],fam2:{...r.fam2,members:[r.fam2.members[0],{uid:'mom',role:'guest',name:'엄마',mode:'view'}],scheds:{dad:sch},reqIn:{},reqOut:{}}};
  const p=await boot(b,s,{wait:900,preInit:"window.AndroidBridge.setAlarms=x=>{window.__al=JSON.parse(x)}"});
  await p.evaluate(()=>__refresh());await p.waitForTimeout(200);
  const n=await p.evaluate(()=>(window.__al||[]).filter(x=>x.shift==='야').slice(0,4).map(x=>new Date(x.at).toLocaleDateString('sv')));
  T('보기만 폰 야간 알람 = 가족 근무 날',n.join()==='2026-10-14,2026-10-15,2026-10-22,2026-10-23',n);
  await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(300);await shot(p,'vw1');
  await p.click('#nav [data-tab="fam"]');await p.waitForTimeout(400);const c=await p.$('.tg-chip');if(c){await c.click();await p.waitForTimeout(700);}
  T('같이 쉬는 날 → 가족 날짜 창',!c||await p.evaluate(()=>!!document.querySelector('#sheet.open')&&!document.querySelector('#sheet [data-act="paint-open"]')),!!c);await shot(p,'vw2');
  T('오류 없음 (보기만)',!p.errs.length,p.errs);await p.close();
}
await b.close();console.log(`통과 ${ok} · 실패 ${bad}`);process.exit(bad?1:0);})();
