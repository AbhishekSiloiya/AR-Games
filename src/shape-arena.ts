import {cameraTexture} from './camera-texture.ts';
import {Mesh,Texture,ShaderMaterial,SEMANTIC_POSITION} from 'playcanvas';
import {app,fade,flat,node,own,shapes,show,tint,type Scene} from './engine.ts';
import {feed,players} from './pose.ts';
import {SHAPE_STAND,shapeDirections} from './shape-quest.ts';

let plateAsset:Promise<Texture>|undefined;

type Seg={from:number;to:number;group:0|1|2;len:number};
// Map the 8 pose target angles [luArm, ruArm, lfArm, rfArm, lThigh, lShin, rThigh, rShin]
// onto mirrored stage segments starting at anchor joints (shoulders 11/12, hips 23/24).
const GHOST_SEGS:Seg[]=[
 {from:11,to:13,group:0,len:.14},{from:13,to:15,group:0,len:.13},
 {from:12,to:14,group:1,len:.14},{from:14,to:16,group:1,len:.13},
 {from:23,to:25,group:2,len:.16},{from:25,to:27,group:2,len:.15},
 {from:24,to:26,group:2,len:.16},{from:26,to:28,group:2,len:.15},
];
const TORSO_LINKS:[number,number][]=[[11,12],[11,23],[12,24],[23,24]];
const TARGET_ENDPOINTS:{joint:number;group:0|1|2}[]=[
 {joint:15,group:0},{joint:16,group:1},{joint:27,group:2},{joint:28,group:2},
];

export async function shapeArena(scene:Scene,n:number){
 let disposed=false;scene.cleanup(()=>{disposed=true;});
 const art=await(plateAsset??=new Promise<Texture>((resolve,reject)=>app.assets.loadFromUrl('/assets/moon/shapeup/pavilion-v1.png','texture',(e,a)=>e||!a?reject(e):resolve(a.resource as Texture))));
 if(disposed)return null;

 scene.sky('#15201e');scene.ambient('#fff4df',.82);
 const look=flat('#ffffff');look.emissiveMap=art;look.update();
 const plate=own(new Mesh(app.graphicsDevice));
 plate.setPositions([-8,-4.5,0,8,-4.5,0,8,4.5,0,-8,4.5,0]);
 plate.setNormals([0,0,1,0,0,1,0,0,1,0,0,1]);
 plate.setUvs(0,[0,1,1,1,1,0,0,0]);
 plate.setIndices([0,1,2,0,2,3]);
 plate.update();
 node(scene.root,plate,look,[0,0,-5]);

 // Make the live player the center-left hero filling top-to-bottom while leaving the right lane open for the 3D coach.
 const video=feed.video,w=video?.videoWidth??0,h=video?.videoHeight??0,rawAspect=w&&h?w/h:4/3;
 const height=n===2?6.4:7.35,width=Math.min(n===2?10.6:10.4,height*rawAspect),x=n===2?-1.45:-1.55,y=n===2?.45:.48;
 const cropU=w&&h?Math.min(1,width/(height*rawAspect)):1;
 const frameGlow=node(scene.root,shapes.quad(width+.14,height+.14),flat('#deff75',{opacity:.85}),[x,y,-1.25]);
 frameGlow.name='shape-hero-frame';
 let camera:{texture:Texture;material:ShaderMaterial;update:()=>boolean}|undefined;
 if(video&&w&&h){
  const source=cameraTexture(app.graphicsDevice,video,scene.cleanup,'Shape Up hero live camera'),texture=source.texture;
  const u0=.5-cropU/2,u1=.5+cropU/2;
  const material=own(new ShaderMaterial({
   uniqueName:'moon-shape-hero-feed',
   attributes:{vertex_position:SEMANTIC_POSITION},
   vertexGLSL:`attribute vec3 vertex_position; uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; varying vec2 vUv; void main(){float sx=vertex_position.x+0.5; vUv=vec2(mix(${u1.toFixed(4)},${u0.toFixed(4)},sx),0.5-vertex_position.y); gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.0);}`,
   fragmentGLSL:'varying vec2 vUv;uniform sampler2D uFeed;void main(){vec2 c=abs(vUv-0.5)*2.0;float edge=smoothstep(0.92,1.0,max(c.x,c.y));vec3 col=mix(texture2D(uFeed,vUv).rgb,vec3(0.08,0.13,0.12),edge*0.35);gl_FragColor=vec4(col,1.0);}'
  }));
  material.setParameter('uFeed',texture);material.update();
  const surface=node(scene.root,shapes.quad(1,1),material,[x,y,-1]);
  surface.setLocalScale(width,height,1);surface.name='shape-live-camera';
  camera={texture,material,update:source.update};
 }else{
  const fallback=node(scene.root,shapes.quad(width,height),flat('#192724',{opacity:.92}),[x,y,-1]);
  fallback.name='shape-camera-unavailable';
 }

 // Target ghost skeleton + target circles projected directly over each player's live body center.
 const ghosts=Array.from({length:n},(_,p)=>{
  const torso=TORSO_LINKS.map((_,i)=>{
   const line=node(scene.root,shapes.quad(1,.05),flat('#a8d8c9',{opacity:.34}),[0,0,.03]);
   line.name=`shape-ghost-torso-${p}-${i}`;
   return line;
  });
  const bars=GHOST_SEGS.map((_,i)=>{
   const bar=node(scene.root,shapes.quad(1,.095),flat('#ffd86b',{opacity:.82}),[0,0,.04]);
   bar.name=`shape-ghost-${p}-${i}`;
   return bar;
  });
  const rings=TARGET_ENDPOINTS.map((_,k)=>{
   const ring=node(scene.root,shapes.ring(.14,.21,28),flat('#ffd86b',{opacity:.9}),[0,0,.06]);
   ring.name=`shape-target-ring-${p}-${k}`;
   return ring;
  });
  return {torso,bars,rings};
 });

 const markers=Array.from({length:n},(_,p)=>[15,16,27,28].map(j=>{
  const e=node(scene.root,shapes.ring(.07,.12,24),flat('#ffffff'),[0,0,.12]);
  e.name=`shape-joint-${p}-${j}`;
  return {j,e};
 }));

 return {
  state:{x,y,width,height,aspect:width/height,source:camera?'live-camera':'no-feed',filter:'none'},
  update(groups:boolean[][],visible:boolean[],locked:boolean[],targetPose:number[]=SHAPE_STAND,showGhost=true){
   camera?.update();
   const matchedAll=locked.some(Boolean);
   tint(frameGlow,matchedAll?'#7ef7df':groups.some(g=>g.every(Boolean))?'#deff75':'#3b5349');

   const dirs=shapeDirections(targetPose);
   const toStage=(nx:number,ny:number)=>[x+((nx-.5)/cropU)*width,y+(.5-ny)*height] as const;

   ghosts.forEach((g,p)=>{
    const body=players[p]?.body??[];
    const hasAnchor=(j:number)=>body[j]&&Number.isFinite(body[j][0])&&Number.isFinite(body[j][1])&&(body[j][2]??0)>=.25;
    const baseScale=hasAnchor(11)&&hasAnchor(12)?Math.max(.55,Math.min(1.6,Math.hypot(body[12][0]-body[11][0],body[12][1]-body[11][1])/.18)):(n===2?.78:1);
    const cx=n===2?(p===0?.31:.69):.5;
    const pts:Record<number,[number,number]>={
     11:hasAnchor(11)?[body[11][0],body[11][1]]:[cx-.09*baseScale,.28],
     12:hasAnchor(12)?[body[12][0],body[12][1]]:[cx+.09*baseScale,.28],
     23:hasAnchor(23)?[body[23][0],body[23][1]]:[cx-.055*baseScale,.49],
     24:hasAnchor(24)?[body[24][0],body[24][1]]:[cx+.055*baseScale,.49],
    };
    TORSO_LINKS.forEach(([a,b],i)=>{
     const pa=pts[a],pb=pts[b];
     const [sx,sy]=toStage(pa[0],pa[1]),[ex,ey]=toStage(pb[0],pb[1]);
     const line=g.torso[i];
     if(show(line,showGhost&&!locked[p])){
      line.setLocalPosition((sx+ex)/2,(sy+ey)/2,.03);
      line.setLocalScale(Math.max(.05,Math.hypot(ex-sx,ey-sy)),1,1);
      line.setLocalEulerAngles(0,0,Math.atan2(ey-sy,ex-sx)*180/Math.PI);
     }
    });
    GHOST_SEGS.forEach((seg,i)=>{
     const start=pts[seg.from]??[cx,.45],dir=dirs[i];
     const len=seg.len*baseScale;
     const end:[number,number]=[start[0]+dir[0]*len,start[1]-dir[1]*len*(width/height)];
     pts[seg.to]=end;
     const [sx,sy]=toStage(start[0],start[1]),[ex,ey]=toStage(end[0],end[1]);
     const bar=g.bars[i];
     if(show(bar,showGhost&&!locked[p])){
      bar.setLocalPosition((sx+ex)/2,(sy+ey)/2,.04);
      bar.setLocalScale(Math.max(.08,Math.hypot(ex-sx,ey-sy)),1,1);
      bar.setLocalEulerAngles(0,0,Math.atan2(ey-sy,ex-sx)*180/Math.PI);
      const on=visible[p]&&groups[p]?.[seg.group];
      tint(bar,on?'#5bf4ba':'#ffd86b');
      fade(bar,on?.92:.58);
     }
    });
    TARGET_ENDPOINTS.forEach((ep,k)=>{
     const pt=pts[ep.joint]??[cx,.5],[rx,ry]=toStage(pt[0],pt[1]);
     const ring=g.rings[k];
     if(show(ring,showGhost&&!locked[p])){
      ring.setLocalPosition(rx,ry,.06);
      const on=visible[p]&&groups[p]?.[ep.group];
      ring.setLocalScale(on?1.18:1,on?1.18:1,1);
      tint(ring,on?'#5bf4ba':'#ffd86b');
      fade(ring,on?.95:.75);
     }
    });
   });

   markers.forEach((ms,p)=>ms.forEach(({j,e},i)=>{
    const at=players[p].body[j];
    if(show(e,visible[p]&&!locked[p]&&!!at&&at[2]>=.35)){
     const [mx,my]=toStage(at[0],at[1]);
     e.setLocalPosition(mx,my,.12);
     const on=groups[p][i<2?i:2];
     tint(e,on?'#deff75':'#ffffff');
     e.setLocalScale(on?1.25:.95,on?1.25:.95,1);
    }
   }));
  }
 };
}
