// v0.241: 가족 달력(남편/아내 달력)에 기간 띠 · 거기서 ⊕ 자세히로 기간 띠 가족 메모 만들기(띠 색 포함) · 가족 메모 날짜 옮기기는 1건 (다 썼으면 막힘)
const {chromium,boot,mkT,base}=require('./lib.js');
const sch={v:1,patternName:'x',pattern:['주','주','휴','휴'],anchor:'2026-10-02',types:[{k:'주',name:'주간',color:'v:day',rest:false},{k:'휴',name:'휴무',color:'',rest:true}],overrides:{},holRest:false};
const members=[{uid:'dad',role:'host',name:'아빠',mode:'own'},{uid:'mom',role:'guest',name:'엄마',mode:'own'}];
const st=(x={})=>({...base,link:{hid:'dad',role:'host',name:'아빠',perm:'write',mode:'own',uid:'dad',hash:'',stkAsked:1},requests:[],
  memos:{'2026-10-14':[{id:'a1',text:'대수리',shared:true,by:'host',t:1,till:'2026-10-21'}]},
  fam2:{members,scheds:{mom:sch},memos:{mom_x:{by:'mom',byName:'엄마',date:'2026-10-19',text:'친정',till:'2026-10-23',to:['dad','mom'],t:1}},reqIn:{},reqOut:{},me:{sent:0,bonus:0},seenMemo:['mom_x'],init:true},...x});
const openVc=async p=>{await p.waitForTimeout(1200);await p.evaluate(()=>{__wx.closePop&&__wx.closePop();document.querySelector('#nav [data-tab="fam"]').click();});await p.waitForTimeout(600);
  await p.evaluate(()=>document.querySelector('[data-act="fam-viewcal"][data-u="mom"]').click());await p.waitForTimeout(700);};
(async()=>{const T=mkT();const b=await chromium.launch();
  {const p=await boot(b,st(),{w:390});await openVc(p);
   const r=await p.evaluate(()=>['14','19','20'].map(d=>{const c=document.querySelector('#page .cell[data-k="2026-10-'+d+'"]');return [...c.querySelectorAll('.pill-wrap>.pvl:not(.pve)')].map(e=>e.className.replace('pl ','')+'|'+e.textContent.trim());}));
   T('가족 달력: 내 가족 메모 띠 · 받은 가족 메모 띠 · 겹치면 두 줄',/♥ 대수리/.test(r[0][0])&&r[1].length===2&&/♥ 친정/.test(r[1][1])&&r[2].length===2,JSON.stringify(r));
   await p.evaluate(()=>document.querySelector('#page .cell[data-k="2026-10-25"]').click());await p.waitForTimeout(800);
   await p.fill('#vcmemo','친정 가기');await p.click('#sheet [data-act="vc-memo-more"]');await p.waitForTimeout(700);
   const a=await p.evaluate(()=>({txt:(document.querySelector('#mdText')||{}).value,seg:!!document.querySelector('#page .mdshare')}));
   T('⊕ 자세히: 쓰던 글 그대로 · 가족 메모로 고정(나만/가족 줄 없음)',a.txt==='친정 가기'&&!a.seg,JSON.stringify(a));
   await p.click('#page [data-act="md-settill"].xbtn');await p.waitForTimeout(500);
   T('기간 띠를 켜면 띠 색 줄 (8색)',await p.evaluate(()=>document.querySelectorAll('#page .mdcol [data-act="md-pc"]').length)===8);
   await p.click('#page .mdcol [data-act="md-pc"][data-v="#d9ecff"]');await p.waitForTimeout(300);
   await p.click('#page [data-act="md-save"]');await p.waitForTimeout(700);
   const ok=await p.$('#pop [data-act="cfm-ok"]');if(ok){await ok.click();await p.waitForTimeout(900);}
   const af=await p.evaluate(()=>({vc:/엄마 달력/.test(document.querySelector('#page').innerText),sheet:(document.querySelector('#sheet').dataset.rk||''),m:(__wx.S.memos['2026-10-25']||[])[0]}));
   T('저장: 가족 메모 · 기간 · 띠 색 · 그 달력 날짜 창으로 돌아옴',af.vc&&/vcday\|2026-10-25/.test(af.sheet)&&af.m&&af.m.shared&&af.m.till==='2026-10-27'&&af.m.pc==='#d9ecff',JSON.stringify(af));
   T('오류 없음',p.errs.length===0,p.errs.join('|'));await p.close();}
  // 날짜 옮기기 = 1건: 다 썼으면 막힘 · 나만 메모는 그대로 옮겨짐
  {const p=await boot(b,st({memos:{'2026-10-14':[{id:'a1',text:'가족 것',shared:true,by:'host',t:1},{id:'a2',text:'나만 것',shared:false,by:'host',t:2}]},fam2:{members,scheds:{mom:sch},memos:{},reqIn:{},reqOut:{},me:{sent:10,bonus:0},seenMemo:[],init:true}}),{w:390});await p.waitForTimeout(1200);
   const move=async mid=>{await p.evaluate(()=>{__wx.closePop&&__wx.closePop();__wx.openDay('2026-10-14');});await p.waitForTimeout(500);
     await p.evaluate(mid=>{const b=document.createElement('button');b.dataset.act='mm-movepick';b.dataset.mid=mid;document.querySelector('#sheet').appendChild(b);b.click();b.remove();},mid);await p.waitForTimeout(400);
     await p.click('#pop [data-act="tpk-d"][data-v="2026-10-16"]');await p.waitForTimeout(500);const ok=await p.$('#pop [data-act="tpk-ok"]');if(ok){await ok.click();await p.waitForTimeout(500);}};
   await move('a1');
   const r1=await p.evaluate(()=>({k14:(__wx.S.memos['2026-10-14']||[]).map(m=>m.id).join(','),pop:/무료 메시지를 다 썼어요/.test(document.querySelector('#sheet').innerText||'')}));
   T('가족 메모: 무료 횟수를 다 썼으면 날짜 옮기기 막힘 (다 썼어요 창)',r1.k14.includes('a1')&&r1.pop,JSON.stringify(r1));
   await move('a2');
   const r2=await p.evaluate(()=>({k14:(__wx.S.memos['2026-10-14']||[]).map(m=>m.id).join(','),k16:(__wx.S.memos['2026-10-16']||[]).map(m=>m.id).join(',')}));
   T('나만 메모는 그대로 옮겨짐',r2.k16==='a2'&&!r2.k14.includes('a2'),JSON.stringify(r2));
   T('오류 없음 (옮기기)',p.errs.length===0,p.errs.join('|'));await p.close();}
  // v0.242 가족만 보기(와이프 폰 · 달력 탭 = 남편 달력): ⊕ 자세히 → 저장해도 빈 "가족 달력" 페이지가 안 열리고 날짜 창으로
  {const mem=[{uid:'dad',role:'host',name:'남편',mode:'own'},{uid:'mom',role:'guest',name:'아내',mode:'view'}];
   const p=await boot(b,{...base,link:{hid:'dad',role:'guest',name:'아내',perm:'write',mode:'view',uid:'mom',hash:'',stkAsked:1},requests:[],fam2:{members:mem,scheds:{dad:sch},memos:{},reqIn:{},reqOut:{},me:{sent:0,bonus:0},seenMemo:[],init:true}},{w:390});
   await p.waitForTimeout(1500);await p.evaluate(()=>{__wx.closePop&&__wx.closePop();const c=[...document.querySelectorAll('.cell[data-k="2026-10-25"]')].find(x=>{const l=x.getBoundingClientRect().left;return l>=0&&l<innerWidth});c.click();});await p.waitForTimeout(900);
   await p.fill('#vcmemo','친정');await p.click('#sheet [data-act="vc-memo-more"]');await p.waitForTimeout(150);
   T('⊕ 누를 때 날짜 창은 닫지 않고 그 위에 메모 자세히 (하얗게 비는 틈 없음)',await p.evaluate(()=>document.querySelector('#sheet').classList.contains('open')&&document.querySelector('#page').classList.contains('open')));
   await p.waitForTimeout(500);await p.click('#page [data-act="md-save"]');await p.waitForTimeout(600);const ok=await p.$('#pop [data-act="cfm-ok"]');if(ok)await ok.click();await p.waitForTimeout(700);
   const r=await p.evaluate(()=>({page:document.querySelector('#page').classList.contains('open'),rk:document.querySelector('#sheet').dataset.rk}));
   T('저장 뒤: 빈 페이지 없이 남편 달력 날짜 창',!r.page&&r.rk==='vcday|2026-10-25',JSON.stringify(r));
   T('오류 없음 (가족만 보기)',p.errs.length===0,p.errs.join('|'));await p.close();}
  await b.close();T.sum();
})();
