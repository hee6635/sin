// 근무 그림: design/shift-pic/final/*.svg → app/src/main/assets/shift/*.png (앱과 위젯이 같은 파일을 씀) · 그림을 고치면 다시: node scripts/shift-pics.mjs
import {createRequire} from 'module';import fs from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const R=path.resolve(import.meta.dirname,'..'),I=R+'/design/shift-pic/final/',O=R+'/app/src/main/assets/shift/',PX=144;
const b=await chromium.launch(),p=await b.newPage({viewport:{width:PX,height:PX}});
// v0.257 색 입힌 그림(이름c번호.png): 색 차례는 앱의 PIC_COL. 진하고 연한 차이는 그대로, 흰 부분은 흰색 · 가장 넓은 면이 고른 색이 되게
const COL=fs.readFileSync(R+'/app/js-src/00-core.js','utf8').match(/PIC_COL=\[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g),RX=/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const rgb=h=>{h=h.slice(1);if(h.length===3)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
const hsl=h=>{const [r,g,b]=rgb(h).map(x=>x/255),M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;let H=0;if(d)H=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return [H*60,d?d/(1-Math.abs(2*l-1)):0,l];};
const shot=async(svg,path)=>{await p.setContent(`<style>*{margin:0}svg{width:${PX}px;height:${PX}px;display:block}</style>`+svg);return p.screenshot({...(path?{path}:{}),omitBackground:true});};
const count=async(svg,cs)=>{const u='data:image/png;base64,'+(await shot(svg)).toString('base64');return p.evaluate(async([u,cs])=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height).data,n=cs.map(()=>0);for(let k=0;k<d.length;k+=4)if(d[k+3]>250)cs.forEach((q,j)=>{if(Math.abs(q[0]-d[k])+Math.abs(q[1]-d[k+1])+Math.abs(q[2]-d[k+2])<6)n[j]++;});return n;},[u,cs.map(rgb)]);};
fs.readdirSync(O).forEach(f=>fs.unlinkSync(O+f));
for(const f of fs.readdirSync(I).filter(x=>x.endsWith('.svg'))){
  const svg=fs.readFileSync(I+f,'utf8'),n=f.slice(0,-4);await shot(svg,O+n+'.png');
  const cs=[...new Set(svg.match(RX).map(x=>x.toLowerCase()))].filter(x=>hsl(x)[2]<.85),ar=await count(svg,cs),main=hsl(cs[ar.indexOf(Math.max(...ar))])[2];
  for(let i=0;i<COL.length;i++){const [H,Sa,L]=hsl(COL[i]);
    await shot(svg.replace(RX,x=>{const l0=hsl(x)[2];if(l0>.99)return x;const l=l0>.85?.92:Math.max(.12,Math.min(.88,L+(l0-main)));return `hsl(${H.toFixed(1)} ${(Sa*100).toFixed(1)}% ${(l*100).toFixed(1)}%)`;}),O+n+'c'+(i+1)+'.png');}
}
await b.close();
// 색 수를 줄여 가볍게 (PIL)
const {execFileSync}=await import('child_process');
execFileSync('python3',['-c',`import glob\nfrom PIL import Image\nfor f in glob.glob('${O}*.png'):\n  Image.open(f).convert('RGBA').quantize(64,method=Image.Quantize.FASTOCTREE).save(f,optimize=True)`]);
