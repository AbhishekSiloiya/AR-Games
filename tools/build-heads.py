"""Bake the front and rear turnaround portraits onto rounded head meshes in the existing cast rigs.
Usage: python3 build-heads.py PILOT_ROOT OUTPUT_DIRECTORY
"""
import io
import json
import math
import struct
import sys
from pathlib import Path
from PIL import Image, ImageDraw

root, out = map(Path, sys.argv[1:])
# Art bounds in the 800-wide turnaround layout, chin height and units per art pixel.
specs = {
    'sway': ((60, 44, 231, 170), (563, 44, 744, 170), 2.76, .0106),
    'kip': ((76, 55, 229, 192), (571, 55, 724, 192), 2.76, .0106),
}

def portrait(page, box):
    scale = page.width / 800
    im = page.crop(tuple(round(x * scale) for x in box)).convert('RGBA')
    pixels = im.load()
    # Keep all ivory inside the silhouette (eyes, smile and charm).
    mask = Image.new('L', (im.width+2, im.height+2), 0)
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,_ = pixels[x,y]
            if min(r,g,b)<189 or max(r,g,b)-min(r,g,b)>40:
                mask.putpixel((x+1,y+1),255)
    ImageDraw.floodfill(mask,(0,0),128)
    alpha = mask.crop((1,1,im.width+1,im.height+1)).point(lambda v: 0 if v==128 else 255)
    im.putalpha(alpha)
    bounds = []
    for y in range(im.height):
        xs = []
        for x in range(im.width):
            if alpha.getpixel((x,y)):
                xs.append(x)
        bounds.append((min(xs),max(xs)) if xs else None)
    return im, bounds

def rebuild(name, spec):
    front, back, chin, units = spec
    page = Image.open(root / f'characters/{name}/art/turnaround-v1.png')
    orig = (root / f'public/assets/characters/{name}/character.glb').read_bytes()
    n = struct.unpack_from('<I',orig,12)[0]
    doc = json.loads(orig[20:20+n])
    blob = bytearray(orig[28+n:])
    def append(data):
        blob.extend(bytes(-len(blob)%4))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
        blob.extend(data)
        return len(doc['bufferViews'])-1
    def accessor(values, fmt, kind):
        code = {'H':5123,'f':5126,'I':5125}[fmt]
        width = {'VEC3':3,'VEC2':2,'VEC4':4,'SCALAR':1}[kind]
        item = dict(bufferView=append(struct.pack('<'+str(len(values))+fmt,*values)),componentType=code,count=len(values)//width,type=kind)
        if kind == 'VEC3':
            item.update(min=[min(values[i::3]) for i in range(3)],max=[max(values[i::3]) for i in range(3)])
        doc['accessors'].append(item)
        return len(doc['accessors'])-1
    def read(index):
        ac = doc['accessors'][index]
        v = doc['bufferViews'][ac['bufferView']]
        fmt = {5126:'f',5123:'H',5125:'I'}[ac['componentType']]
        size = {'SCALAR':1,'VEC4':4,'VEC3':3}[ac['type']]
        return struct.unpack_from('<'+str(ac['count']*size)+fmt,blob,v.get('byteOffset',0))
    joints = doc['skins'][0]['joints']
    face = {i for i,j in enumerate(joints) if doc['nodes'][j]['name'].startswith(('Head','Eye.','Brow.','Smile','Earring.'))}
    head = next(i for i,j in enumerate(joints) if doc['nodes'][j]['name']=='Head')
    body=[]
    for p in doc['meshes'][0]['primitives']:
        material = doc['materials'][p['material']]['name'].lower()
        # Broader trainer toes and a tapered calf retain the original ankle and hip pivots.
        if name=='kip' or 'cream' in material:
            points=list(read(p['attributes']['POSITION']))
            for vertex in range(0,len(points),3):
                x,y,z=points[vertex:vertex+3]
                center=(.23 if name=='kip' else .24)*(1 if x>0 else -1)
                if y<.25:
                    amount=max(0,min(1,(.25-y)/.08))
                    points[vertex]=center+(x-center)*(1+.32*amount)
                    points[vertex+2]=z*(1+.20*amount)
                elif name=='kip' and y<1.05:
                    points[vertex]=center+(x-center)*(1+.14*math.sin(math.pi*(y-.25)/.80))
            p['attributes']['POSITION']=accessor(points,'f','VEC3')
        ji=read(p['attributes']['JOINTS_0'])
        indices=read(p['indices'])
        kept=[v for i in range(0,len(indices),3) if any(ji[4*k] not in face for k in indices[i:i+3]) for v in indices[i:i+3]]
        if kept:
            if len(kept)!=len(indices): p['indices']=accessor(kept,'I','SCALAR')
            body.append(p)
    doc['meshes'][0]['primitives']=body
    for rear,box in enumerate((front,back)):
        im,rows=portrait(page,box)
        def bounds(y):
            return rows[min((i for i,r in enumerate(rows) if r), key=lambda i:abs(i-y))]
        stream=io.BytesIO()
        im.save(stream,'PNG')
        view=append(stream.getvalue())
        images=doc.setdefault('images',[]); images.append(dict(bufferView=view,mimeType='image/png'))
        textures=doc.setdefault('textures',[]); textures.append(dict(source=len(images)-1))
        mats=doc['materials']; mats.append(dict(name='Turnaround felt',doubleSided=True,alphaMode='MASK',alphaCutoff=.42,pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(textures)-1),roughnessFactor=.94,metallicFactor=0)))
        pos=[]; normals=[]; uv=[]; idx=[]
        nu,nv=72,84
        for j in range(nv+1):
            t=j/nv
            # Both halves share the front outline along the side seam.
            y=round(t*(im.height-1))
            l,r=bounds(y)
            fl,fr=front_rows[min((k for k,v in enumerate(front_rows) if v),key=lambda k:abs(k-round(t*(len(front_rows)-1))))]
            to_world=units*800/page.width
            mid=(fl+fr)/2
            half=(fr-fl)/2
            for i in range(nu+1):
                a=math.pi*i/nu
                h=math.cos(a)
                depth=math.sin(a)
                pos.extend([(mid+half*h-(front[2]-front[0])*page.width/1600)*to_world,chin+(1-t)*(front[3]-front[1])*units,(1 if not rear else -1)*depth*min(.48,half*to_world*.84)])
                normals.extend([h, .26*(1-2*t),depth*(1 if not rear else -1)])
                uv.extend([((r+l)/2+(r-l)/2*h*(-1 if rear else 1)+.5)/im.width,(y+.5)/im.height])
                if i<nu and j<nv:
                    k=j*(nu+1)+i
                    tri=[k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1]
                    idx.extend(tri[::-1] if rear else tri)
        count=len(pos)//3
        attrs=dict(POSITION=accessor(pos,'f','VEC3'),NORMAL=accessor(normals,'f','VEC3'),TEXCOORD_0=accessor(uv,'f','VEC2'),JOINTS_0=accessor([head,0,0,0]*count,'H','VEC4'),WEIGHTS_0=accessor([1,0,0,0]*count,'f','VEC4'))
        body.append(dict(material=len(mats)-1,attributes=attrs,indices=accessor(idx,'H','SCALAR')))
    blob.extend(bytes(-len(blob)%4))
    doc['buffers'][0]['byteLength']=len(blob)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path=out/name/'character.glb'; path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(struct.pack('<5I',0x46546c67,2,28+len(header)+len(blob),len(header),0x4e4f534a)+header+struct.pack('<II',len(blob),0x004e4942)+blob)

for name,spec in specs.items():
    _,front_rows=portrait(Image.open(root/f'characters/{name}/art/turnaround-v1.png'),spec[0])
    rebuild(name,spec)
