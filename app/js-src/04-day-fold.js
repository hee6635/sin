/* ================= 접히는 달력 (v0.247 · 시안 design/fold) =================
 * 날짜를 누르면 큰 창 대신: 달력(.grid)이 고른 주 한 줄만 남게 위로 접히고(translateY 하나) 아래에서 그날 판(#sheet.fold)이 올라옴.
 * 접힌 모양은 <style id="foldst"> 규칙으로만 정함 → 그 사이 달력을 다시 그려도(메모 · 근무 · 날씨) 그대로 접혀 있음.
 * 내 달력 · 보기만 폰 · 가족 달력 · 직접 추가한 가족 달력이 모두 이걸 씀. */
const FMS=430;
let fd=null,fdT=0,fdWk=0;   // fd: 지금 접힘 {sel,k,mk,y,x,w,H,top,lk,iw,ih,t1(움직임 끝),cl(펼치는 중),kb} · fdWk: 줄을 옆으로 밀어 한 주 건너뛸 때 방향
const foldOn=()=>!!(fd&&!fd.cl);
const foldMoving=()=>foldOn()&&performance.now()<fd.t1;
const foldKey=()=>sheetMode==='day'?sheetKey:sheetMode==='vcday'?rqD.k:sheetMode==='mandy'?manDayK:null;
function foldHost(){
  const pg=pageMode==='famcal'||pageMode==='mancal';if((pageMode&&!pg)||(!pg&&tab!=='cal'))return null;
  const sel=pg?'#page #vcsl':document.querySelector('#view #vcsl')?'#view #vcsl':'#view .track .panel:nth-child(2)',g=document.querySelector(sel+' .grid');
  return g?{sel,g}:null;
}
function foldGeo(k){
  const h=foldHost(),cs=h?[...h.g.querySelectorAll(':scope>.cell')]:[],i=cs.findIndex(c=>c.dataset.k===k);if(i<0||cs.length<14)return null;
  const n=Math.round(cs.length/7),c=cs[i],f=cs[0],app=$('#app').getBoundingClientRect(),dw=h.g.parentElement.querySelector('.dow').getBoundingClientRect(),gr=h.g.getBoundingClientRect(),nh=$('#nav').offsetHeight;
  const P=(cs[(n-1)*7].offsetTop-f.offsetTop)/(n-1),px=(gr.width-(cs[6].offsetLeft+cs[6].offsetWidth-f.offsetLeft))/2;
  return {sel:h.sel,nav:nh,mk:h.sel.endsWith('#vcsl')?vcY*12+vcM:cur.y*12+cur.m,y:Math.floor(i/7)*P,x:px+c.offsetLeft-f.offsetLeft,w:c.offsetWidth,H:c.offsetHeight,dh:dw.height,P,D:app.bottom-dw.bottom-P+24+(/^#page/.test(h.sel)?nh:0),top:dw.bottom-app.top+P+1};
}
function foldCss(p,op){
  let st=document.getElementById('foldst');if(!st){st=document.createElement('style');st.id='foldst';document.head.appendChild(st);}
  st.textContent=!fd?'':`${fd.lk}
${fd.sel} .grid{transform:translateY(${(-fd.y*p).toFixed(2)}px)}
${fd.sel} .calwrap::after{transform:translate(${fd.x}px,${(fd.dh+fd.y*(1-p)).toFixed(2)}px);width:${fd.w}px;height:${fd.H}px;opacity:${op==null?1:op}}
${fd.sel} .calwrap::before{transform:translateY(${(fd.dh+fd.P+fd.D*(1-p)).toFixed(2)}px)}
#sheet.fold{top:${fd.top.toFixed(2)}px}`;
}
// 키보드가 올라와 화면이 줄어도 달력 줄은 그대로 있게: 접히는 순간의 달력 높이로 잠금
const foldLock=()=>[...document.querySelectorAll('#view .track,#view .vctr,#page .vctr')].map(e=>`${e.closest('#page')?'#page':'#view'} .${e.classList.contains('track')?'track':'vctr'}{flex:none!important;height:${e.getBoundingClientRect().height.toFixed(2)}px}`).join('\n');
const foldNavH=h=>$('#sheet').style.setProperty('--navh',h+'px');
const foldNoTr=fn=>{const a=$('#app');a.classList.add('fnotr');fn();void a.offsetHeight;a.classList.remove('fnotr');};
function foldTo(k){
  const g=foldGeo(k);if(!g)return foldOn()&&pageMode?fd:null;   // 다른 페이지(메모 자세히)에 덮여 있을 때는 접힌 그대로
  clearTimeout(fdT);const wk=fdWk;fdWk=0;
  if(fd&&fd.sel!==g.sel)foldEnd();
  const o=fd,now=performance.now();
  if(!o){fd={...g,k,lk:foldLock(),iw:innerWidth,ih:innerHeight,kb:false};$('#app').classList.add('fold');foldNavH(g.nav);foldCss(0,0);void $('#sheet').offsetHeight;}   // (화면 계산은 여기 한 번으로 모음)
  const cl=!o||o.cl,k0=o&&o.k,mv=o&&o.mk!==g.mk,wkOf=x=>fmt(addDays(parse(x),-leadOf(parse(x)))),sl=wk||(mv&&wkOf(k0)!==wkOf(k)?(k>k0?1:-1):0),t0=o?o.top:0;
  Object.assign(fd,g,{k,cl:false,t1:cl?now+FMS:o.t1});
  if(cl)shellArriveT=now+FMS;   // 움직이는 동안(+ 1.2초) 뒤 작업은 미룸
  if(mv||wk)foldNoTr(()=>foldCss(1));else foldCss(1);
  if(RMq())return fd;
  if(sl){const e=document.querySelector(fd.sel+' .grid');if(e)e.animate([{transform:`translate(${sl*90}px,${-fd.y}px)`,opacity:.15},{transform:`translate(0,${-fd.y}px)`,opacity:1}],{duration:300,easing:'cubic-bezier(.2,.9,.25,1)'});}
  if(o&&!cl&&Math.abs(t0-fd.top)>1)$('#sheet').animate([{transform:`translateY(${t0-fd.top}px)`},{transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.9,.25,1)'});   // 가족 달력은 달마다 줄 높이가 달라서
  return fd;
}
function foldClose(){   // 다시 펼침 (판은 부르는 쪽에서 .open 을 뗌)
  if(fd){fd.cl=true;foldCss(0,0);}
  clearTimeout(fdT);fdT=setTimeout(foldEnd,RMq()?0:FMS);
}
function foldEnd(){
  clearTimeout(fdT);fd=null;const sh=$('#sheet'),a=$('#app');a.classList.remove('fold','fkb','fdrag');foldCss();
  if(!sh.classList.contains('open')){sh.style.transition='none';sh.classList.remove('fold','ffree');sh.style.transform='';void sh.offsetHeight;sh.style.transition='';}
}
// ---- 끌어서 펼치기: 달력과 판이 손가락을 따라감 → 0.7 아래로 내려왔거나 빠르게 놓으면 펼침
function foldPull(dy){
  const sh=$('#sheet');$('#app').classList.add('fdrag');sh.style.transform=`translateY(${dy}px)`;
  if(fd){foldCss(Math.max(0,1-dy/fd.D));}
}
function foldPullEnd(ok,dy,v){
  const sh=$('#sheet'),a=$('#app'),p=1-dy/(fd?fd.D:Math.max(1,sh.offsetHeight));void sh.offsetHeight;a.classList.remove('fdrag');
  if(ok&&(p<.7||(dy>24&&v>.45)))closeSheet();else if(fd)foldCss(1);
  sh.style.transform='';
}
const foldGo=k=>{if(!okDate(k))return;if(sheetMode==='vcday')vcGo(k,true);else if(sheetMode==='mandy')manGo(k,true);else goDay(k,true);};
// 날짜를 바꾸면 판 안쪽만 그 쪽에서 밀려 들어옴
function foldSwap(dir){if(!dir||RMq())return;document.querySelectorAll('#sheet .fhd>:not(.fgr),#sheet .dsbody').forEach(x=>x.animate([{transform:`translateX(${dir*46}px)`,opacity:.2},{transform:'none',opacity:1}],{duration:280,easing:'cubic-bezier(.2,.9,.25,1)'}));}
// ---- 접혀 있을 때 달력 쪽을 누르면: 다른 날 = 그날로 · 같은 날 = 펼침 (칸 위쪽은 스티커 그대로) · 위 "오늘" = 오늘로 · 그 밖의 위 버튼 = 펼치고 하던 일
document.addEventListener('click',e=>{
  if(!foldOn()||!e.target.closest)return;const stop=()=>{e.stopImmediatePropagation();e.preventDefault();};
  const c=e.target.closest(fd.sel+' .cell');
  if(c){const same=c.dataset.k===fd.k;if(same&&e.target.closest('.stz'))return;stop();if(held)return;if(same)closeSheet();else foldGo(c.dataset.k);return;}
  const b=e.target.closest('#top [data-act],#view [data-act],#page .pg-h [data-act],#page .pg-b [data-act]');if(!b)return;const a=b.dataset.act;
  if(b.closest('#page')&&!/^#page/.test(fd.sel))return;   // 날짜 판에서 연 페이지(메모 자세히)의 버튼은 상관없음
  if(a==='today'||a==='vc-today'){stop();foldGo(fmt(new Date()));return;}
  closeSheet();if(a==='page-close')stop();   // ‹ 는 한 단계씩 (펼치기 먼저)
},true);
// (touch-action 규칙으로 막으면 여는 순간 칸 전체 모양을 다시 계산해서 느려짐 → 여기서 막음)
// ---- 접힌 줄을 옆으로 밀면 앞뒤 한 주 · 아래로 끌면 펼침
let fg=null;
document.addEventListener('touchstart',e=>{fg=null;if(!foldOn()||e.touches.length>1||!e.target.closest||!e.target.closest(fd.sel+' .calwrap'))return;const p=e.touches[0];fg={x:p.clientX,y:p.clientY,ly:p.clientY,py:p.clientY,t:e.timeStamp,pt:e.timeStamp,ax:'',dx:0,dy:0};},{passive:true,capture:true});
document.addEventListener('touchmove',e=>{if(!fg||!foldOn())return;if(e.cancelable)e.preventDefault();const p=e.touches[0],dx=p.clientX-fg.x,dy=p.clientY-fg.y;
  if(!fg.ax){if(Math.hypot(dx,dy)<9)return;fg.ax=Math.abs(dx)>Math.abs(dy)?'x':dy>0?'y':'n';}
  fg.dx=dx;
  if(fg.ax==='y'){if(p.clientY!==fg.ly){fg.py=fg.ly;fg.pt=fg.t;fg.ly=p.clientY;fg.t=e.timeStamp;}fg.dy=Math.max(0,dy-9);foldPull(fg.dy);}},{passive:false,capture:true});
['touchend','touchcancel'].forEach(ev=>document.addEventListener(ev,e=>{const g=fg;fg=null;if(!g||!g.ax)return;held=true;setTimeout(()=>{held=false;},60);const ok=ev==='touchend';
  if(g.ax==='y')foldPullEnd(ok,g.dy,e.timeStamp-g.t>100?0:(g.ly-g.py)/Math.max(1,g.t-g.pt));
  else if(g.ax==='x'&&ok&&foldOn()&&Math.abs(g.dx)>40){fdWk=g.dx<0?1:-1;const k=addK(fd.k,7*fdWk),v=+k.slice(0,4)*12+ +k.slice(5,7)-1;if(v>=MIN_M&&v<=MAX_M)foldGo(k);fdWk=0;}},{passive:true,capture:true}));
// ---- 화면 크기: 키보드면 판만 줄고(달력 줄 그대로) · 접고 펴는 폰처럼 진짜 크기가 바뀌면 다시 잼
function foldResize(){   // true = 키보드 때문 (달력은 다시 맞추지 않음)
  if(!fd)return false;const h=innerHeight,a=document.activeElement,inp=!!(a&&a.matches&&a.matches('input,textarea,[contenteditable]'));
  if(innerWidth!==fd.iw||h>fd.ih+1||(h<fd.ih-1&&!inp&&!fd.kb))return false;
  const kb=h<fd.ih-110;if(kb!==fd.kb){fd.kb=kb;$('#app').classList.toggle('fkb',kb);}
  if(kb&&inp&&a.closest('#sheet')){const sh=$('#sheet'),b=a.closest('.memsec,.vcm');if(b&&a.closest('.ibar,.vcmemo-bar')){const d=b.getBoundingClientRect().bottom-sh.getBoundingClientRect().bottom;if(d>0)sh.scrollTop+=d;}}   // 입력칸은 키보드 바로 위 · 위 목록은 밀려 올라감
  return true;
}
function foldRefit(){
  if(!foldOn())return;const k=fd.k;fd.lk='';
  foldNoTr(()=>{foldCss(1);const g=foldGeo(k);if(!g)return;Object.assign(fd,g,{lk:foldLock(),iw:innerWidth,ih:innerHeight,kb:false});$('#app').classList.remove('fkb');foldNavH(g.nav);foldCss(1);});
}
