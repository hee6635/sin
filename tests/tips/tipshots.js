// 이럴 땐 이렇게 사진 다시 찍기: node tests/tips/tipshots.js  → app/src/main/assets/tips/*.webp (390x300 · 누를 곳 주황 테두리)
// 화면이 바뀌면 다시 돌려서 사진을 새로 맞춰요. 사진 하나 = shot(이름, 화면 준비, 누를 곳 선택자)
const {chromium,boot,base}=require('../phone/lib.js');
const {execFileSync}=require('child_process');
const TMP=require('path').join(require('os').tmpdir(),'_tip'+process.pid+'.png');   // 여러 개를 같이 돌려도 안 섞이게
const OUT='/home/user/sin/app/src/main/assets/tips/';
const RING='.stz.tipring{outline-offset:-4px;z-index:9}.tipring{outline:3px solid #ff8a00!important;outline-offset:3px;border-radius:10px;position:relative;z-index:99}.prow.tipring{outline-offset:-4px;border-radius:16px}';
const DAY=k=>async p=>{await p.evaluate(k=>document.querySelector(`.track .panel:nth-child(2) .cell[data-k="${k}"]`).click(),k);await p.waitForTimeout(800);};
const shots=[
  ['t2_a',DAY('2026-10-14'),'#sheet.open [data-act="ot-open"]'],
  ['t2_b',async p=>{await DAY('2026-10-14')(p);await p.evaluate(()=>document.querySelector('#sheet [data-act="ot-open"]').click());await p.waitForTimeout(700);},'#pop.open [data-act="ot-add"][data-v="2"]',400],
  ['t3_a',DAY('2026-10-14'),'#sheet.open [data-act="paint-open"]'],
  ['t4_a',async()=>{},'.track .panel:nth-child(2) .cell[data-k="2026-10-14"] .stz'],
  ['t5_a',DAY('2026-10-14'),'#sheet.open .mplus'],
  ['t6_a',async()=>{},'#top [data-act="open-board"]'],
  ['t1_a',async p=>{await p.click('#nav [data-tab="alarm"]');},'#top [data-act="aadd"]'],
  ['t1_b',async p=>{await p.click('#nav [data-tab="alarm"]');await p.waitForTimeout(300);await p.evaluate(()=>document.querySelector('[data-act="aedit"][data-id="al1"]').click());},'#page.open [data-act="drep"][data-v="1"]'],
  ['t16_a',async p=>{await p.evaluate(()=>__wx.openDay('2026-10-31'));},'#sheet.open .mplus'],
  ['t16_b',async p=>{await p.evaluate(()=>__wx.openDay('2026-10-31'));await p.waitForTimeout(900);await p.click('#sheet.open .mplus');},'[data-act="md-rep"]'],
  ['t9_a',async p=>{await p.click('#nav [data-tab="fam"]');await p.waitForTimeout(300);await p.evaluate(()=>document.querySelector('[data-act="fam-set"]').click());await p.waitForTimeout(500);await p.evaluate(()=>{[...document.querySelectorAll('#page [data-act="link-open"] .pv')].forEach(e=>[...e.childNodes].forEach(n=>{if(n.nodeType===3)n.remove();}));});},'#page.open [data-act="link-open"]'],
  ['t15_a',async p=>{await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='more-widget';document.body.appendChild(x);x.click();x.remove();});},'#page.open #wgAlpha'],
  ['t11_a',async p=>{await p.click('#nav [data-tab="set"]');},'#view [data-act="more-pattern"]'],
  ['t13_a',async p=>{await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='more-pattern';document.body.appendChild(x);x.click();x.remove();});},'#page.open [data-act="personal-on"]'],
];
(async()=>{const b=await chromium.launch();
const ONLY=process.argv.slice(2);   // 이름을 주면 그것만
for(const [name,prep,sel,H=300] of shots){if(ONLY.length&&!ONLY.includes(name))continue;
  const p=await boot(b,{...base,addons:{...base.addons,stats:true},myset:true,alarms:[{id:'al1',on:true,shift:'주',time:'07:00',label:'주간 출근',days:[],sound:true}]},{w:390,h:844});
  await p.waitForTimeout(800);await p.addStyleTag({content:RING});
  await prep(p);await p.waitForTimeout(600);
  const y=await p.evaluate(([sel,name])=>{const e=document.querySelector(sel);e.classList.add('tipring');if(!/^t[2-6]_a|^t16_a/.test(name))e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return r.y+r.height/2;},[sel,name]);
  await p.waitForTimeout(250);
  const top=Math.max(0,Math.min(844-H,Math.round(y-H/2)));
  await p.screenshot({path:TMP,clip:{x:0,y:top,width:390,height:H}});
  execFileSync('python3',['-c',`from PIL import Image;Image.open('${TMP}').save('${OUT}${name}.webp','WEBP',quality=80)`]);
  console.log(name,'ok');await p.close();}
await b.close();})();
