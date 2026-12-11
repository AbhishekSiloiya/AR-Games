import {Quat,Vec3,type StandardMaterial} from 'playcanvas';
import {node,shapes,lit,flat,type Scene} from './engine.ts';
import {loadCastMesh} from './character-actor.ts';
import {solveArm,type V3} from './jab-kinematics.ts';
import {jabSpace,JAB_HOME,JAB_OUTER} from './jab-presentation.ts';

export type MittTarget={x:number;y:number;z:number;active:boolean;hand:0|1};
export async function jabActor(scene:Scene,seat=0,n=1,castId?:string){
 let disposed=false;scene.cleanup(()=>{disposed=true;});
 const {id,model}=await loadCastMesh(castId,true);
 if(disposed){model.destroy();return null;}
 const holder=node(scene.root);holder.name=id==='rizzquake'?`jab-rizzquake-${seat}`:`jab-${id}-${seat}`;
 const scale=n===1?1.48:1.34,cx=n===1?0:seat===0?-4:4,depth=n===1?-1.25:-1.0;
 holder.setLocalPosition(cx,-3.55,depth);holder.setLocalScale(scale,scale,scale);holder.addChild(model);
 const bones=(side:string)=>['UpperArm.','LowerArm.','Hand.'].map(name=>model.findByName(name+side)!);
 const arms=[bones('L'),bones('R')],spine=model.findByName('Spine')!,head=model.findByName('Head')!;
 const faceEyes=['L','R'].map(side=>model.findByName('Eye.'+side)!),brows=['L','R'].map(side=>model.findByName('Brow.'+side)!),smile=model.findByName('Smile')!;
 const footL=model.findByName('Foot.L')!,footR=model.findByName('Foot.R')!;
 const legs=['L','R'].map(side=>['Thigh.','Shin.','Foot.'].map(name=>model.findByName(name+side)!));
 const planted=[footL,footR].map(foot=>{const p=foot.getPosition();return [p.x,p.y,p.z] as V3;}),pelvis=model.findByName('Pelvis')!;
 const earring=model.findByName('Earring.L');
 // Read bind-pose bone offsets from the actual GLB skeleton (Rizzquake vs Kip vs Sway proportions).
 const pelvisBaseY=pelvis.getLocalPosition().y,spineBaseY=spine.getLocalPosition().y;
 const legUpperLen=Math.abs(legs[0][1].getLocalPosition().y)*scale;
 const shinVec=legs[0][2].getLocalPosition();
 const shinNorm=[shinVec.x,shinVec.y,shinVec.z] as const;
 const legLowerLen=Math.hypot(shinVec.x,shinVec.y,shinVec.z)*scale;
 const armUpperLen=Math.abs(arms[0][1].getLocalPosition().x)*scale;
 const armLowerLen=Math.abs(arms[0][2].getLocalPosition().x)*scale;
 const ball=shapes.sphere(1,32),disc=shapes.circle(1,48);
 const trim=lit('#24393d'),ivory=lit('#fff4dd'),tones=[lit('#ee795f'),lit('#368f95')],shadow=flat('#142d30',{opacity:.12});
 const mitts=arms.map((_,side)=>{
  const root=node(scene.root);root.name=`jab-mitt-${seat}-${side}`;
  const part=(look:StandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{const e=node(root,ball,look,[x,y,z]);e.setLocalScale(sx,sy,sz);return e;};
  part(trim,0,0,-.10,.66,.79,.23);const face=part(tones[side],0,0,.04,.59,.71,.17);
  const ring=node(root,shapes.ring(.31,.34,48),ivory,[0,0,.213]);ring.setLocalScale(.95,1.2,1);
  const stamp=node(root,disc,ivory,[0,0,.216]);stamp.setLocalScale(.07,.07,1);
  const size=jabSpace(n).padScale;root.setLocalScale(size,size,1);
  return {root,face,ring,stamp,impact:0};
 });
 const contact=node(scene.root,disc,shadow,[cx,-3.535,depth+.25]);contact.setLocalEulerAngles(-90,0,0);contact.setLocalScale(1.22,.58,1);
 const scratchA=new Vec3(),scratchB=new Vec3(),quat=new Quat();
 let lastTime=0;
 const neutral=():MittTarget[]=>[0,1].map(side=>({x:cx+(side?JAB_HOME:-JAB_HOME)*(n===1?1:.78),y:.55,z:-.15,active:false,hand:side as 0|1}));
 let positions=neutral();
 return {
  holder,model,mitts,scale,cx,
  hit(side:number,speed=8){mitts[side].impact=Math.min(1,.7+speed/60);},
  update(t:number,dt:number,targets:MittTarget[]=neutral(),celebrate=0,duck=0,secondary=true){
   lastTime=t;const breathing=secondary?Math.sin(t*2.6):0;
   // Reach from the upper body with feet planted, rather than stretching arm bones.
   const k=n===1?1:.78;
   const reaching=targets.reduce((best,target)=>{
    const amount=Math.max(0,Math.min(1,(Math.abs(target.x-cx)/k-JAB_HOME)/(JAB_OUTER-JAB_HOME)));
    return amount>Math.abs(best)?Math.sign(target.x-cx)*amount:best;
   },0);
   spine.setLocalPosition(reaching*.36,spineBaseY,0);
   spine.setLocalEulerAngles(-2+breathing*.45-duck*8,0,secondary?celebrate*Math.sin(t*15)*2:0);
   head.setLocalEulerAngles(-1+breathing*.35,secondary?Math.sin(t*1.3)*1.2:0,secondary?celebrate*Math.sin(t*13)*5:0);
   if(earring)earring.setLocalEulerAngles(0,0,secondary?Math.sin(t*3.1-.6)*(5+celebrate*12):0);
   const blinkAt=(t+12)%4,blink=secondary&&blinkAt<.22?Math.sin(blinkAt/.22*Math.PI):0;
   faceEyes.forEach(eye=>eye.setLocalScale(1,1-blink*.96,1));brows.forEach((brow,side)=>brow.setLocalEulerAngles(0,0,(side===0?-1:1)*(celebrate?7:2)));
   smile.setLocalScale(1+celebrate*.12,1+celebrate*.28,1);
   pelvis.setLocalPosition(0,pelvisBaseY-duck*.24,0);
   legs.forEach(([thigh,shin,foot],side)=>{
    const hip=thigh.getPosition(),solved=solveArm([hip.x,hip.y,hip.z],planted[side],legUpperLen,legLowerLen,0,[0,0,1]);
    scratchA.set(0,-1,0);scratchB.set(solved.elbow[0]-hip.x,solved.elbow[1]-hip.y,solved.elbow[2]-hip.z).normalize();thigh.setRotation(quat.setFromDirections(scratchA,scratchB));
    scratchA.set(shinNorm[0],shinNorm[1],shinNorm[2]).normalize();scratchB.set(solved.hand[0]-solved.elbow[0],solved.hand[1]-solved.elbow[1],solved.hand[2]-solved.elbow[2]).normalize();shin.setRotation(quat.setFromDirections(scratchA,scratchB));foot.setRotation(Quat.IDENTITY);
   });
   positions=targets.map((target,side)=>{
    const m=mitts[side];m.impact=Math.max(0,m.impact-dt*5);
    const [upper,lower,hand]=arms[side],sign=side===0?-1:1;
    const flourish=secondary&&celebrate?Math.sin(t*11+side*.8)*.085:0;
    const shoulder=upper.getPosition();const targetV:V3=[target.x+flourish,target.y+Math.abs(flourish)*1.6,target.z-m.impact*.36];
    const solved=solveArm([shoulder.x,shoulder.y,shoulder.z],targetV,armUpperLen,armLowerLen,sign);
    scratchA.set(sign,0,0);scratchB.set(solved.elbow[0]-shoulder.x,solved.elbow[1]-shoulder.y,solved.elbow[2]-shoulder.z).normalize();
    upper.setRotation(quat.setFromDirections(scratchA,scratchB));
    scratchB.set(solved.hand[0]-solved.elbow[0],solved.hand[1]-solved.elbow[1],solved.hand[2]-solved.elbow[2]).normalize();lower.setRotation(quat.setFromDirections(scratchA,scratchB));
    hand.setRotation(Quat.IDENTITY);
    m.root.setPosition(solved.hand[0],solved.hand[1],solved.hand[2]+.4);m.root.setLocalEulerAngles(-m.impact*8,side===0?-5:5,(side===0?-1:1)*(target.active?-8:8));
    m.face.setLocalScale(.59+m.impact*.08,.71+m.impact*.04,.17-m.impact*.10);
    m.ring.enabled=target.active;m.face.setLocalPosition(0,0,.04-m.impact*.065);
    m.ring.setLocalPosition(0,0,.213-m.impact*.165);m.stamp.setLocalPosition(0,0,.216-m.impact*.165);
    m.ring.setLocalScale(.95*(1+m.impact*.08),1.2*(1+m.impact*.05),1);
    return {...target,x:solved.hand[0],y:solved.hand[1],z:solved.hand[2]};
   });
   return positions;
  },
  state(){return {time:lastTime,mesh:'skinned-3d',character:id,mitts:positions,head:head.getLocalEulerAngles().toString(),leftArm:arms[0][0].getLocalRotation().toString(),rightArm:arms[1][0].getLocalRotation().toString(),feet:[footL,footR].map(foot=>{const p=foot.getPosition();return [p.x,p.y,p.z];})};},
 };
}
