// v0.258: 직접 추가한 가족(유찬) 일정 종류의 그림 · 그림 색 + 지난 알람 기록
const {chromium,boot,rich}=require('./x_common.js');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const T=(n,c,x)=>{if(c)ok++;else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x));}};
const W=(p,t)=>p.waitForTimeout(t),SHOT=process.env.SHOT;
const go=(p,a,d={})=>p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d);document.body.appendChild(x);x.click();x.remove();},[a,d]);
const tap=async(p,q,t=450)=>{await p.evaluate(q=>{const e=document.querySelector(q);if(!e)throw Error('없음 '+q);e.click();},q);await W(p,t);};
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('eonjeswieo:v1')));
const win=p=>p.evaluate(()=>{const q=s=>document.querySelector('#pop '+s),g=e=>e?e.getAttribute('src').slice(6,-4):'';return {pv:g(q('#ftPrev .bpi')),pt:q('#ftPrev')?q('#ftPrev').textContent:'',on:(q('.pcrow .on')||{dataset:{}}).dataset.v,n:document.querySelectorAll('#pop .pcrow button').length,cl:q('#ftCl')?q('#ftCl').textContent:null,tile:g(q('.picrow .on .bpi')),h:q('.picw')?q('.picw').offsetHeight:0,sp:(q('[data-act="type-sp"].on')||{dataset:{}}).dataset.v};});
const over=p=>p.evaluate(()=>{const m=document.querySelector('#pop .menu');return [m.scrollWidth-m.clientWidth,Math.round(m.getBoundingClientRect().bottom-innerHeight)];});
const base=pic=>{const s=rich();s.shiftPic=pic;s.link=null;s.fam2=null;const f=s.family.find(x=>x.kind==='student');f.name='유찬';f.ftypes=[{k:'on',name:'유치원',s:'09:00',e:'15:00',color:'#a3d4b5'},{k:'t1',name:'수영',s:'09:00',e:'10:00',color:'#f3c99a'},{k:'off',name:'쉬는 날',rest:true},{k:'t2',name:'방학',rest:true,pic:'vac'}];f.ov={'2026-10-15':'t2','2026-10-16':'t1'};f.vac=[];return s;};
const open=async(p,k)=>{await go(p,'fe-ft',{k});await W(p,500);};
const cell=(p,k)=>p.evaluate(k=>{const c=[...document.querySelectorAll('#page .cell[data-k="'+k+'"]')].find(x=>x.offsetWidth&&!x.classList.contains('dim'))||document.querySelector('#page .cell[data-k="'+k+'"]');const i=c&&c.querySelector('.bpi');return i?i.getAttribute('src').slice(6,-4)+(i.naturalWidth?'':'!'):c?'글자':'없음';},k);
const edit=async p=>{await go(p,'fam-edit',{id:'f2'});await W(p,500);await tap(p,'[data-act="fe-pat"],[data-act="fam-pat"],[data-act="fp-open"]',600);};
await Promise.all([
...[[390,844,'light'],[344,740,'dark'],[820,900,'light']].map(async([w,h,th])=>{const s=base(true);s.theme=th;const p=await boot(b,s,{w,h,wait:700});
  await edit(p);await open(p,'on');let r=await win(p);
  T(w+' 그림 모드: 이름과 맞는 그림 · 색 13개',r.pv==='school'&&r.tile==='school'&&r.n===14&&r.on==='0'&&r.sp==='1'&&r.cl==='바탕색',r);
  if(SHOT)await p.screenshot({path:`${SHOT}/ft_${w}.png`});const o=await over(p);T(w+' 옆 · 아래로 안 넘침',o[0]<=0&&o[1]<=0,o);
  await tap(p,'#pop .picrow [data-v="edu"]');await tap(p,'#pop .pcrow [data-v="9"]');r=await win(p);T(w+' 그림 · 색 고르기',r.pv==='educ9'&&r.tile==='educ9'&&r.on==='9',r);
  await tap(p,'#pop [data-act="ft-col"]:nth-child(2)');r=await win(p);T(w+' 바탕색을 바꿔도 그림 그대로',r.pv==='educ9'&&r.on==='9',r);
  await tap(p,'#pop [data-act="ft-rest"][data-v="1"]');r=await win(p);T(w+' 쉬는 날로 바꿔도 그림 그대로 · 바탕색 줄은 없음',r.pv==='educ9'&&r.cl===null,r);await tap(p,'#pop [data-act="ft-rest"][data-v="0"]');
  await tap(p,'#pop .picrow [data-v="-"]');r=await win(p);T(w+' 글자 칸: 그림 색 줄이 접힘 · 유',!r.pv&&r.n===0&&r.cl==='색'&&r.pt.length>0,r);
  await tap(p,'#pop .picrow [data-v="edu"]');await tap(p,'#pop [data-act="ft-save"]',600);
  await tap(p,'[data-act="fp-done"]',600);await tap(p,'[data-act="fe-save"]',800);let f=(await st(p)).family.find(x=>x.id==='f2');
  T(w+' 저장',JSON.stringify(f.ftypes[0])==='{"k":"on","name":"유치원","pic":"edu","pcol":9,"s":"09:00","e":"15:00","color":"#cfe9b0"}',f.ftypes[0]);
  T(w+' 다른 종류는 그대로',f.ftypes.length===4&&f.ftypes.slice(1).map(t=>t.pic||'').join()===',,vac'&&f.ftypes.slice(1).every(t=>t.pcol===undefined),f.ftypes);
  await go(p,'fam-mancal',{id:'f2'});await W(p,700);T(w+' 유찬 달력에 고른 그림 · 이름 그림',[await cell(p,'2026-10-14'),await cell(p,'2026-10-15')].join()==='educ9,vac',[await cell(p,'2026-10-14'),await cell(p,'2026-10-15')]);
  if(SHOT)await p.screenshot({path:`${SHOT}/fc_${w}.png`});
  if(w===390){const d=JSON.parse(await p.evaluate(async()=>{let o='';window.AndroidBridge.setWidgetData=x=>{o=x;};window.__wx.pushWidgetNow();await new Promise(r=>setTimeout(r,900));return o;})),m=d.people.find(x=>x.n==='유찬'),i=d.days.findIndex(x=>x.k==='2026-10-14'),pc=n=>m.pm[m.s[i+n]];
    T('위젯: 고른 그림 · 글자가 같은 휴무와 방학도 따로',pc(0)==='educ9'&&pc(1)==='vac'&&pc(3)==='off'&&m.s[i+1]!==m.s[i+3]&&m.s[i+1].replace(/\u200b/g,'')==='휴',[pc(0),pc(1),pc(3)]);}
  T(w+' 오류 없음',!p.errs.length,p.errs);await p.close();}),
(async()=>{const p=await boot(b,base(false),{w:390,wait:700});await edit(p);await open(p,'t1');let r=await win(p);T('글자 모드: 그림 줄 없음 · 글자 미리보기',r.h===0&&!r.pv&&r.pt==='수영'&&r.sp==='0'&&r.cl==='색',r);
  if(SHOT)await p.screenshot({path:SHOT+'/ft_txt.png'});
  await tap(p,'#pop [data-act="type-sp"][data-v="1"]');r=await win(p);T('그림으로: 줄이 펼쳐짐 · 맞는 그림 없으면 색 줄 없음',r.h>100&&!r.pv&&r.n===0,r);
  T('저장 전에는 달력 설정 그대로',(await st(p)).shiftPic===false);
  await p.fill('#ftName','학교');await W(p,450);r=await win(p);T('이름을 치면 그림이 바로 · 쓰던 칸 그대로',r.pv==='school'&&r.n===14&&await p.evaluate(()=>document.activeElement.id==='ftName'),r);
  await p.fill('#ftName','태권도');await W(p,450);r=await win(p);T('맞는 그림이 없으면 글자 (태)',!r.pv&&r.pt==='태'&&await p.evaluate(()=>document.querySelector('#pop .picrow [data-v="-"] b').textContent)==='태',r);
  await p.fill('#ftAb','권');await W(p,200);r=await win(p);T('달력 표시를 치면 미리보기도',r.pt==='권',r);
  await tap(p,'#pop .picrow [data-v="help"]');await tap(p,'#pop [data-act="ft-save"]',700);const s=await st(p);T('저장하면 달력 전체가 그림',s.shiftPic===true);
  T('근무 종류 창은 그대로 따로',await (async()=>{await go(p,'type-edit-page',{s:'주'});await W(p,500);return p.evaluate(()=>document.querySelector('#tdPrev .bpi').getAttribute('src')==='shift/day.png'&&!!document.querySelector('#sheet .pcrow'));})());
  T('오류 없음(글자)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{const s=base(true),f=s.family.find(x=>x.id==='f2');f.ftypes[0].pic='../x';f.ftypes[0].pcol=99;f.ftypes[1].pic='-';f.ftypes[1].pcol=3;f.eras=[{from:'2026-12-01',ftypes:[{k:'on',name:'학교',s:'09:00',e:'13:00',color:'#a3d4b5',pic:'edu',pcol:2},{k:'off',name:'쉬는 날',rest:true,pic:'zz'}],days:[1,2,3,4,5],vac:[]}];
  const p=await boot(b,s,{w:390,wait:700});await go(p,'fam-mancal',{id:'f2'});await W(p,700);T('이상한 값은 버림 · 글자로 고정한 것은 글자',[await cell(p,'2026-10-14'),await cell(p,'2026-10-16')].join()==='school,글자',[await cell(p,'2026-10-14'),await cell(p,'2026-10-16')]);
  await p.evaluate(()=>window.__wx.save&&window.__wx.save());const e=(await st(p)).family.find(x=>x.id==='f2');T('새 일정 구간의 그림도 남음',e.eras[0].ftypes[0].pic==='edu'&&e.eras[0].ftypes[0].pcol===2,e.eras[0].ftypes);
  T('오류 없음(이상한 값)',!p.errs.length,p.errs);await p.close();})(),
(async()=>{const p=await boot(b,base(false),{w:360,wait:700});const at=(d,h,m,s=0)=>+new Date(2026,9,d,h,m,s),L=[];
  const add=(a,late,sn,how,x)=>L.push({at:a,on:late===null?0:a+late*1000,sn,how,...x});
  add(at(6,5,30),0,0,'ring');add(at(7,5,30),0,0,'go');add(at(8,5,30),1,0,'note');add(at(9,5,30),null,0,'none');add(at(10,5,30),null,0,'boot');
  add(at(11,5,30),1,0,'snooze');add(at(11,5,35,1),0,1,'auto');add(at(11,5,40,5),0,2,'off');add(at(12,5,30),245,0,'off');add(at(12,17,30),3700,0,'miss');add(at(13,5,30),1,0,'off',{mute:1});add(at(13,17,30),null,0,'skip');
  const see=async l=>{await p.evaluate(l=>{window.AndroidBridge.alarmLog=()=>l;},l);await go(p,'notif-perm');await W(p,450);return p.evaluate(()=>[[...document.querySelectorAll('.algr')].map(x=>x.innerText.replace(/\n+/g,'|')),document.documentElement.scrollWidth<=innerWidth,[...document.querySelectorAll('#page .pg-cap')].some(x=>x.textContent==='지난 알람')]);};
  let r=await see(JSON.stringify(L));
  const want=['10/13 (화) 오후 5:30|5분 전에 끔','10/13 (화) 오전 5:30|끔|소리 안 남','10/12 (월) 오후 5:30|끝까지 안 끔|1시간 1분 늦음','10/12 (월) 오전 5:30|끔|4분 늦음','10/11 (일) 오전 5:30|2번 미룸 · 끔|제때','10/10 (토) 오전 5:30|안 울림 · 폰 꺼짐','10/9 (금) 오전 5:30|안 울림','10/8 (목) 오전 5:30|알림으로만 울림','10/7 (수) 오전 5:30|못 울림','10/6 (화) 오전 5:30|울리다 끊김'];
  T('지난 알람 줄',JSON.stringify(r[0])===JSON.stringify(want),r[0]);T('옆으로 안 넘침',r[1]&&r[2]);if(SHOT)await p.screenshot({path:SHOT+'/al_360.png',fullPage:true});
  let m='';await p.evaluate(()=>{window.__ml='';window.AndroidBridge.sendMail=(a,b,c)=>{window.__ml=c;};});await go(p,'more-mail');await W(p,200);m=await p.evaluate(()=>window.__ml);
  T('문의 메일에 알람 기록 (시각만)',/지난 알람:\n10\/13 \(화\) 오후 5:30 5분 전에 끔/.test(m)&&/2번 미룸 · 끔/.test(m)&&!/출근/.test(m),m);
  for(const x of ['[]','깨짐','null','{"a":1}','[1,null,{"at":"x"}]',''])r=await see(x),T('빈 · 깨진 기록이면 목록 없음 '+x,r[0].length===0&&!r[2],r);
  T('오류 없음(알람)',!p.errs.length,p.errs);await p.close();})()
]);console.log(`s131: ${ok} 통과 ${bad} 실패`);await b.close();process.exit(bad?1:0);})();
