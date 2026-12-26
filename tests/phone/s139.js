// v0.266: 백업에 빠진 값이 없게 (새 폰 흉내) · 드라이브 백업 한 번 다시 · 알람 코드 글자 확인
const {chromium,mkT,base}=require('./lib.js');const {boot}=require('./x_common.js');const fs=require('fs'),J=JSON.stringify,R=f=>fs.readFileSync(require('path').resolve(__dirname,'../../app/',f),'utf8');
// 이 폰에만 두는 값 (백업에 안 넣음): 서버 연결 · 로그인 · 기록 · 안내를 봤는지 · 이 폰의 백업 상태
const LOCAL='events tipMemo tipStk link fam2 addonNote boardCarry wlog srchKind stats drive born nudgeBk hints tuneHist tdcMig linkLost linkMissAt hostSeenAt famSwiped gAcct gWarnAt srchRecent memoMig88 bkRm tut'.split(' ');
const st={onboarded:true,myset:true,anchor:'2026-10-06',myTeam:2,overrides:{},memos:{'2026-10-14':[{id:'m1',text:'일반 메모',by:'host',shared:false,t:1}]},addons:{},addonNote:'done',tut:1,family:[],alarms:[]};
const rm=[{id:'r1',text:'월급날 확인',md:25,sh:[],miss:'skip',from:'2026-10-01'},{id:'r2',text:'말일 정산',md:-1,sh:['휴'],miss:'next',time:'09:00',al:'0',todo:true}];
(async()=>{const T=mkT(),b=await chromium.launch(),mk=async s=>{const p=await boot(b,JSON.parse(J(s)),{w:412,h:892,wait:700});await p.evaluate(()=>{window.AndroidBridge=Object.assign(window.AndroidBridge||{},{driveLinked:()=>true,driveBackup:(j,m,q)=>{window.__bk=j;window.__bkq=q;window.__bkn=(window.__bkn||0)+1;},shareFile:(n,j)=>{window.__bk=j;}});});p.act=async a=>{await p.evaluate(a=>{const x=document.createElement('button');x.dataset.act=a;document.body.appendChild(x);x.click();x.remove();},a);await p.waitForTimeout(600);};return p;};
 const keys=eval(R('js-src/08-addons.js').match(/const BACKUP_KEYS=(\[.*?\]);/)[1]);
 const A=await mk({...st,alarmMsg:false,rmemos:rm,piOrder:{'2026-10':['p1','p2']},mineOrd:['a','b'],pushOn:false,pushBoard:false});
 const miss=(await A.evaluate(()=>Object.keys(__wx.S))).filter(k=>!keys.includes(k)&&!LOCAL.includes(k));T('백업에 없는 새 값 없음',!miss.length,miss.join());
 await A.act('backup-export');const j=await A.evaluate(()=>window.__bk||'');T('파일 백업에 반복 메모',j.includes('월급날 확인')&&j.includes('말일 정산'));
 const G=()=>({m:Object.keys(__wx.S.memos).length,r:__wx.S.rmemos.map(r=>[r.text,r.md,r.sh,r.miss,r.time||'',r.al||'',!!r.todo]),x:[__wx.S.alarmMsg,__wx.S.pushOn,__wx.S.pushBoard,__wx.S.piOrder,__wx.S.mineOrd]});
 const a=await A.evaluate(G),B=await mk({...st,memos:{}});await B.evaluate(j=>window.__onDrive({op:'restore',ok:true,data:j}),j);await B.waitForTimeout(700);const r=await B.evaluate(G);T('새 폰에 그대로',J(a)===J(r)&&r.r.length===2,J([a,r]));
 const old=JSON.parse(j);['rmemos','alarmMsg','piOrder','mineOrd','pushOn','pushQuiet','pushBoard'].forEach(k=>delete old[k]);await B.evaluate(j=>window.__onDrive({op:'restore',ok:true,data:j}),J(old));await B.waitForTimeout(600);T('옛 백업을 불러와도 지금 반복 메모는 남음',(await B.evaluate(G)).r.length===2);
 // 이미 드라이브 백업을 쓰던 폰: 20시간이 안 지났어도 한 번 바로 · 성공하면 그만
 const H=Date.parse('2026-10-12T09:00:00+09:00'),D=async(s,n,want)=>{const p=await mk(s);await p.evaluate(()=>window.__refresh());await p.waitForTimeout(700);const c=await p.evaluate(()=>window.__bkn||0);T(n,(c>0)===want,c);return p;};
 const p=await D({...st,rmemos:rm,drive:{last:H,dirty:false,auto:true,email:''}},'반복 메모가 있으면 자동 백업 한 번 다시',true);T('조용히',await p.evaluate(()=>window.__bkq===true));await p.evaluate(()=>window.__onDrive({op:'backup',ok:true}));await p.waitForTimeout(300);await p.evaluate(()=>window.__refresh());await p.waitForTimeout(600);T('성공하면 다시 안 함',await p.evaluate(()=>window.__bkn===1&&!__wx.S.drive.re));
 await D({...st,drive:{last:H,dirty:false,auto:true,email:''}},'반복 메모가 없으면 그대로',false);await D({...st,rmemos:rm,drive:{last:0,dirty:false,auto:true,email:''}},'드라이브 백업을 안 쓰면 그대로',false);
 const K=f=>R('src/main/java/com/eonjeswieo/app/'+f+'.kt'),aa=K('AlarmActivity');
 T('알람 화면: 다음 알람이 오면 다시 그림',/onNewIntent[\s\S]{0,700}setIntent\(intent\)[\s\S]{0,700}showingCard = false[\s\S]{0,400}build\(\)/.test(aa));T('날씨 카드에선 화면 켜 둠을 뺌',/private fun showCard\(\) \{[\s\S]{0,400}clearFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/.test(aa));T('소리를 못 틀면 진동',/r\.vib \|\| \(r\.sound && r\.vol > 0 && player == null\)/.test(K('AlarmService')));
 for(const q of [A,B,p])T('오류 없음',!q.errs.length,q.errs.join('|'));await b.close();T.sum();})();
