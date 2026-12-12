from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageEnhance

root=Path.cwd()
def figure(name):
    image=Image.open(root/f'proof/art-{name}.png').convert('RGBA')
    return image.crop(image.getchannel('A').getbbox())

canvas=Image.new('RGBA',(768,896))
intro=figure('intro')
intro.thumbnail((648,816),Image.Resampling.LANCZOS)
canvas.alpha_composite(intro,((768-intro.width)//2, (896-intro.height)//2))
canvas.save(root/'public/assets/characters/sway/portrait-pilot.webp',quality=91,method=6)

size=(1280,800)
studio=Image.open(root/'public/assets/moon/freeze/studio-v1.png').convert('RGB')
studio=ImageOps.fit(studio,size,method=Image.Resampling.LANCZOS,centering=(.53,.54)).filter(ImageFilter.GaussianBlur(3))
studio=ImageEnhance.Color(studio).enhance(.64)
studio=Image.blend(studio,Image.new('RGB',size,(55,33,85)),.61).convert('RGBA')
vignette=Image.new('L',size)
data=[]
for y in range(size[1]):
    for x in range(size[0]):
        side=max(0,1-x/760)
        base=max(0,(y-480)/430)
        data.append(min(133,int(39*side+90*base)))
vignette.putdata(data)
dark=Image.new('RGBA',size,(21,12,36,0))
dark.putalpha(vignette)
studio.alpha_composite(dark)

hero=figure('hold')
hero.thumbnail((570,652),Image.Resampling.LANCZOS)
pos=(870-hero.width//2,728-hero.height)
shadow=Image.new('RGBA',size)
draw=ImageDraw.Draw(shadow)
draw.ellipse((pos[0]+hero.width*.43,702,pos[0]+hero.width*.68,742),fill=(19,12,44,160))
studio.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)))
studio.alpha_composite(hero,pos)
studio.convert('RGB').save(root/'public/assets/moon/cards/freeze-sway-pilot.webp',quality=89,method=6)

