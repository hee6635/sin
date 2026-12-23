// 근무 그림: design/shift-pic/final/*.svg → app/src/main/assets/shift/*.png (앱과 위젯이 같은 파일을 씀) · 그림을 고치면 다시: node scripts/shift-pics.mjs
import {createRequire} from 'module';import fs from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const R=path.resolve(import.meta.dirname,'..'),I=R+'/design/shift-pic/final/',O=R+'/app/src/main/assets/shift/',PX=144;
const b=await chromium.launch(),p=await b.newPage({viewport:{width:PX,height:PX}});
for(const f of fs.readdirSync(I).filter(x=>x.endsWith('.svg'))){
  await p.setContent(`<style>*{margin:0}svg{width:${PX}px;height:${PX}px;display:block}</style>`+fs.readFileSync(I+f,'utf8'));
  await p.screenshot({path:O+f.replace('.svg','.png'),omitBackground:true});
}
await b.close();
// 색 수를 줄여 가볍게 (PIL)
const {execFileSync}=await import('child_process');
execFileSync('python3',['-c',`import glob\nfrom PIL import Image\nfor f in glob.glob('${O}*.png'):\n  Image.open(f).convert('RGBA').quantize(64,method=Image.Quantize.FASTOCTREE).save(f,optimize=True)`]);
