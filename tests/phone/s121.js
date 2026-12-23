// v0.250 작은 위젯 자료(근무 시간 · 이름 · 메모 6줄) · 근무 글자 한 글자/두 글자 · 옛 저장 데이터
const {chromium,boot,mkT,base}=require('./lib.js');
(async()=>{
  const T=mkT();const b=await chromium.launch();
  const K='2026-10-13',t=+new Date('2026-10-11T10:00:00');
  const memos={[K]:Array.from({length:8},(_,i)=>({id:'m'+i,text:'메모 '+(i+1),shared:i<1,by:'host',t}))};
  const fam=[{id:'f1',name:'조카',kind:'student',types:[{k:'w',name:'학교',ab:'학교',color:'#a3d4b5',s:'08:30',e:'15:00'},{k:'r',name:'쉬는 날',rest:true}],workDays:[1,2,3,4,5]}];
  const cap=()=>{window.__wg=[];window.AndroidBridge.setWidgetData=j=>window.__wg.push(JSON.parse(j));};
  const get=async p=>{await p.evaluate(cap);await p.evaluate(()=>__wx.pushWidgetNow());await p.waitForTimeout(1100);return p.evaluate(()=>window.__wg[window.__wg.length-1]);};
  {
    const p=await boot(b,{...base,memos,family:fam,shiftTimes:{'주':{start:'07:00',end:'19:00'}}},{touch:true});
    const w=await get(p);
    const ju=w.days.find(d=>d.t==='주'),ya=w.days.find(d=>d.t==='야'),hu=w.days.find(d=>d.t==='휴');
    T('시간을 정한 근무: tm = 시작 · 끝',ju&&JSON.stringify(ju.tm)==='["07:00","19:00"]',JSON.stringify(ju&&ju.tm));
    T('다른 근무는 기본 시간이 채워짐(v0.234) · 쉬는 날은 tm 없음',ya&&JSON.stringify(ya.tm)==='["19:00","07:00"]'&&hu&&hu.tm===undefined,JSON.stringify([ya&&ya.tm,hu&&hu.tm]));
    const d=w.days.find(x=>x.k===K);
    T('가까운 날은 메모 6줄까지 (7일 위젯을 키우면 다 보이게)',d.ms.length===6&&d.nf===1,JSON.stringify(d.ms));
    const pp=(w.people||[])[0];
    T('가족: 근무 이름 전체(tn)가 실림',pp&&pp.tn&&Object.keys(pp.t).every(k=>pp.tn[k]),JSON.stringify(pp&&pp.tn));
    T('기본은 한 글자 (tx 없음)',w.tx===undefined);
    await p.click('#nav [data-tab="set"]');await p.waitForTimeout(300);
    await p.evaluate(()=>document.querySelector('[data-act="more-widget"]').click());await p.waitForTimeout(400);
    T('설정에 "근무 글자" 두 칸 · 한 글자가 켜짐',await p.evaluate(()=>{const q=[...document.querySelectorAll('[data-act="wg-txt"]')];return q.length===2&&q[0].classList.contains('on')&&!q[1].classList.contains('on');}));
    await p.evaluate(()=>document.querySelector('[data-act="wg-txt"][data-v="2"]').click());await p.waitForTimeout(300);
    T('두 글자를 고르면 그 칸이 켜짐',await p.evaluate(()=>document.querySelector('[data-act="wg-txt"][data-v="2"]').classList.contains('on')));
    T('위젯 자료에 tx 2',(await get(p)).tx===2);
    await p.evaluate(()=>window.__wgStyle(JSON.stringify({theme:'light',alpha:100,bg:'',look:'fill',tx:1})));await p.waitForTimeout(300);
    T('배경화면에서 보기 화면에서 한 글자로 저장하면 돌아옴',(await get(p)).tx===undefined);
    await p.close();
  }
  {   // 저장했다가 다시 켜도 두 글자 · 이상한 값은 한 글자
    for(const [v,ex] of [[2,2],['x',undefined],[undefined,undefined]]){
      const p=await boot(b,{...base,widget:{theme:'dark',alpha:80,look:'circle',...(v===undefined?{}:{txt:v})}},{touch:true});
      const w=await get(p);T(`저장된 글자 수 ${v} → ${ex||'한 글자'} · 다른 위젯 설정은 그대로`,w.tx===ex&&w.theme==='dark'&&w.look==='circle'&&w.alpha===80,JSON.stringify([w.tx,w.theme,w.look,w.alpha]));await p.close();}
  }
  T.sum();await b.close();
})().catch(e=>{console.log('✗ FAIL',e);process.exit(1);});
