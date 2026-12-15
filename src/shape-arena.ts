import {cameraTexture} from './camera-texture.ts';
import {Texture,ShaderMaterial,SEMANTIC_POSITION} from 'playcanvas';
import {app,fade,flat,node,own,shapes,show,tint,type Scene} from './engine.ts';
import {feed,players} from './pose.ts';
import {SHAPE_STAND,shapeDirections} from './shape-quest.ts';

type Seg={from:number;to:number;group:0|1|2;fallbackRatio:number};
// Angles in [luArm, ruArm, lfArm, rfArm, lThigh, lShin, rThigh, rShin]
const GHOST_SEGS:Seg[]=[
 {from:11,to:13,group:0,fallbackRatio:.78},{from:13,to:15,group:0,fallbackRatio:.72},
 {from:12,to:14,group:1,fallbackRatio:.78},{from:14,to:16,group:1,fallbackRatio:.72},
 {from:23,to:25,group:2,fallbackRatio:1.08},{from:25,to:27,group:2,fallbackRatio:1.02},
 {from:24,to:26,group:2,fallbackRatio:1.08},{from:26,to:28,group:2,fallbackRatio:1.02},
];
const LIVE_JOINTS=[0,11,12,13,14,15,16,23,24,25,26,27,28] as const;
const LIVE_BONES:[number,number,0|1|2|3][]=[
 [11,13,0],[13,15,0],[12,14,1],[14,16,1],[23,25,2],[25,27,2],[24,26,2],[26,28,2],
 [11,12,3],[11,23,3],[12,24,3],[23,24,3],
];
const TARGET_ENDPOINTS:{joint:number;group:0|1|2}[]=[
 {joint:15,group:0},{joint:16,group:1},{joint:27,group:2},{joint:28,group:2},
];

const W=16,H=9;
const feedUnit=(aspect:number)=>(aspect>=W/H?H:W/aspect);

export async function shapeArena(scene:Scene,n:number){
 let disposed=false;scene.cleanup(()=>{disposed=true;});
 if(disposed)return null;

 scene.sky('#0b1110');scene.ambient('#fff4df',.85);

 // Full-screen live mirrored view matching engine.ts `mirror` & `feedUnit` exact coordinates.
 const video=feed.video,w=video?.videoWidth??0,h=video?.videoHeight??0,rawAspect=w&&h?w/h:4/3;
 const unit=feedUnit(rawAspect);
 let camera:{texture:Texture;material:ShaderMaterial;update:()=>boolean}|undefined;
 if(video&&w&&h){
  const source=cameraTexture(app.graphicsDevice,video,scene.cleanup,'Shape Up fullscreen live camera'),texture=source.texture;
  const material=own(new ShaderMaterial({
   uniqueName:'moon-shape-fullscreen-feed',
   attributes:{vertex_position:SEMANTIC_POSITION},
   vertexGLSL:'attribute vec3 vertex_position; uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; varying vec2 vAt; void main(){vAt=vertex_position.xy;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.0);}',
   fragmentGLSL:'varying vec2 vAt;uniform sampler2D uFeed;uniform vec2 uFit;void main(){vec2 uv=vec2(0.5-vAt.x/uFit.x,0.5-vAt.y/uFit.y);vec3 col=texture2D(uFeed,clamp(uv,0.001,0.999)).rgb;float vig=smoothstep(1.2,0.55,length(vAt/vec2(8.0,4.5)));gl_FragColor=vec4(col*mix(0.86,1.0,vig),1.0);}'
  }));
  material.setParameter('uFeed',texture);
  material.setParameter('uFit',[rawAspect*unit,unit]);
  material.update();
  const surface=node(scene.root,shapes.quad(W,H),material,[0,0,-4]);
  surface.name='shape-live-camera';
  camera={texture,material,update:source.update};
 }else{
  const m=own(new ShaderMaterial({
   uniqueName:'moon-shape-studio-full',
   attributes:{vertex_position:SEMANTIC_POSITION},
   vertexGLSL:'attribute vec3 vertex_position; uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; varying vec2 vUv; void main(){vUv=vertex_position.xy/vec2(16.0,9.0)+0.5;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.0);}',
   fragmentGLSL:'varying vec2 vUv;void main(){vec2 p=vUv-0.5;float r=length(p*vec2(1.4,1.0));vec3 c=mix(vec3(0.09,0.14,0.13),vec3(0.04,0.06,0.07),smoothstep(0.1,0.85,r));float grid=step(0.96,fract(vUv.x*24.0))+step(0.96,fract(vUv.y*13.5));c+=vec3(0.03,0.06,0.05)*grid;gl_FragColor=vec4(c,1.0);}'
  }));
  m.update();
  node(scene.root,shapes.quad(W,H),m,[0,0,-4]).name='shape-camera-unavailable';
 }

 // Subtle floor grounding under the right-lane 3D Coach without blocking the live camera room.
 const coachHalo=node(scene.root,shapes.ring(.9,1.25,36),flat('#deff75',{opacity:.14}),[5.55,-3.12,-.15]);
 coachHalo.setLocalScale(1.15,.22,1);coachHalo.name='shape-coach-halo';

 // Live player skeleton (mapped 1:1 onto the player's body) + target pose outline anchored to real limb lengths.
 const overlays=Array.from({length:n},(_,p)=>{
  const ghostBars=GHOST_SEGS.map((_,i)=>{
   const bar=node(scene.root,shapes.quad(1,.11),flat('#ffd86b',{opacity:.72}),[0,0,.04]);
   bar.name=`shape-ghost-${p}-${i}`;
   return bar;
  });
  const ghostTorso=Array.from({length:4},(_,i)=>{
   const bar=node(scene.root,shapes.quad(1,.055),flat('#a8d8c9',{opacity:.3}),[0,0,.03]);
   bar.name=`shape-ghost-torso-${p}-${i}`;
   return bar;
  });
  const targetRings=TARGET_ENDPOINTS.map((_,k)=>{
   const ring=node(scene.root,shapes.ring(.18,.27,28),flat('#ffd86b',{opacity:.9}),[0,0,.06]);
   ring.name=`shape-target-ring-${p}-${k}`;
   return ring;
  });
  const guideLines=TARGET_ENDPOINTS.map((_,k)=>{
   const line=node(scene.root,shapes.quad(1,.035),flat('#ffd86b',{opacity:.55}),[0,0,.05]);
   line.name=`shape-guide-line-${p}-${k}`;
   return line;
  });
  const liveBones=LIVE_BONES.map((_,i)=>{
   const bone=node(scene.root,shapes.quad(1,.06),flat('#ffffff',{opacity:.88}),[0,0,.1]);
   bone.name=`shape-live-bone-${p}-${i}`;
   return bone;
  });
  const liveJoints=LIVE_JOINTS.map(j=>{
   const dot=node(scene.root,j===15||j===16||j===27||j===28?shapes.circle(.11,20):shapes.circle(.075,16),flat('#ffffff',{opacity:.95}),[0,0,.14]);
   dot.name=`shape-joint-${p}-${j}`;
   return {j,dot};
  });
  return {ghostBars,ghostTorso,targetRings,guideLines,liveBones,liveJoints};
 });

 const smoothedLen=Array.from({length:n},()=>Array<number>(8).fill(NaN));

 return {
  state:{x:0,y:0,width:W,height:H,aspect:W/H,source:camera?'live-camera':'no-feed',filter:'none'},
  update(groups:boolean[][],visible:boolean[],locked:boolean[],targetPose:number[]=SHAPE_STAND,showGhost=true,time=0){
   camera?.update();

   const dirs=shapeDirections(targetPose);
   overlays.forEach((ov,p)=>{
    const body=players[p]?.body??[];
    const aspect=players[p]?.frame?.aspect||rawAspect;
    const pUnit=feedUnit(aspect);
    const toStage=(q:number[]|undefined):[number,number]|null=>{
     if(!q||q.length<3||!Number.isFinite(q[0])||!Number.isFinite(q[1])||(q[2]??0)<.35)return null;
     return [(q[0]-.5)*aspect*pUnit,(.5-q[1])*pUnit];
    };

    const pts:Record<number,[number,number]>={};
    for(const j of LIVE_JOINTS){const pt=toStage(body[j]);if(pt)pts[j]=pt;}
    const trackingOk=visible[p]&&pts[11]&&pts[12]&&pts[23]&&pts[24];
    const measuredSw=pts[11]&&pts[12]?Math.hypot(pts[12][0]-pts[11][0],pts[12][1]-pts[11][1]):0;
    // Keep guide proportions readable even if the player turns side-on while stepping back.
    const sw=measuredSw>.85?Math.min(2.6,measuredSw):(n===2?1.25:1.65);

    // 1. Draw the player's actual tracked skeleton directly over their live camera body.
    ov.liveBones.forEach((bone,i)=>{
     const [a,b,grp]=LIVE_BONES[i],pa=pts[a],pb=pts[b];
     if(show(bone,visible[p]&&!!pa&&!!pb)){
      bone.setLocalPosition((pa[0]+pb[0])/2,(pa[1]+pb[1])/2,.1);
      bone.setLocalScale(Math.max(.04,Math.hypot(pb[0]-pa[0],pb[1]-pa[1])),1,1);
      bone.setLocalEulerAngles(0,0,Math.atan2(pb[1]-pa[1],pb[0]-pa[0])*180/Math.PI);
      const on=grp<3&&groups[p]?.[grp];
      tint(bone,on?'#5bf4ba':'#e8f7ff');
      fade(bone,on?.96:grp===3?.42:.82);
     }
    });
    ov.liveJoints.forEach(({j,dot})=>{
     const pt=pts[j];
     if(show(dot,visible[p]&&!!pt)){
      dot.setLocalPosition(pt[0],pt[1],.14);
      const gIdx=j===13||j===15?0:j===14||j===16?1:j>=25?2:-1;
      const on=gIdx>=0&&groups[p]?.[gIdx];
      tint(dot,on?'#deff75':'#ffffff');
      dot.setLocalScale(on?1.25:1,on?1.25:1,1);
     }
    });

    // 2. Project the target pose guide anchored at the player's own torso frame and measured limb lengths.
    const fallbackX=n===2?(p===0?-3.8:1.1):-1.05;
    const midShoulder=pts[11]&&pts[12]?[(pts[11][0]+pts[12][0])/2,(pts[11][1]+pts[12][1])/2]:[fallbackX,.75];
    const midHip=pts[23]&&pts[24]?[(pts[23][0]+pts[24][0])/2,(pts[23][1]+pts[24][1])/2]:[midShoulder[0],midShoulder[1]-sw*.96];
    const useMeasuredShoulders=trackingOk&&measuredSw>.85;
    const anchor:Record<number,[number,number]>={
     11:useMeasuredShoulders?pts[11]:[midShoulder[0]-sw*.5,midShoulder[1]],
     12:useMeasuredShoulders?pts[12]:[midShoulder[0]+sw*.5,midShoulder[1]],
     23:useMeasuredShoulders?pts[23]:[midHip[0]-sw*.34,midHip[1]],
     24:useMeasuredShoulders?pts[24]:[midHip[0]+sw*.34,midHip[1]],
    };
    [[11,12],[11,23],[12,24],[23,24]].forEach(([a,b],i)=>{
     const pa=anchor[a],pb=anchor[b],line=ov.ghostTorso[i];
     if(show(line,showGhost&&!locked[p])){
      line.setLocalPosition((pa[0]+pb[0])/2,(pa[1]+pb[1])/2,.03);
      line.setLocalScale(Math.max(.05,Math.hypot(pb[0]-pa[0],pb[1]-pa[1])),1,1);
      line.setLocalEulerAngles(0,0,Math.atan2(pb[1]-pa[1],pb[0]-pa[0])*180/Math.PI);
     }
    });

    const ghostPts:Record<number,[number,number]>={...anchor};
    GHOST_SEGS.forEach((seg,i)=>{
     const pa=pts[seg.from],pb=pts[seg.to];
     const measured=pa&&pb?Math.hypot(pb[0]-pa[0],pb[1]-pa[1]):NaN;
     const targetLen=Number.isFinite(measured)&&measured>.2?measured:sw*seg.fallbackRatio;
     smoothedLen[p][i]=Number.isFinite(smoothedLen[p][i])?smoothedLen[p][i]+(targetLen-smoothedLen[p][i])*.2:targetLen;
     const start=ghostPts[seg.from]??[fallbackX,0],dir=dirs[i],len=smoothedLen[p][i];
     const end:[number,number]=[start[0]+dir[0]*len,start[1]+dir[1]*len];
     ghostPts[seg.to]=end;
     const bar=ov.ghostBars[i];
     if(show(bar,showGhost&&!locked[p])){
      bar.setLocalPosition((start[0]+end[0])/2,(start[1]+end[1])/2,.04);
      bar.setLocalScale(Math.max(.06,len),1,1);
      bar.setLocalEulerAngles(0,0,Math.atan2(end[1]-start[1],end[0]-start[0])*180/Math.PI);
      const on=!!trackingOk&&groups[p]?.[seg.group];
      tint(bar,on?'#5bf4ba':'#ffd86b');
      fade(bar,on?.92:.58);
     }
    });

    TARGET_ENDPOINTS.forEach((ep,k)=>{
     const pt=ghostPts[ep.joint]??[fallbackX,0],ring=ov.targetRings[k],live=pts[ep.joint],guide=ov.guideLines[k];
     const on=!!trackingOk&&groups[p]?.[ep.group];
     if(show(ring,showGhost&&!locked[p])){
      ring.setLocalPosition(pt[0],pt[1],.06);
      const pulse=on?1.2:1+.1*Math.sin(time*6+k);
      ring.setLocalScale(pulse,pulse,1);
      tint(ring,on?'#5bf4ba':'#ffd86b');
      fade(ring,on?.95:.82);
     }
     const dist=live?Math.hypot(pt[0]-live[0],pt[1]-live[1]):0;
     if(show(guide,showGhost&&!locked[p]&&!!trackingOk&&!on&&!!live&&dist>.25)){
      guide.setLocalPosition((live![0]+pt[0])/2,(live![1]+pt[1])/2,.05);
      guide.setLocalScale(dist,1,1);
      guide.setLocalEulerAngles(0,0,Math.atan2(pt[1]-live![1],pt[0]-live![0])*180/Math.PI);
     }
    });
   });
  }
 };
}
