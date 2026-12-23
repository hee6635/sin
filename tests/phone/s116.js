// v0.245 처음 설정 3단계 · 다시 할 때 지키기 · 알람이 출근 시간을 따라감
const {chromium,boot,T:TT}=require('./x_common.js');
const SHOT=process.env.SHOT||'';
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')||'{}'));
const ob=(p,a,x='')=>p.click(`#onboard [data-act="${a}"]${x}`);
const chg=(p,id,v)=>p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,v]);
const cell=(p,k)=>p.$eval(`.track .panel:nth-child(2) .cell[data-k="${k}"] .bwrap`,e=>e.textContent.trim());
const shot=async(p,n)=>{if(SHOT){await p.waitForTimeout(450);await p.screenshot({path:`${SHOT}/${n}.png`});}};
{ // 처음
  const p=await boot(b,null);await shot(p,'ob0');
  await ob(p,'ob-mine');await shot(p,'ob1');
  T('오후 · 상주도 고르기 전부터 제 색',await p.evaluate(()=>[...document.querySelectorAll('#onboard .pre .badge')].filter(e=>/오|상/.test(e.textContent)).every(e=>e.classList.contains('c'))));
  await ob(p,'ob-preset','[data-v="4-3"]');await p.waitForTimeout(450);
  T('넘김 뒤 옛 화면이 안 남음',await p.evaluate(()=>document.querySelectorAll('#onboard .ob-b').length)===1);
  await ob(p,'ob-pos','[data-v="4"]');await shot(p,'ob2');
  await ob(p,'ob-next');await p.waitForTimeout(450);
  T('4조3교대 야간 23:00 → 알람 20:30',await p.evaluate(()=>[obTmS_2.value,obTmE_2.value,obT_2.value].join())==='23:00,07:00,20:30',await p.evaluate(()=>[obTmS_2.value,obTmE_2.value,obT_2.value].join()));
  await chg(p,'obTmS_0','06:30');await p.waitForTimeout(80);
  T('출근을 30분 당기면 알람도 30분 당겨짐',await p.evaluate(()=>obT_0.value)==='05:20',await p.evaluate(()=>obT_0.value));
  await chg(p,'obT_1','12:00');await chg(p,'obTmS_1','14:00');await p.waitForTimeout(80);
  T('직접 고친 알람은 그대로',await p.evaluate(()=>obT_1.value)==='12:00');
  await chg(p,'obTmS_2','00:30');await p.waitForTimeout(80);await shot(p,'ob3');
  await ob(p,'ob-finish');await shot(p,'ob4');await ob(p,'ob-done');await p.waitForTimeout(300);
  const s=await st(p);
  T('알람 3개 · 자정 넘어 출근이면 전날 밤 알람',s.alarms.length===3&&s.alarms.find(a=>a.shift==='야').time==='22:00'&&s.alarms.find(a=>a.shift==='야').offset===-1,s.alarms.map(a=>[a.shift,a.time,a.offset]));
  T('오류 없음',!p.errs.length,p.errs);await p.close();
}
{ // 상주: 요일은 저절로 · 달력만
  const p=await boot(b,null);await ob(p,'ob-mine');await ob(p,'ob-preset','[data-v="week"]');await p.waitForTimeout(450);
  T('상주는 고르는 칸 없이 달력만 · 공휴일(10/9)은 휴',await p.evaluate(()=>!document.querySelector('#onboard .pos')&&[...document.querySelectorAll('#onboard .mcal .g>.c')].find(e=>!e.classList.contains('out')&&e.querySelector('span').textContent==='9').textContent.includes('휴')));
  await ob(p,'ob-next');await ob(p,'ob-finish');const s=await st(p);T('상주 저장',s.holRest===true&&s.pattern.length===7);await p.close();
}
{ // 다시 하기
  const old={onboarded:true,myset:true,noPat:false,anchor:'2026-10-06',pattern:['주','주','휴','휴','야','야','휴','휴'],teamOffsets:[6,4,0,2],myTeam:1,overrides:{'2026-10-02':'휴','2026-10-20':'교'},alarms:[{id:'a1',time:'05:40',shift:'주',on:true,sound:true,vib:true,vol:60}],shiftTimes:{주:{start:'07:00',end:'19:00'}},addonNote:'done',addons:{},memos:{}};
  const p=await boot(b,old);
  const pastB=await cell(p,'2026-10-07'),d5=await cell(p,'2026-10-05');
  await p.click('#nav [data-tab="set"]');await p.waitForTimeout(150);await p.click('[data-act="more-pattern"]');await p.waitForTimeout(250);await p.click('[data-act="redo-onboard"]');await p.waitForTimeout(200);
  await ob(p,'ob-preset','[data-v="2"]');await p.waitForTimeout(400);await ob(p,'ob-pos','[data-v="1"]');await ob(p,'ob-next');await p.waitForTimeout(400);
  T('있던 알람 시각이 보임',await p.evaluate(()=>obT_0.value)==='05:40');
  T('없던 야간 알람은 꺼진 채',await p.evaluate(()=>obOn_1.checked)===false);
  await chg(p,'obTmS_0','06:00');await ob(p,'ob-finish');await ob(p,'ob-done');await p.waitForTimeout(500);
  const s=await st(p);
  T('바꾼 근무 2개 그대로',s.overrides['2026-10-02']==='휴'&&s.overrides['2026-10-20']==='교',s.overrides);
  T('주간 알람은 하나 · 시각만 04:40 · 다른 값 그대로',s.alarms.length===1&&s.alarms[0].id==='a1'&&s.alarms[0].time==='04:40'&&s.alarms[0].vol===60,s.alarms.map(a=>[a.shift,a.time]));
  T('지난 날은 옛 순서 그대로',await cell(p,'2026-10-07')===pastB&&await cell(p,'2026-10-05')===d5,[pastB,await cell(p,'2026-10-07')]);
  T('오늘(10/12)부터 새 순서: 야 휴 주',(await cell(p,'2026-10-12'))+(await cell(p,'2026-10-13'))+(await cell(p,'2026-10-14'))==='야휴주');
  T('옛 순서 한 줄 남음',s.patOld.length===1&&s.patOld[0].until==='2026-10-12',s.patOld);
  T('오류 없음(다시)',!p.errs.length,p.errs);await p.close();
}
console.log(ok,'통과',bad,'실패');await b.close();})();
