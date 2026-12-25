/* ================= 처음 시작 설정 ================= */
const OB_PRESETS=[
  {id:'4-2',name:'4조 2교대',sub:'주주휴휴야야휴휴 · 8일 반복',pat:['주','주','휴','휴','야','야','휴','휴'],off:[6,4,0,2]},
  {id:'3-2',name:'3조 2교대',sub:'주주주야야야휴휴휴 · 9일 반복',pat:['주','주','주','야','야','야','휴','휴','휴'],off:[6,3,0]},
  {id:'2',name:'2교대 (주야 맞교대)',sub:'주야휴 · 3일 반복',pat:['주','야','휴'],off:[2,1,0]},
  {id:'4-3',name:'4조 3교대',sub:'주주오오야야휴휴 · 8일 반복',pat:['주','주','오','오','야','야','휴','휴'],off:[6,4,0,2],tm:{주:['07:00','15:00'],오:['15:00','23:00'],야:['23:00','07:00']},add:{k:'오',name:'오후',color:'#f1dc8f',rest:false}},
  {id:'week',name:'상주 (월~금 근무)',sub:'토·일 · 공휴일 쉬어요',pat:['상','상','상','상','상','휴','휴'],off:[0],hol:true,add:{k:'상',name:'상주',color:'#b9dcb0',rest:false,pic:'day'}}
];
let ob=null;
/* entry: 'first' 처음 설치 · 'join' 초대 코드로 참여한 뒤 · 'later' 설정 / 달력 위 안내에서 다시
 * way: 'preset' 있는 순서 고르기 · 'custom' 직접 만들게요 · 'irregular' 불규칙해요
 * step: start · way(근무 고르기) · len · names · fill · pos(오늘 근무 + 한 달 달력) · alarm(시간 + 출근 알람) · done   (v0.245 5단계 → 3단계) */
function startOnboarding(opt){
  const entry=(opt&&opt.entry)||'first';
  ob={entry,step:entry==='first'?'start':'way',hist:[],way:'preset',preset:'',pos:0,al:{},tm:{},len:8,wk:['주','야'],rk:'휴',cpat:null,brush:'주',lastStep:'',pic0:!!S.shiftPic};
  $('#onboard').classList.add('open');renderOb();
}
function obGo(step){ob.hist.push(ob.step);ob.step=step;renderOb(1);}
function obBack(){
  if(ob.hist.length){ob.step=ob.hist.pop();renderOb(-1);return;}
  if(ob.entry==='later')obCancel();
}
function obCancel(){if(ob)S.shiftPic=ob.pic0;$('#onboard').classList.remove('open');$('#onboard').innerHTML='';ob=null;}
const OB_STEP={way:1,len:1,names:1,fill:1,pos:2,alarm:3};
const OB_GAP={주:70,야:150,오:90,상:90};   // 출근 몇 분 전에 알람 (처음 값)
// 직접 만들기: 고른 글자 → 근무타입 (이미 있는 글자는 그대로, 없으면 새로 만듦)
function obCTypes(){
  const used=S.types.slice();
  const mk=(k,rest)=>{const f=S.types.find(t=>t.k===k);if(f)return f;const t={k,name:k===NONE_K?'없음':k,color:rest?'':nextPastel(used),rest};used.push(t);return t;};   // 새 근무 종류는 파스텔 순서대로 (이미 쓰는 색은 건너뜀)
  return [...ob.wk.map(k=>mk(k,false)),mk(ob.rk,true)];
}
const obIsWork=k=>{if(ob.way==='custom'){const t=obCTypes().find(x=>x.k===k);return !!t&&!t.rest;}const p=obPreset();return p.add&&p.add.k===k?!p.add.rest:!isRest(k);};
// 근무마다 출근 알람 한 줄: 출근 시간 - 간격. 이미 있는 알람은 그걸 보여 주고 고침 · 직접 고친 시각은 출근 시간을 바꿔도 그대로
const obM=v=>((v%1440)+1440)%1440;
function obAlarms(){
  return obTmKeys().map(k=>{
    const st=tm2m(obTmOf(k)[0]);let a=ob.al[k];
    if(!a){
      const ex=S.alarms.find(x=>x.shift===k&&!x.once&&!x.wxOnly);
      a=ob.al[k]=ex?{id:ex.id,on:!!ex.on,gap:obM(st-tm2m(ex.time)),t0:ex.time,st0:st}:{on:ob.entry!=='later'||!S.myset,gap:OB_GAP[k]||60};
    }
    return [k,a,a.fix||m2tm(obM(st-a.gap)),st];
  });
}
function obTeams(){return ob.way==='custom'?1:(obPreset().off||[6,4,0,2]).length;}
function obPreset(){return OB_PRESETS.find(p=>p.id===ob.preset)||OB_PRESETS[0];}
// 근무 시간: 고친 값 → 전에 정해 둔 값 → 고른 순서의 보통 시간 → 이름으로 대략
const obTmKeys=()=>[...new Set(obPattern())].filter(obIsWork);
const obTmOf=k=>(ob.tm&&ob.tm[k])||(()=>{if(timesCustom(k)){const t=timesOf(k);return [t.start,t.end];}const pt=ob.way==='custom'?null:(obPreset().tm||{})[k];if(pt)return pt;const d=defaultTimes(k);return typeOf(k).k===k&&!typeOf(k).noGuess?[d.start,d.end]:wxDefTimes(shiftNameOf(k)+k);})();
function obPattern(){if(ob.way==='custom')return ob.cpat||[];const p=obPreset();return p.pat||['주','주','휴','휴','야','야','휴','휴'];}
// "첫날 · 둘째날 · 주간 뒤 · 주간 뒤 둘째"
function obPosLabels(pat){
  const nth=n=>['첫날','둘째날','셋째날','넷째날','다섯째날','여섯째날'][n-1]||n+'일째';
  return pat.map((k,i)=>{
    let a=i;while(a>0&&pat[a-1]===k)a--;let b=i;while(b<pat.length-1&&pat[b+1]===k)b++;
    const n=i-a+1,len=b-a+1;
    if(obIsWork(k))return len>1?nth(n):shiftNameOf(k);
    const pv=a>0?pat[a-1]:pat[pat.length-1];
    return obIsWork(pv)?`${shiftNameOf(pv)} 뒤${n>1?' '+nth(n).replace('날',''):''}`:len>1?nth(n):shiftNameOf(k);
  });
}
function shiftNameOf(k){
  if(ob.way==='custom'){const t=obCTypes().find(x=>x.k===k);return t?t.name:k;}
  const p=obPreset();if(p.add&&p.add.k===k)return p.add.name;return shiftLabel(k);
}
function obBadge(k){
  if(k===NONE_K)return noneBadge('sm');
  if(ob.way==='custom'){const t=obCTypes().find(x=>x.k===k);if(t)return schBadge({types:[t]},k);}
  return obPBadge(obPreset(),k);
}
const obAddT=p=>{const e=S.types.find(t=>t.k===p.add.k)||p.add;return e.pic||!p.add.pic?e:Object.assign({},e,{pic:p.add.pic});};   // 상주는 이름으로 짝지을 그림이 없어 주간 그림
// 고르기 전에도 그 순서에만 있는 근무(오후 · 상주)를 제 색으로
function obPBadge(p,k){if(p.add&&p.add.k===k){const t=obAddT(p),pc=picOf(t);if(pc)return picBadge(pc,t);}if(p.add&&p.add.k===k&&!S.types.some(t=>t.k===k)){const c=tColors(p.add);return `<span class="badge c" style="--tb:${c.bg};--tf:${c.fg}">${esc(k)}</span>`;}return badge(k);}
function obAnchor(){return addK(fmt(new Date()),-ob.pos);}
function obShiftOn(d){if(ob.way!=='custom'&&obPreset().hol&&holName(fmt(d)))return '휴';const pat=obPattern(),n=pat.length;const i=((dayNum(d)-dayNum(parse(obAnchor())))%n+n)%n;return pat[i];}
function obCheckNames(){
  const ks=[...ob.wk,ob.rk].map(x=>(x||'').trim());
  if(ks.some(k=>!k))return '비어 있는 이름이 있어요';
  if(new Set(ks).size!==ks.length)return '같은 글자가 겹쳐요. 서로 다르게 써 주세요';
  for(const k of ob.wk){const ex=S.types.find(t=>t.k===k);if(ex&&ex.rest)return `'${k}'는 쉬는 날 글자예요. 다른 글자를 써 주세요`;}
  const ex=S.types.find(t=>t.k===ob.rk);if(ex&&!ex.rest)return `'${ob.rk}'는 근무 글자예요. 다른 글자를 써 주세요`;
  return '';
}
// 날 수 · 이름이 바뀌면 이미 채운 칸은 최대한 그대로 두고 나머지는 쉬는 날로
function obSyncPat(){
  const keys=new Set([...ob.wk,ob.rk]),old=Array.isArray(ob.cpat)?ob.cpat:[],out=[];
  for(let i=0;i<ob.len;i++){const k=old[i];out.push(k!==undefined&&keys.has(k)?k:ob.rk);}
  ob.cpat=out;if(!keys.has(ob.brush))ob.brush=ob.wk[0];
}
function obNext(){
  const s=ob.step;
  if(s==='len')obGo('names');
  else if(s==='names'){const e=obCheckNames();if(e){toast(e);return;}obSyncPat();obGo('fill');}
  else if(s==='fill'){if(!ob.cpat.some(k=>k!==ob.rk)){toast('근무하는 날이 하나는 있어야 해요');return;}ob.pos=0;obGo('pos');}
  else if(s==='pos')obGo('alarm');
}
function renderOb(dir){
  const s=ob.step,pi=OB_STEP[s]||0;
  const prog=pi?`<div class="ob-prog">${[1,2,3].map(i=>`<i class="${i<=pi?'on':''}"></i>`).join('')}</div>`:'';
  const back=s!=='start'&&s!=='done'&&(ob.hist.length||ob.entry==='later')?`<button class="ob-back" data-act="ob-back" aria-label="뒤로">${npi('chevron-left',26)}</button>`:'';
  const skip=`<button class="lk" data-act="ob-skip">${ob.entry==='later'?'닫기':'건너뛰기'}</button>`;
  let body='',foot='';
  if(s==='start'){
    body=`<div class="hero">${LOGO}<h1>언제쉬어</h1><p>교대근무 가족이 함께 보는 근무표</p></div>
      <div style="margin-top:50px">
      <button class="choice" data-act="ob-mine"><div class="ic" style="--ic:#3182f6">${npi('calendar',22)}</div><div><b>내 근무표 만들기</b></div></button>
      <button class="choice" data-act="ob-personal"><div class="ic" style="--ic:#f08a00">${npi('book-open',22)}</div><div><b>개인 캘린더로 쓸게요</b></div></button>
      <button class="choice" data-act="ob-invite"><div class="ic" style="--ic:#8b5cf6">${npi('heart',22)}</div><div><b>초대 코드가 있어요</b></div></button>
      <button class="choice" data-act="ob-restore"><div class="ic" style="--ic:#10b981">${npi('download',22)}</div><div><b>백업 불러오기</b></div></button></div>`;
  }else if(s==='way'){
    body=`<h2>내 근무를 골라 주세요</h2>
      <div style="margin-top:6px">
      ${OB_PRESETS.map(p=>`<button class="choice pre" data-act="ob-preset" data-v="${p.id}"><div class="tx"><b>${p.name}</b><div class="pat">${p.pat.map(k=>obPBadge(p,k)).join('')}</div></div></button>`).join('')}
      <button class="choice" data-act="ob-way" data-v="custom"><div class="ic" style="--ic:#f08a00">${npi('pencil',22)}</div><div><b>직접 만들게요</b></div></button>
      <button class="choice" data-act="ob-way" data-v="irregular"><div class="ic" style="--ic:#3182f6">${npi('calendar',22)}</div><div><b>불규칙해요</b></div></button></div>`;
    foot=skip;
  }else if(s==='len'){
    body=`<h2>며칠마다 같은 순서가<br>돌아오나요?</h2><div class="ob-sub">예) 주주휴휴야야휴휴 → 8일</div>
      <div class="lenbox"><button class="ib" data-act="ob-len" data-v="-1" ${ob.len<=2?'disabled':''}>−</button><div><b>${ob.len}</b>일</div><button class="ib" data-act="ob-len" data-v="1" ${ob.len>=PAT_MAX?'disabled':''}>＋</button></div>
      <div class="seg">${[3,4,6,7,8,9,12].map(n=>`<button class="${ob.len===n?'on':''}" data-act="ob-len" data-v="${n}" data-m="set">${n}일</button>`).join('')}</div>`;
    foot=`<button class="btn" data-act="ob-next">다음</button>${skip}`;
  }else if(s==='names'){
    const rows=ob.wk.map((k,i)=>`<div class="nrow"><span class="nl">근무${ob.wk.length>1?' '+(i+1):''}</span><input type="text" class="nin" data-obn="w${i}" maxlength="2" value="${esc(k)}" placeholder="주" autocomplete="off">${ob.wk.length>1?`<button class="ib" data-act="ob-wdel" data-i="${i}" aria-label="빼기">✕</button>`:'<span style="width:36px"></span>'}</div>`).join('');
    body=`<h2>근무 이름을<br>정해 주세요</h2><div class="ob-sub">예) 주·야·휴 / D·N·OFF / 낮·밤·쉼</div>
      <div class="nlist">${rows}${ob.wk.length<4?'<button class="btn ghost sm" data-act="ob-wadd" style="margin:2px 0 10px">＋ 근무 종류 더 넣기 (오후 등)</button>':''}
      <div class="nrow"><span class="nl">쉬는 날</span>${ob.rk===NONE_K?'<span class="nin" style="display:flex;align-items:center;color:var(--muted)">없음 (아무것도 안 보여요)</span>':`<input type="text" class="nin" data-obn="r" maxlength="2" value="${esc(ob.rk)}" placeholder="휴" autocomplete="off">`}<button class="btn ghost sm" data-act="ob-rnone" style="flex:none;margin-left:6px">${ob.rk===NONE_K?'글자 쓰기':'글자 없이'}</button></div></div>`;
    foot=`<button class="btn" data-act="ob-next">다음</button>${skip}`;
  }else if(s==='fill'){
    const ts=obCTypes();
    body=`<h2>하루씩<br>채워 볼게요</h2><div class="ob-sub">근무를 고르고 칸을 눌러 넣어요</div>
      <div class="tchips fillchips">${ts.map(t=>`<button class="tchip ${ob.brush===t.k?'on':''}" data-act="ob-brush" data-k="${esc(t.k)}">${obBadge(t.k)}<small>${t.rest?'쉬는 날':'근무'}</small></button>`).join('')}</div>
      <div class="pgrid fillgrid">${ob.cpat.map((k,i)=>`<button class="pc" data-act="ob-cell" data-i="${i}">${obBadge(k)}<small>${i+1}</small></button>`).join('')}</div>`;
    foot=`<button class="btn" data-act="ob-next">다음</button>${skip}`;
  }else if(s==='pos'){
    const pat=obPattern(),lb=obPosLabels(pat),wk5=ob.way!=='custom'&&ob.preset==='week';   // 상주는 요일로 정해져 있어 고를 게 없음
    const now=new Date(),y=now.getFullYear(),m=now.getMonth(),first=new Date(y,m,1),start=addDays(first,-first.getDay()),tk=fmt(now);
    let g=DOW.map((d,i)=>`<div class="dw" style="${i===0?'color:var(--sun)':i===6?'color:var(--sat)':''}">${d}</div>`).join('');
    const rows=Math.ceil((first.getDay()+new Date(y,m+1,0).getDate())/7);
    for(let i=0;i<rows*7;i++){const d=addDays(start,i),k=fmt(d);g+=`<div class="c ${d.getMonth()!==m?'out':''} ${k===tk?'today':''}"><span style="${(holName(k)||d.getDay()===0)?'color:var(--sun)':d.getDay()===6?'color:var(--sat)':''}">${d.getDate()}</span>${obBadge(obShiftOn(d))}</div>`;}
    body=`<h2>${wk5?'이렇게 맞나요?':'오늘은 어떤 근무예요?'}</h2>
      ${wk5?'':`<div class="pos">${pat.map((k,i)=>`<button class="${ob.pos===i?'on':''}" data-act="ob-pos" data-v="${i}">${obBadge(k)}<small>${lb[i]}</small></button>`).join('')}</div>`}
      <div class="mcal"><div class="hd np"><span>${y}년 ${m+1}월</span>${spSeg('ob-pic',S.shiftPic)}</div><div class="g">${g}</div></div>`;
    foot=`<button class="btn" data-act="ob-next">근무표랑 맞아요</button>`;
  }else if(s==='alarm'){
    const issues=nativeIssues(),al=obAlarms();
    body=`<h2>근무 시간을 맞춰 주세요</h2>
      ${al.map(([k,a,t],i)=>{const x=obTmOf(k);return `<div class="obcard"><div class="r">${obBadge(k)}<b>${esc(shiftNameOf(k))}</b><span class="ptm-t">${tpick('obTmS_'+i,x[0])}<em>~</em>${tpick('obTmE_'+i,x[1])}</span></div>
        <div class="r al">${npi('alarm-clock',22)}<b>출근 알람</b>${tpick('obT_'+i,t)}<label class="sw"><input type="checkbox" id="obOn_${i}" ${a.on?'checked':''}><i></i></label></div></div>`;}).join('')}
      ${hasBridge('status')?PERM_KEYS.filter(k=>issues.includes(k)).map(k=>`<div class="obperm"><i>!</i><span>${PERM_NAME[k]}</span><button data-act="nativefix" data-k="${k}">켜기</button></div>`).join('')+(isSamsung()&&issues.includes('batt')?`<div class="ob-sub" style="font-size:12px">${SAMSUNG_TIP}</div>`:''):''}`;
    foot=`<button class="btn" data-act="ob-finish" data-v="1">시작하기</button>`;
  }else{
    const t=new Date(),a=shiftOf(t),b=shiftOf(addDays(t,1));
    const msg=S.noPat?'달력에서 날짜를 눌러 근무를 넣어 보세요':`오늘은 <b style="color:var(--fg)">${esc(shiftLabel(a))}</b>, 내일은 <b style="color:${isRest(b)?'var(--rest)':'var(--fg)'}">${esc(shiftLabel(b))}</b>${iyeyo(shiftLabel(b))}`;
    body=`<div style="text-align:center;padding-top:40px"><div class="obok">${npi('check',34)}</div><h2 style="margin-top:10px">준비 끝!</h2>
      <div class="ob-sub">${msg}</div></div>
      <div style="margin-top:30px">
      ${S.noPat&&!S.personal?`<div class="choice obsp np"><span class="obsm">${['주','야','휴'].filter(k=>S.types.some(t=>t.k===k)).map(k=>badge(k,'sm')).join('')}</span>${spSeg('ob-pic',S.shiftPic)}</div>`:''}
      ${WX_URL&&!ad('wx')&&!S.noPat?'<button class="choice" data-act="ob-wx"><div class="ic" style="--ic:#0ea5e9">'+npi('cloud-sun',22)+'</div><div><b>출퇴근 날씨 받기</b></div></button>':''}
      ${S.link?'':`<button class="choice" data-act="ob-invite"><div class="ic" style="--ic:#8b5cf6">${npi('heart',22)}</div><div><b>가족 초대하기</b></div></button>`}
      ${hasBridge('driveBackup')?'<button class="choice" data-act="ob-drive"><div class="ic" style="--ic:#10b981">'+npi('cloud-up',22)+'</div><div><b>구글 드라이브 백업 켜기</b></div></button>':''}</div>`;
    foot=`<button class="btn" data-act="ob-done">달력 보러 가기</button>`;
  }
  const sc=document.querySelector('#onboard .ob-b'),keep=sc&&ob.lastStep===s?sc.scrollTop:0;
  const old=dir&&sc&&!RMq()?sc.cloneNode(true):null,ob0=$('#onboard'),r0=old?sc.getBoundingClientRect():null,st0=old?sc.scrollTop:0;
  ob0.innerHTML=`${prog}${back}<div class="ob-b">${body}</div>${foot?`<div class="ob-f">${foot}</div>`:''}`;
  ob.lastStep=s;
  if(old)try{   // 단계 넘김: 새 화면은 옆에서, 지금 화면은 조금 밀리며
    const nb=ob0.querySelector('.ob-b'),E={duration:350,easing:'cubic-bezier(.32,.72,0,1)'};
    old.style.cssText=`position:absolute;left:0;right:0;top:${r0.top}px;height:${r0.height}px;pointer-events:none;z-index:${dir>0?0:2};background:var(--bg)`;
    old.removeAttribute('id');old.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
    ob0.appendChild(old);old.scrollTop=st0;nb.style.position='relative';nb.style.zIndex=1;nb.style.background='var(--bg)';
    nb.animate([{transform:`translateX(${dir>0?100:-30}%)`},{transform:'none'}],E);
    old.animate([{transform:'none'},{transform:`translateX(${dir>0?-30:100}%)`}],E).onfinish=()=>old.remove();
    setTimeout(()=>old.remove(),420);
  }catch(e){}
  if(keep){const n=document.querySelector('#onboard .ob-b');if(n)n.scrollTop=keep;}
}
// v0.256 근무 표시를 처음 설정에서 바로 보고 고름 (오늘 근무 단계의 달력 위 · 불규칙이면 준비 끝 화면)
function obPic(on){if(!ob||!!S.shiftPic===on)return;S.shiftPic=on;if(ob.step==='done'){save();ob.pic0=on;}renderOb();
  if(!RMq())document.querySelectorAll('#onboard .mcal .badge,#onboard .pos .badge,#onboard .obsm .badge').forEach(e=>e.animate([{scale:.55,opacity:0},{scale:1.12,opacity:1,offset:.6},{scale:1}],{duration:320,easing:'ease-out'}));}
function obApply(){
  // 다시 할 때: 지금까지의 근무는 어제까지 그대로 · 새 순서는 오늘부터 (날짜마다 바꾼 근무도 그대로)
  const today=fmt(new Date()),keepOld=ob.entry==='later'&&S.myset&&!S.noPat&&Array.isArray(S.pattern)&&S.pattern.length>1,old=keepOld?{until:today,pattern:S.pattern.slice(),anchor:S.anchor}:null;
  if(keepOld)ancBackup();
  if(ob.way==='custom'){
    const ts=obCTypes(),keep=new Set(ts.map(t=>t.k));
    ts.forEach(t=>{if(!S.types.some(x=>x.k===t.k))S.types.push(Object.assign({},t));});
    if(ob.entry!=='later')S.types=S.types.filter(t=>BUILTIN.includes(t.k)||keep.has(t.k));   // 처음 만드는 사람은 안 쓰는 기본 근무타입(상주 · 교육)을 정리
    S.pattern=ob.cpat.slice();S.teamOffsets=[0];S.myTeam=0;S.holRest=false;S.patternName='내 근무';
  }else{
    const p=obPreset();
    if(p.add&&!S.types.some(t=>t.k===p.add.k))S.types.push(Object.assign({},p.add));
    if(p.add&&p.add.pic){const t=S.types.find(x=>x.k===p.add.k);if(t&&!t.pic)t.pic=p.add.pic;}
    S.pattern=obPattern().slice();
    const nt=(p.off||[6,4,0,2]).length;
    S.myTeam=ob.entry==='later'&&S.teamOffsets.length===nt?S.myTeam:Math.min(2,nt-1);   // 내 조는 동료 근무를 켤 때 고름
    S.teamOffsets=(p.off||[6,4,0,2]).slice();
    S.holRest=!!p.hol;
    S.patternName=p.name.replace(/\s/g,'').replace(/\(.*\)/,'');
  }
  {let tks=[];try{tks=obTmKeys();}catch(e){}const all={};tks.forEach(k=>{try{all[k]=obTmOf(k);}catch(e){}});Object.assign(all,ob.tm||{});Object.entries(all).forEach(([k,v])=>{if(!Array.isArray(v)||!okTime(v[0])||!okTime(v[1]))return;S.shiftTimes=S.shiftTimes||{};S.shiftTimes[k]=Object.assign({},S.shiftTimes[k],{start:v[0],end:v[1]});});}   // 처음 설치에서 보인 근무 시간: 안 고친 것(기본값)도 그대로 저장 (v0.234 화면에 보인 시간 = 진짜 시간)
  S.anchor=obAnchor();
  if(old&&(old.anchor!==S.anchor||old.pattern.join('|')!==S.pattern.join('|')))S.patOld=(S.patOld||[]).filter(o=>o.until<today).concat([old]).slice(-20);
  else if(!old)S.patOld=[];
  if(ob.entry!=='later')S.overrides={};
  S.noPat=false;S.myset=true;S.personal=false;S.pers=[];
}
function obFinish(withAlarm){
  obApply();
  if(withAlarm){
    obAlarms().forEach(([k,a,t,st])=>{
      const ex=a.id&&S.alarms.find(x=>x.id===a.id);
      if(ex){ex.on=a.on;if(ex.time!==t)ex.time=t;return;}   // 이미 있던 알람은 고치기만 (같은 알람이 또 생기지 않게)
      if(a.on)S.alarms.push(Object.assign(newAlarm(),{isNew:undefined,time:t,shift:k,offset:tm2m(t)>st&&st<360?-1:0}));   // 자정 무렵 출근이면 알람은 전날 밤
    });
    S.alarms.forEach(a=>delete a.isNew);
  }
  S.onboarded=true;save();ob.pic0=!!S.shiftPic;
  ob.step='done';renderOb();
}
// 불규칙: 순서 없이 달력에서 날짜마다 직접 넣음 (달력은 비어 있음)
function obIrregular(){
  if(ob.entry==='later'&&S.myset&&!S.noPat&&!confirm('지금 근무 패턴이 사라지고 빈 달력이 돼요.\n(날짜마다 고쳐 둔 근무는 그대로예요)\n불규칙으로 바꿀까요?'))return;
  S.noPat=true;S.myset=true;S.onboarded=true;S.patternName='불규칙 근무';S.holRest=false;
  if(ob.entry!=='later')S.overrides={};
  save();ob.pic0=!!S.shiftPic;ob.step='done';renderOb();
}
// 건너뛰기: 내 근무표는 아직 없음 (빈 달력 · 가족에게 올리지 않음) → 달력 위 "내 근무표 만들기"로 나중에
function obSkip(){
  if(ob.entry==='later'){obCancel();return;}
  S.noPat=true;S.myset=false;S.onboarded=true;S.patternName='';S.holRest=false;S.overrides={};
  save();obClose();
}
function obClose(){
  $('#onboard').classList.remove('open');$('#onboard').innerHTML='';
  ob=null;
  tab='cal';const n=new Date();setCur(n.getFullYear(),n.getMonth());render();
  S.seenVer=appVersion()||S.seenVer;save();   // 새로 시작한 사람에게는 "새로 생겼어요"를 안 보여요
  setTimeout(addonNotice,700);
}
const LOGO=`<svg class="logo-ic" viewBox="0 0 108 108"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#252A66"/><stop offset="1" stop-color="#3B3F9E"/></linearGradient></defs><rect width="108" height="108" rx="24" fill="url(#lg)"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"><path d="M38,28h32a13,13 0,0 1,13 13v30a13,13 0,0 1,-13 13h-32a13,13 0,0 1,-13 -13v-30a13,13 0,0 1,13 -13z"/><path d="M25,46h58"/></g><path fill="#fff" d="M40.5,22h0a2.5,2.5 0,0 1,2.5 2.5v8a2.5,2.5 0,0 1,-5 0v-8a2.5,2.5 0,0 1,2.5 -2.5zM67.5,22h0a2.5,2.5 0,0 1,2.5 2.5v8a2.5,2.5 0,0 1,-5 0v-8a2.5,2.5 0,0 1,2.5 -2.5z"/><path fill="#fff" d="M49.26,51.02A15,15 0,1 0 63.82,71.82A12.75,12.75 0,0 1 49.26,51.02z"/><path fill="#FFD36B" d="M70,52.5L71.65,56.35L75.5,58L71.65,59.65L70,63.5L68.35,59.65L64.5,58L68.35,56.35z"/></svg>`;

/* ================= 공휴일 받아오기 ================= */
function refreshHolidays(force){
  if(!force&&Date.now()-(REMOTE_HOL.fetchedAt||0)<6*3600e3)return;
  if(typeof fetch!=='function')return;
  fetch(HOL_URL,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{
    if(!j||!j.years||typeof j.years!=='object')return;
    const before={},firstFetch=!REMOTE_HOL.fetchedAt;
    const today=fmt(new Date());
    Object.keys(j.years).forEach(y=>{before[y]=Object.assign({},holMap(+y));});
    REMOTE_HOL={fetchedAt:Date.now(),years:j.years,updated:j.updated||''};
    try{localStorage.setItem(HOL_KEY,JSON.stringify(REMOTE_HOL));}catch(e){}
    for(const k in holCache)delete holCache[k];
    updateRange();
    // 새로 생긴 공휴일 알려주기 (오늘 이후만)
    const added=[];
    Object.keys(j.years).forEach(y=>{for(const [k,n] of Object.entries(j.years[y]||{})){if(k>=today&&!before[y][k])added.push([k,HOL_FIX[n]||n]);}});
    if(!firstFetch)added.slice(0,3).forEach(([k,n])=>{
      const d=parse(k),txt=`📢 ${d.getMonth()+1}월 ${d.getDate()}일(${DOW[d.getDay()]})이 ${n}(으)로 지정됐어요`;
      ['host','guest'].forEach(r=>pushEvent(r,'hol',k,txt));
    });
    if(added.length&&!firstFetch){save();toast(`📢 새 공휴일 ${added.length}개가 달력에 들어왔어요`);}
    render();
  }).catch(()=>{});
}

