import {Mesh,ShaderMaterial,SEMANTIC_POSITION,SEMANTIC_NORMAL} from 'playcanvas';
import {app,own,node,shapes,flat,lit,show,fade,tint,backdrop,ribbon,trailLook,type Scene} from './engine.ts';
import {players,sim} from './pose.ts';
import {effects,pace} from './pace.ts';
import {figure,bursts} from './kit.ts';
import {freezeGlove,freezePoint} from './freeze-projection.ts';
import {cameraTextureUpdates} from './camera-texture.ts';
import {freezeGlow,type FreezeRound,type FreezeEvent} from './freeze-rules.ts';
import type {FreezeSample,FreezeMotionResult} from './freeze-motion.ts';
import type {FreezeBounds} from './freeze-hud.ts';
const COLOURS=['#85ffe0','#d0b0ff'],clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const vertex='attribute vec3 vertex_position;attribute vec3 vertex_normal;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec3 vN;void main(){vN=vertex_normal;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}';
function starShape(radius:number){
 const positions=[0,0,0],normals=[0,0,1],indices:number[]=[];
 for(let i=0;i<=8;i++){const a=Math.PI/2+i*Math.PI/4,r=radius*(i%2?.3:1);positions.push(Math.cos(a)*r,Math.sin(a)*r,0);normals.push(0,0,1);if(i)indices.push(0,i,i+1);}
 const mesh=own(new Mesh(app.graphicsDevice));mesh.setPositions(positions);mesh.setNormals(normals);mesh.setIndices(indices);mesh.update();return mesh;
}
export function freezeAR(scene:Scene,n:number){
 const uploadStart=cameraTextureUpdates.uploads;backdrop(scene,'disco',true);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,energy=Array<number>(n).fill(0),bounds:FreezeBounds[]=Array(n).fill(null);
 const beamMesh=own(new Mesh(app.graphicsDevice));beamMesh.setPositions([0,0,0,-.5,-1,0,.5,-1,0]);beamMesh.setNormals([0,0,1,0,0,1,0,0,1]);beamMesh.setIndices([0,1,2]);beamMesh.update();
 // Four physical ceiling fixtures. Each player's hands steer their pair of light cones.
 const beams=Array.from({length:4},(_,i)=>{
  const x=[-6,-2.5,2.5,6][i],p=n===1?0:i<2?0:1,material=flat(COLOURS[p],{opacity:.05,twoSided:true,fog:false});
  const beam=node(scene.root,beamMesh,material,[x,4.15,.45]);beam.name=`freeze-spotlight-${i}`;
  const fixture=node(scene.root,shapes.circle(.16,16),flat('#173e46'),[x,4.18,.8]);fixture.setLocalScale(1,.65,1);node(fixture,shapes.circle(.105,12),flat(COLOURS[p]),[0,-.02,.05]);
  node(scene.root,shapes.quad(.04,.28),flat('#d4e9e5',{opacity:.6}),[x,4.42,.4]);
  return {beam,x,p,target:(i-1.5)*2.6};
 });
 const rig=node(scene.root,shapes.quad(13.2,.035),flat('#99c6bf',{opacity:.5}),[0,4.35,.35]);rig.name='freeze-ceiling-rig';
 const ballMaterial=own(new ShaderMaterial({uniqueName:'freeze-flow-mirror',attributes:{vertex_position:SEMANTIC_POSITION,vertex_normal:SEMANTIC_NORMAL},vertexGLSL:vertex,fragmentGLSL:`#include "gammaPS"
 varying vec3 vN;uniform float uSpin;uniform float uEnergy;uniform float uIce;
 void main(){vec3 n=normalize(vN);vec2 uv=vec2(atan(n.x,n.z)*10.,asin(n.y)*12.);vec2 cell=floor(uv);float tile=.5+.5*sin(cell.x*9.+cell.y*17.);float grout=smoothstep(.01,.08,min(fract(uv.x),fract(uv.y)));vec3 normal=normalize(vec3(n.x*cos(uSpin)+n.z*sin(uSpin),n.y,n.z*cos(uSpin)-n.x*sin(uSpin)));float light=.18+.82*max(0.,dot(normal,normalize(vec3(-.35,.6,1.))));float flare=pow(max(0.,dot(normal,normalize(vec3(.35,.4,1.)))),24.);vec3 silver=mix(vec3(.26,.48,.59),vec3(.98,.94,.79),tile);silver=mix(silver,vec3(.53,.83,.98),uIce*.4);vec3 c=silver*(.4+.6*grout)*light+vec3(1.,.87,.55)*flare*(.5+uEnergy);gl_FragColor=vec4(gammaCorrectOutput(c),1.);}`,
 }));ballMaterial.setParameter('uSpin',0);ballMaterial.setParameter('uEnergy',0);ballMaterial.setParameter('uIce',0);ballMaterial.update();
 const ballX=n===1?4.6:0,anchorY=4.35,ballY=n===1?2.85:2.55;
 const ball=node(scene.root,shapes.sphere(.62,28),ballMaterial,[ballX,ballY,.7]);ball.name='freeze-disco-ball';
 const cord=node(scene.root,shapes.quad(.025,1),flat('#e2f4ee',{opacity:.8}),[ballX,(anchorY+ballY)/2,.5]);
 const sparkleMesh=starShape(.13),coinMark=starShape(.09);
 const glints=Array.from({length:6},(_,i)=>{const e=node(scene.root,sparkleMesh,flat(i%2?'#d6c2ff':'#fff0b5',{opacity:.85}));e.enabled=false;return e;});
 const looks=COLOURS.map(c=>flat(c,{opacity:.8})),white=flat('#fff7d0',{opacity:.8});
 const hands=Array.from({length:n*2},(_,i)=>{
  const p=i>>1,light=node(scene.root,shapes.ring(.10,.125,20),looks[p]);light.name=`freeze-wrist-${p}-${i%2}`;
  node(light,shapes.ring(.15,.16,20),white).setLocalScale(1,.8,1);
  const strip=ribbon(scene.root,12,trailLook(COLOURS[p]));strip.entity.name=`freeze-ribbon-${p}-${i%2}`;strip.entity.enabled=false;
  return {light,strip,path:new Float32Array(24),valid:false,x:0,y:0,scale:.6};
 });
 const sparks=bursts(scene.root),coinLook=lit('#ffdc75',{emissive:'#c39327',glow:.4,fog:false});
 const coins=Array.from({length:6},(_,i)=>{const e=node(scene.root,shapes.circle(.14,16),coinLook);node(e,coinMark,flat('#8c5d16'),[0,0,.02]);e.name=`freeze-coin-${i}`;e.enabled=false;return {e,life:0,x:0,y:0};});
 const floor=Array.from({length:n},(_,p)=>{const e=node(scene.root,shapes.ring(.45,.47,32),flat(COLOURS[p],{opacity:.15}));e.setLocalScale(2,.2,1);e.enabled=false;return e;});
 const simulated=sim?Array.from({length:n},(_,p)=>figure(scene,p,{x:n===1?0:p===0?-3.68:3.68,y:1.8,scale:1.44})):[];
 let spin=0,velocity=0,time=0,ice=0,lastPhase='',charged=Array<boolean>(n).fill(false);
 return {bounds,ball,energy,beams,get cameraUploads(){return cameraTextureUpdates.uploads-uploadStart;},
  react(events:FreezeEvent[]){for(const event of events){if(!event.amount)continue;const at=freezePoint(players[event.seat].body[11],players[event.seat].frame.aspect);if(!at)continue;for(let i=0;i<event.amount;i++){const c=coins.find(q=>q.life<=0);if(!c)break;c.life=.9;c.x=at.x+.4+i*.28;c.y=at.y-.1;c.e.enabled=true;}}},
  update(state:FreezeRound,samples:FreezeSample[],motion:FreezeMotionResult[],dt:number,paused:boolean,levels:readonly number[]=[]){
   const fancy=effects.on&&!pace.lean&&!reduced,dancing=state.phase==='dance'&&!paused;time+=dt;
   let total=0;motion.forEach((m,p)=>{const speed=Number.isFinite(m.speed)?Math.max(0,m.speed-.15):0,target=dancing&&m.present?1-Math.exp(-speed*.8):0;if(!Number.isFinite(energy[p]))energy[p]=0;energy[p]+=(target-energy[p])*(1-Math.exp(-dt*(target>energy[p]?6:3)));total+=energy[p];});total/=n;
   velocity+=((dancing?22+total*210:0)-velocity)*(1-Math.exp(-dt*7));if(!reduced){spin+=velocity*dt;ball.setLocalEulerAngles(Math.sin(time*.9)*total*12,spin,8+Math.sin(time*.65)*total*8);}
   const sway=reduced?0:Math.sin(time*1.4)*total*.46,bx=ballX+sway,by=ballY-Math.abs(sway)*.10;ball.setLocalPosition(bx,by,.7);
   cord.setLocalPosition((ballX+bx)/2,(anchorY+by)/2,.5);cord.setLocalScale(1,Math.hypot(bx-ballX,anchorY-by),1);cord.setLocalEulerAngles(0,0,Math.atan2(bx-ballX,anchorY-by)*180/Math.PI);
   ice+=((dancing?0:1)-ice)*(1-Math.exp(-dt*5));ballMaterial.setParameter('uSpin',spin*Math.PI/180);ballMaterial.setParameter('uEnergy',fancy?total:0);ballMaterial.setParameter('uIce',ice);
   samples.forEach((sample,p)=>{
    const present=motion[p].present&&!paused,points=[0,11,12,15,16,23,24,27,28].map(j=>freezePoint(sample.body[j],sample.aspect)).filter(q=>q!==null);
    if(present&&points.length){const xs=points.map(q=>q.x),ys=points.map(q=>q.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.max(...ys),bottom=Math.min(...ys);bounds[p]={left:(left+8)/16*100,top:(4.5-top)/9*100,width:(right-left)/16*100,height:(top-bottom)/9*100};}else bounds[p]=null;
    for(let h=0;h<2;h++){
     const item=hands[p*2+h],at=freezeGlove(sample.body,sample.aspect,h),valid=present&&!!at;
     if(valid&&at){item.scale=at.scale;item.x=at.x;item.y=at.y;if(!item.valid)for(let k=0;k<12;k++)item.path.set([at.x,at.y],k*2);else if(motion[p].fresh){item.path.copyWithin(2,0,22);item.path.set([at.x,at.y],0);}
      item.light.setLocalPosition(at.x,at.y,1);const size=clamp(at.scale,.4,1.05)*(1+energy[p]*.18);item.light.setLocalScale(size,size,1);fade(item.light,.25+energy[p]*.5);
     }
     show(item.light,valid);const moved=valid&&dancing&&motion[p].moving;
     if(show(item.strip.entity,moved&&fancy)){
      for(let k=0;k<12;k++){const a=Math.max(0,k-1)*2,b=Math.min(11,k+1)*2,dx=item.path[b]-item.path[a],dy=item.path[b+1]-item.path[a+1],length=Math.hypot(dx,dy)||1,w=(.035+energy[p]*.09)*(1-k/12);item.strip.positions.set([item.path[k*2]-dy/length*w,item.path[k*2+1]+dx/length*w,1.05,item.path[k*2]+dy/length*w,item.path[k*2+1]-dx/length*w,1.05],k*6);}item.strip.commit();
     }
     item.valid=valid;
    }
    if(energy[p]>.74&&!charged[p]){charged[p]=true;if(fancy)sparks.burst(bx,by,.9,COLOURS[p],16,1.5);}if(energy[p]<.3)charged[p]=false;
    const foot=freezePoint(sample.body[27],sample.aspect);if(show(floor[p],present&&!!foot&&dancing&&fancy)){floor[p].setLocalPosition(foot!.x+.3,foot!.y,.5);floor[p].setLocalScale(1.5+energy[p]*1.8,.18,1);fade(floor[p],.07+energy[p]*.17);}
   });
   beams.forEach(({beam,x,p},i)=>{const hand=hands[p*2+i%2],base=(i-1.5)*2.5,target=hand.valid?clamp(hand.x,-7,7):base,aim=base+(target-base)*(.25+energy[p]*.7)+(reduced?0:Math.sin(time*.7+i)*energy[p]*1.4),dx=aim-x,dy=-7.8;beam.setLocalEulerAngles(0,0,Math.atan2(dx,-dy)*180/Math.PI);beam.setLocalScale(.45+energy[p]*2.4,Math.hypot(dx,dy),1);tint(beam,dancing?COLOURS[p]:'#b5e8ff');fade(beam,paused?.015:dancing?.025+energy[p]*.075+((levels[i*3]??0)*.012):.018);show(beam,effects.on&&(!pace.lean||i%2===0));});
   glints.forEach((e,i)=>{if(show(e,fancy&&dancing&&total>.15)){const angle=spin/100+i*Math.PI/3;e.setLocalPosition(bx+Math.cos(angle)*(.8+i%2*.18),by+Math.sin(angle)*.7,1);const s=.4+total*.5;e.setLocalScale(s,s,1);e.setLocalEulerAngles(0,0,time*40);}});
   for(const c of coins){c.life=Math.max(0,c.life-dt);if(show(c.e,!paused&&effects.on&&c.life>0)){const t=1-c.life/.9,k=1-(1-t)**2;c.e.setLocalPosition(c.x+(bx-c.x)*k,c.y+(by-c.y)*k+Math.sin(t*Math.PI)*.5,1.3);c.e.setLocalScale(1+Math.sin(t*Math.PI)*.4,1,1);}}
   if(state.phase!==lastPhase){if(state.phase==='dance'&&fancy&&freezeGlow(state)>0)sparks.burst(bx,by,.9,'#ffdc75',10,1.2);lastPhase=state.phase;}
   sparks.update(dt);simulated.forEach(body=>body.update());
  },
  clear(){hands.forEach(h=>{h.valid=false;h.light.enabled=false;h.strip.entity.enabled=false;});coins.forEach(c=>{c.life=0;c.e.enabled=false;});glints.forEach(e=>e.enabled=false);floor.forEach(e=>e.enabled=false);},
 };
}
