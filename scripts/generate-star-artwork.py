"""Generate original, compact raster banners for CASENO's Star variants (Pillow required)."""
import colorsys
import json
import math
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ROSTER = ROOT / "packages/shared/src/gaming/tick/games/star/roster.ts"
ART = ROOT / "apps/web/public/artwork"
PALETTES = {
    "desert": ("#42251e", "#e6a64e"), "ember": ("#411825", "#fb835c"),
    "rose": ("#411b38", "#ffa5cb"), "neon": ("#102a45", "#58e9cb"),
    "ocean": ("#09394c", "#75e5f3"), "royal": ("#2d2049", "#efc57a"),
    "forest": ("#163829", "#b0e57f"), "jade": ("#123e36", "#f3d581"),
    "gold": ("#49341b", "#ffce59"), "winter": ("#18365c", "#d7f4ff"),
    "fiesta": ("#58263d", "#ffd56d"), "violet": ("#35214e", "#d8a3ff"),
    "retro": ("#3e3023", "#f1c56e"),
}
FONT_BOLD = "/usr/share/fonts/truetype/artifacts/barlow-condensed/BarlowCondensed_700Bold.ttf"
FONT_SMALL = "/usr/share/fonts/truetype/artifacts/dm-sans/DMSans_700Bold.ttf"
FALLBACK = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def font(size, path=FONT_BOLD):
    return ImageFont.truetype(path if Path(path).exists() else FALLBACK, size)
def rgb(h):
    return tuple(int(h[i:i+2], 16) for i in (1,3,5))
def star(cx, cy, radius, inner=None, n=5):
    return [(cx+math.cos(i*math.pi/n-math.pi/2)*(radius if i%2==0 else inner or radius*.45),
             cy+math.sin(i*math.pi/n-math.pi/2)*(radius if i%2==0 else inner or radius*.45)) for i in range(n*2)]
def icon(d, motif, cx, cy, a, dark, light):
    def poly(coords, fill=a):
        d.polygon([(cx+x,cy+y) for x,y in coords],fill=fill)
    def ell(box, fill=a, outline=None, width=1):
        d.ellipse((cx+box[0],cy+box[1],cx+box[2],cy+box[3]),fill=fill,outline=outline,width=width)
    def rr(box, radius=8, fill=a, outline=None, width=1):
        d.rounded_rectangle((cx+box[0],cy+box[1],cx+box[2],cy+box[3]),radius=radius,fill=fill,outline=outline,width=width)
    def ln(points,fill=light,width=6):
        d.line([(cx+x,cy+y) for x,y in points],fill=fill,width=width,joint="curve")
    if motif in ("diamond","ankh","pick","compass","bolt","seven"):
        if motif=="diamond":
            poly([(-72,-30),(-37,-70),(37,-70),(72,-30),(0,84)])
            poly([(-37,-70),(-20,-30),(0,84),(-72,-30)],light)
            ln([(-72,-30),(72,-30),(0,84),(20,-30),(37,-70)],dark,4)
        elif motif=="ankh":
            ell((-39,-79,39,1),None,a,17);ln([(0,-7),(0,84)],a,18);ln([(-50,15),(50,15)],a,18)
        elif motif=="pick":
            ln([(-47,70),(48,-65)],light,16);d.arc((cx-76,cy-88,cx+68,cy+50),195,335,fill=a,width=22)
        elif motif=="compass":
            ell((-76,-76,76,76),dark,a,7);poly([(0,-60),(20,8),(0,60),(-20,-8)],a);poly([(0,-60),(20,8),(0,0)],light)
        elif motif=="bolt":
            poly([(-4,-81),(-66,12),(-10,12),(-26,83),(67,-26),(12,-26),(32,-81)])
        else:
            rr((-70,-70,70,70),24,dark,a,6);d.text((cx,cy-5),"7",font=font(121),fill=a,anchor="mm")
    elif motif in ("pig","cat","fox","bull","tiger","rabbit","paw","frog","qilin"):
        if motif=="paw":
            ell((-45,-9,45,65))
            for x,y in [(-52,-35),(-19,-62),(19,-62),(52,-35)]:ell((x-15,y-17,x+15,y+17))
            return
        if motif=="rabbit":
            ell((-51,-99,-12,-22));ell((12,-99,51,-22))
        elif motif=="bull":
            poly([(-46,-25),(-91,-67),(-68,-4),(-40,10)]);poly([(46,-25),(91,-67),(68,-4),(40,10)])
        elif motif=="frog":
            ell((-63,-75,-12,-20));ell((12,-75,63,-20))
        else:
            poly([(-66,-16),(-67,-77),(-20,-36)]);poly([(66,-16),(67,-77),(20,-36)])
        ell((-66,-55,66,72));ell((-46,-14,-25,9),dark);ell((25,-14,46,9),dark)
        if motif=="pig":
            ell((-42,13,42,56),light);ell((-20,25,-7,43),dark);ell((7,25,20,43),dark)
        elif motif=="tiger":
            for x in [-35,0,35]:poly([(x-12,-51),(x+12,-51),(x,0)],dark)
            ell((-32,12,32,55),light);poly([(-10,14),(10,14),(0,30)],dark)
        elif motif=="frog":
            ln([(-36,35),(0,47),(36,35)],dark,5)
        else:
            poly([(-12,15),(12,15),(0,28)],dark);ln([(0,27),(0,40),(-16,48)],dark,3);ln([(0,40),(16,48)],dark,3)
    elif motif in ("fish","shark","duck","octo","bird","dragon","snake"):
        if motif=="octo":
            ell((-60,-65,60,34))
            for i in range(8):
                x=-56+i*16;ln([(x,9),(x+3,44),(x-8,68)],a,12)
            ell((-26,-15,-13,0),dark);ell((13,-15,26,0),dark)
        elif motif in ("fish","shark","bird"):
            ell((-64,-40,55,40));poly([(36,-8),(76,-47),(76,47)])
            if motif=="shark":poly([(-18,-28),(15,-82),(24,-22)])
            if motif=="bird":poly([(-11,-10),(4,-71),(45,-10)],light)
            ell((-44,-9,-31,4),dark)
        elif motif=="duck":
            ell((-60,-17,58,59));ell((-23,-67,52,11));poly([(46,-40),(84,-24),(46,-9)],light);ell((21,-43,34,-30),dark)
        else:
            ln([(-65,52),(-25,32),(-49,-9),(-15,-49),(30,-38),(47,-8),(12,16),(48,48)],a,20)
            poly([(20,-39),(45,-67),(56,-22),(37,-12)]);ell((35,-37,42,-30),dark)
    elif motif in ("crown","helmet","castle","palace","city"):
        if motif=="crown":
            poly([(-73,-31),(-45,47),(45,47),(73,-31),(29,-7),(0,-56),(-29,-7)])
            rr((-47,51,47,66),4,light)
        else:
            for x in [-60,-18,24]:rr((x,-50 if x!=-18 else -79,x+36,66),3)
            for x in [-48,-6,36]:
                for y in [-20,10,40]:rr((x,y,x+10,y+12),2,dark)
            if motif=="palace":poly([(-72,-55),(0,-99),(72,-55)],light)
    elif motif in ("cards","ballot","coin","wheel","ball","stars","sun"):
        if motif in ("cards","ballot"):
            rr((-61,-67,42,59),10,light);rr((-31,-44,69,79),10,a,dark,4)
            if motif=="cards":d.polygon(star(cx+19,cy+17,35),fill=dark)
            else:rr((-8,-16,42,31),4,dark);ln([(0,8),(15,20),(42,-4)],light,7)
        else:
            ell((-68,-68,68,68),a,dark,5);ell((-54,-54,54,54),None,light,5)
            if motif in ("stars","sun"):d.polygon(star(cx,cy,45,n=8 if motif=="sun" else 5),fill=dark)
            elif motif=="coin":d.text((cx,cy),"C",font=font(68),fill=dark,anchor="mm")
            else:
                for i in range(6):
                    th=i*math.pi/3;ln([(0,0),(math.cos(th)*53,math.sin(th)*53)],dark,8)
                ell((-12,-12,12,12),light)
    elif motif in ("gift","tree","flower","clover","fruit","pumpkin"):
        if motif=="gift":
            rr((-61,-15,61,64),6);rr((-70,-39,70,-8),5,light);rr((-10,-40,10,64),1,dark)
            ell((-47,-70,-3,-39),None,a,10);ell((3,-70,47,-39),None,a,10)
        elif motif=="tree":
            for size,y in [(45,-68),(60,-24),(76,20)]:poly([(-size,y+47),(0,y-15),(size,y+47)])
            rr((-12,62,12,83),3,light)
        elif motif=="flower" or motif=="clover":
            for i in range(4 if motif=="clover" else 6):
                theta=i*math.tau/(4 if motif=="clover" else 6);x=math.cos(theta)*40;y=math.sin(theta)*40
                ell((x-27,y-27,x+27,y+27))
            ell((-23,-23,23,23),light)
        else:
            for x in [-30,0,30]:ell((x-35,-37,x+35,56))
            ln([(0,-37),(8,-68),(25,-77)],light,9)
            if motif=="pumpkin":poly([(-46,-3),(-22,-24),(-8,-3)],dark);poly([(8,-3),(22,-24),(46,-3)],dark);ln([(-35,24),(0,37),(35,24)],dark,6)
    elif motif in ("ghost","bone","skull"):
        if motif=="bone":
            ln([(-44,49),(45,-49)],a,23)
            for x,y in [(-52,42),(-42,53),(49,-42),(39,-53)]:ell((x-15,y-15,x+15,y+15))
        else:
            ell((-63,-67,63,41));rr((-48,5,48,65),10);ell((-36,-22,-10,2),dark);ell((10,-22,36,2),dark);ell((-10,14,10,35),dark)
    elif motif in ("flame","pepper","rocket","lamp","ship","party"):
        if motif=="rocket":
            poly([(0,-85),(-37,-13),(-24,52),(24,52),(37,-13)]);poly([(-25,24),(-62,67),(-24,47)]);poly([(25,24),(62,67),(24,47)]);ell((-17,-25,17,9),dark);poly([(-14,58),(0,92),(14,58)],light)
        elif motif in ("flame","pepper"):
            poly([(-40,55),(-59,20),(-35,-20),(-12,-70),(5,-28),(30,-58),(56,4),(50,46),(0,75)]);poly([(-21,45),(0,-9),(24,45),(0,61)],light)
        elif motif=="ship":
            poly([(-70,22),(68,22),(42,58),(-44,58)]);ln([(0,-61),(0,22)],light,7);poly([(3,-63),(3,15),(63,15)],light);poly([(-5,-48),(-5,14),(-46,14)])
        elif motif=="lamp":
            ell((-59,-7,40,54));poly([(25,13),(79,-22),(40,36)]);ln([(-42,7),(-70,-15),(-54,27)],light,10);ell((-32,-26,20,-8))
        else:
            poly([(-54,65),(0,-57),(53,65)]);ln([(-45,46),(44,46)],dark,6);d.polygon(star(cx,cy-68,23),fill=light)
    else:
        d.polygon(star(cx,cy,70),fill=a)

def generate(entry):
    bg, accent = map(rgb, PALETTES[entry["theme"]])
    w,h=640,400
    im=Image.new("RGB",(w,h));d=ImageDraw.Draw(im)
    r=random.Random(entry["order"]*719)
    for y in range(h):
        t=y/(h-1)
        color=tuple(round(bg[j]*(1-t*.40)) for j in range(3))
        d.line((0,y,w,y),fill=color)
    for i in range(42):
        x,y=r.randint(320,640),r.randint(0,400);rad=r.randint(2,6)
        d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=tuple((bg[j]*3+accent[j])//4 for j in range(3)))
    cx,cy=485,190
    dark=tuple(max(0,c-8) for c in bg)
    light=tuple((c+255)//2 for c in accent)
    d.ellipse((cx-131,cy-131,cx+131,cy+131),fill=tuple((bg[j]*4+accent[j])//5 for j in range(3)),outline=accent,width=3)
    d.ellipse((cx-104,cy-104,cx+104,cy+104),outline=tuple((bg[j]+accent[j])//2 for j in range(3)),width=2)
    icon(d,entry["motif"],cx,cy,accent,dark,light)
    d.rounded_rectangle((27,30,154,65),radius=17,fill=accent)
    d.text((90,48),"CASENO STAR",font=font(14,FONT_SMALL),fill=bg,anchor="mm")
    words=entry["name"].upper().split()
    lines=[];current=""
    f=font(47)
    for word in words:
        test=(current+" "+word).strip()
        if current and d.textlength(test,font=f)>320:
            lines.append(current);current=word
        else:current=test
    lines.append(current)
    y=104
    for row in lines:
        d.text((29,y),row,font=f,fill="#fff7e9");y+=51
    caption={"reels":"Symbol alignment","wheel":"Orbit timing","dash":"Lane challenge","fish":"Cast timing","match":"Memory pairs","board":"Route puzzle","gem":"Gem chains","bingo":"Number lines","rhythm":"Beat timing","hunt":"Relic search","keno":"Number memory","cards":"Card sums","poker":"Rank patterns"}[entry["kind"]]
    d.text((31,338),caption,font=font(19,FONT_SMALL),fill=accent)
    im.save(ART/(entry["id"]+"-banner.png"),optimize=True)

def main():
    rows=[json.loads(line.strip().rstrip(",")) for line in ROSTER.read_text().splitlines() if line.startswith("  {")]
    assert len(rows)==97
    ART.mkdir(parents=True,exist_ok=True)
    for entry in rows:generate(entry)
    print(f"Generated {len(rows)} original Star banners.")
if __name__=="__main__":main()
