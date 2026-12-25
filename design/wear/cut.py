import sys
from PIL import Image,ImageDraw,ImageFilter
src,out=sys.argv[1:3];im=Image.open(src).convert('RGB');W,H=im.size;print(W,H)
for n,(a,b) in {'heattech':(0,0),'knit':(1,0),'fleece':(0,1),'longtee':(1,1)}.items():
    c=im.crop((a*W//2,b*H//2,(a+1)*W//2,(b+1)*H//2));w,h=c.size
    f=c.copy()
    for p in ((0,0),(w-1,0),(0,h-1),(w-1,h-1)): ImageDraw.floodfill(f,p,(0,255,0),thresh=40)
    m=Image.new('L',c.size,255);m.putdata([0 if x==(0,255,0) else 255 for x in f.getdata()])
    # 소매 · 다리 사이 흰 바탕이 남았는지
    m=m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    c=c.filter(ImageFilter.MinFilter(5))   # 외곽선을 옆 옷들과 비슷하게 굵게
    g=c.convert('RGBA');g.putalpha(m);bb=m.point(lambda v:255 if v>40 else 0).getbbox();g=g.crop(bb)
    s=148/max(g.size);g=g.resize((round(g.width*s),round(g.height*s)),Image.LANCZOS)
    o=Image.new('RGBA',(160,160),(0,0,0,0));o.paste(g,((160-g.width)//2,(160-g.height)//2));o.save(f'{out}/{n}.webp',quality=92);print(n,bb)
