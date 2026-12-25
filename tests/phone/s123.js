// v0.252: 미세먼지 창(날씨 창 안에서 옆으로 · 나쁜 쪽 먼저 · 밀어서 탭 · 끌어내리면 닫힘) · 옷차림 카드(그림 전부) · 가족/지난 날 창 같은 모양
const {chromium,boot,mkT,base}=require('./lib.js');const fs=require('fs');
const KST=(y,mo,d,h,mi=0)=>Date.UTC(y,mo-1,d,h-9,mi);const p2=n=>String(n).padStart(2,'0');
const cfg="window.FIREBASE_CONFIG={projectId:'demo-wx',apiKey:'x',authDomain:'x',appId:'x'};";
const raw=c=>{const bad=c==='41597'||c==='41113',h={};for(let d=11;d<=16;d++)for(let x=0;x<24;x++)h[`202610${p2(d)}${p2(x)}`]=[x<12?6:7,10,0,1,0,x>=17?9:1,50];
  return {v:1,r:c,n:'',s:{b:'202610120800',h,n:{}},m:{b:'',d:{}},a:{b:'2026101205',d:{'20261012':bad?[3,3]:[1,1],'20261013':[2,2],'20261014':[2,2]}},q:{t:'2026-10-12 09:00',p10:bad?92:20,p25:bad?48:6,st:bad?'동탄':'연무동',x:{k:[bad?128:40,bad?3:1],o3:[.04,2]}}};};
const routes=[['https://asia-northeast3-demo-wx.cloudfunctions.net/wx**',r=>{const u=new URL(r.request().url());const k=(u.searchParams.get('r')||u.searchParams.get('past')||'').split(',').map(raw);r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(u.searchParams.has('past')?{d:{}}:k.length>1?{list:k}:k[0])});}]];
const fam=[{id:'f1',name:'유찬',kind:'student',label:'유치원',start:'09:00',end:'15:00',vac:[],color:'#ec4899',loc:'41113',home:'4111160000'}];
const st={...base,anchor:'2026-10-12',family:fam,shiftTimes:{'주':{start:'07:00',end:'19:00'},'야':{start:'19:00',end:'07:00'}},addons:{...base.addons,wx:true},wx:{home:'4111160000',work:'41597',fw:{},nm:{'4111160000':'연무동'}}};
(async()=>{
  const T=mkT();const b=await chromium.launch();
  { const A='../../app/src/main/',WX=require(A+'assets/js/wxcore.js');
    const js=fs.readFileSync(__dirname+'/'+A+'assets/js/wxcore.js','utf8').match(/const WEAR = \{([^}]*)\}/)[1],kt=fs.readFileSync(__dirname+'/'+A+'java/com/eonjeswieo/app/AlarmActivity.kt','utf8').match(/val WEAR = mapOf\((.*)\)\n/)[1];
    const J=[...js.matchAll(/'?([가-힣 ]+?)'?: '(\w+)'/g)].map(m=>m[1].trim()+'='+m[2]),K=[...kt.matchAll(/"([^"]+)" to "(\w+)"/g)].map(m=>m[1]+'='+m[2]);
    T('옷 이름 → 그림 표가 앱 · 알람 화면에서 같음',J.length===15&&J.join()===K.join(),J.join()+' / '+K.join());
    T('그림 파일이 모두 있음',J.every(x=>fs.existsSync(__dirname+'/'+A+'assets/wx/wear/'+x.split('=')[1]+'.webp')));
    T('어느 온도에서나 적힌 옷은 모두 그림이 있음',[...Array(60)].every((_,i)=>{const w=WX.wearOf({tp:i-20,ws:1});return WX.wearList(w.wt).length===w.wt.split(' · ').length;})); }
  const open=async(h=844)=>{const p=await boot(b,st,{tz:'Asia/Seoul',T:KST(2026,10,12,6),cfg,routes,w:390,h,touch:true});await p.waitForTimeout(2300);p.cdp=await p.context().newCDPSession(p);
    p.drag=async(x0,y0,x1,y1,n=8,hold=0)=>{const s=(t,x,y)=>p.cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y}]});await s('touchStart',x0,y0);for(let i=1;i<=n;i++){await s('touchMove',x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);await p.waitForTimeout(16);}if(hold)await p.waitForTimeout(hold);await s('touchEnd');};
    p.day=async()=>{await p.evaluate(()=>{__wx.closePop();__wx.openDay('2026-10-12');});await p.waitForTimeout(500);await p.click('#wxDay');await p.waitForTimeout(600);};
    p.dust=async()=>{await p.click('#pop .wxrw.dz');await p.waitForTimeout(600);};
    p.st=()=>p.evaluate(()=>{const D=document.querySelector('#pop.open .wxd');return {pop:document.querySelector('#pop').classList.contains('open'),wx:!!document.querySelector('#pop.open .wxp')&&getComputedStyle(document.querySelector('#pop .menu').firstElementChild).display!=='none',dust:!!D,on:D&&[...D.querySelectorAll('.tabs button')].findIndex(x=>x.classList.contains('on')),n:D&&D.querySelectorAll('.dzp').length,he:D&&D.querySelector('.he b').innerText,h:Math.round((document.querySelector('#pop .menu')||{offsetHeight:0}).offsetHeight)};});return p;};
  { const p=await open();await p.day();
    const w=await p.evaluate(()=>({t:document.querySelector('.wgt').innerText.replace(/\s+/g,' '),l:[...document.querySelectorAll('.wgs')].map(g=>[...g.querySelectorAll('.wgi')].map(e=>e.innerText).join(',')).join('|'),im:[...document.querySelectorAll('.wgi img')].every(i=>i.complete&&i.naturalWidth>0),ov:[...document.querySelectorAll('.wgi')].some(e=>e.scrollWidth>e.clientWidth+1)}));
    T('옷차림: 바람 센 퇴근(체감이 더 추움) 기준 패딩 · 니트 | 마스크 · 목도리 · 그림 다 뜸',/^옷차림/.test(w.t)&&w.l==='패딩,니트|마스크,목도리'&&w.im&&!w.ov,JSON.stringify(w));
    const h0=(await p.st()).h;
    const mv=await p.evaluate(async()=>{const o=[],m=document.querySelector('#pop .menu');document.querySelector('#pop .wxrw.dz').click();const t0=performance.now();while(performance.now()-t0<600){await new Promise(requestAnimationFrame);const D=m.querySelector('.wxd');o.push([Math.round(D.getBoundingClientRect().left-m.getBoundingClientRect().left),m.offsetHeight]);}return o;});
    T('여는 모션: 오른쪽에서 밀려 들어와 0에 멈춤 · 창 높이도 차례로',mv[0][0]>150&&mv[mv.length-1][0]===0&&new Set(mv.map(x=>x[0])).size>5&&new Set(mv.map(x=>x[1])).size>4,JSON.stringify(mv.filter((_,i)=>i%6===0)));
    let s=await p.st();T('더 나쁜 퇴근 쪽이 먼저 열림',s.dust&&!s.wx&&s.on===1&&s.he==='상당히 나쁨',JSON.stringify(s));
    await p.drag(80,560,300,565);await p.waitForTimeout(500);s=await p.st();T('오른쪽으로 밀면 출근 탭',s.on===0&&s.he==='좋음'&&s.n===1,JSON.stringify(s));
    await p.drag(80,560,300,565);await p.waitForTimeout(500);s=await p.st();T('첫 탭에서 더 밀면 그대로 (고무줄)',s.on===0&&s.n===1&&s.dust,JSON.stringify(s));
    await p.drag(220,560,195,561);await p.waitForTimeout(500);s=await p.st();T('조금만 밀면 제자리',s.on===0&&s.n===1,JSON.stringify(s));
    await p.evaluate(()=>{const B=()=>document.querySelectorAll('#pop .tabs button');B()[1].click();B()[0].click();B()[1].click();});await p.waitForTimeout(600);s=await p.st();T('탭을 연달아 눌러도 카드 한 벌 · 마지막 탭',s.on===1&&s.n===1&&s.he==='상당히 나쁨',JSON.stringify(s));
    await p.evaluate(()=>window.__onBack());await p.waitForTimeout(600);s=await p.st();T('뒤로가기 → 날씨 창 (높이 그대로)',s.wx&&!s.dust&&s.h===h0,JSON.stringify([s,h0]));
    await p.evaluate(()=>{document.querySelector('#pop .wxrw.dz').click();window.__onBack();document.querySelector('#pop .wxrw.dz').click();});await p.waitForTimeout(700);s=await p.st();
    T('여는 중에 뒤로 · 다시 눌러도 꼬이지 않음',s.pop&&(s.dust!==s.wx),JSON.stringify(s));if(!s.dust)await p.dust();
    await p.drag(195,330,195,640);await p.waitForTimeout(500);s=await p.st();T('끌어내리면 창이 닫힘 (날씨로 안 돌아감)',!s.pop,JSON.stringify(s));
    await p.day();await p.dust();await p.touchscreen.tap(195,40);await p.waitForTimeout(500);s=await p.st();T('바깥을 누르면 닫힘',!s.pop,JSON.stringify(s));
    await p.day();await p.drag(300,480,90,482);await p.waitForTimeout(700);T('날씨 창에서 밀어 다음 날로 (그대로)',await p.evaluate(()=>/10월 13일/.test(document.querySelector('#pop .wxp').innerText)));
    await p.evaluate(()=>document.querySelector('#pop .wxrw.dz').click());await p.waitForTimeout(600);T('다음 날 미세먼지 = 그날 예보',await p.evaluate(()=>/보통[\s\S]*10월 13일 예보/.test(document.querySelector('#pop .he').innerText)));
    T('오류 없음',p.errs.length===0,p.errs.join('|'));await p.close(); }
  { const p=await open(560);await p.day();await p.evaluate(()=>{document.querySelector('#pop .menu').scrollTop=999;});const s0=await p.evaluate(()=>document.querySelector('#pop .menu').scrollTop);await p.dust();const s1=await p.evaluate(()=>document.querySelector('#pop .menu').scrollTop);await p.click('[data-act="wx-dust-close"]');await p.waitForTimeout(600);
    T('작은 화면: 미세먼지는 맨 위부터 · 돌아오면 보던 자리',s0>50&&s1===0&&Math.abs(await p.evaluate(()=>document.querySelector('#pop .menu').scrollTop)-s0)<=1,s0+'/'+s1);
    await p.evaluate(()=>{__wx.closePop();__wx.closeSheet();});await p.click('#nav [data-tab="fam"]');await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('[data-act="fam-mancal"]').click());await p.waitForTimeout(500);await p.evaluate(()=>document.querySelector('#vcsl [data-k="2026-10-12"]').click());await p.waitForTimeout(500);
    await p.evaluate(()=>(document.querySelector('#sheet [data-act="man-wx"]')||document.querySelector('#sheet .wxcard')).click());await p.waitForTimeout(600);
    T('가족 날씨 창도 같은 모양 · 옷차림 카드',await p.evaluate(()=>!!document.querySelector('#pop .menu.wxdpop .wxgp .wgi')));
    if(process.env.SH)await p.screenshot({path:process.env.SH+'fam.png'});
    await p.evaluate(()=>document.querySelector('#pop [data-act="wx-dust"]').click());await p.waitForTimeout(600);T('가족 미세먼지: 등원 · 하원 탭 · 나쁜 하원 먼저',await p.evaluate(()=>[...document.querySelectorAll('#pop .tabs button')].map(x=>x.innerText.split('\n')[0]+(x.classList.contains('on')?'*':'')).join())==='등원,하원*');
    T('오류 없음 (작은 화면 · 가족)',p.errs.length===0,p.errs.join('|'));await p.close(); }
  T.sum();await b.close();
})();
