import {Quat,Vec3} from 'playcanvas';
import {node,flat,shapes,show,fade,type Scene} from './engine.ts';
import {loadCastMesh} from './character-actor.ts';
import {stylePowerColors} from './character-registry.ts';
import {SHAPE_STAND,shapeDirections} from './shape-quest.ts';
export async function shapeCoach(scene:Scene,castId?:string){
 let disposed=false;scene.cleanup(()=>{disposed=true;});
 const {id,model}=await loadCastMesh(castId,false);if(disposed){model.destroy();return null;}
 const root=node(scene.root);root.name=id==='rizzquake'?'shape-rizzquake':`shape-${id}`;root.setLocalPosition(5.55,-3.05,0);root.setLocalScale(1.12,1.12,1.12);root.addChild(model);
 const find=(s:string)=>model.findByName(s),bones=['UpperArm.L','LowerArm.L','UpperArm.R','LowerArm.R','Thigh.L','Shin.L','Thigh.R','Shin.R'].map(s=>find(s)!),feet=['L','R'].map(s=>find('Foot.'+s)!),head=find('Head'),smile=find('Smile'),eyes=['L','R'].map(s=>find('Eye.'+s)),earring=find('Earring.L');
 const shadow=node(scene.root,shapes.circle(1,48),flat('#101d19',{opacity:.28}),[5.55,-3.12,-.2]);shadow.setLocalScale(1.6,.19,1);
 const palette=stylePowerColors(id),rewardRing=node(scene.root,shapes.ring(1.15,1.2,64),flat(palette.primary,{opacity:0}),[5.55,-3.11,.05]);
 const motes=Array.from({length:10},(_,i)=>node(scene.root,shapes.circle(.028+(i%3)*.012,12),flat(i%2?palette.primary:palette.secondary,{opacity:0})));
 const from=new Vec3(),to=new Vec3(),q=new Quat(),current=[...SHAPE_STAND];let serial=0,cheer=0,last=0;
 return {model,root,update(pose:number[],dt:number,t:number,reward:number,motion:boolean){
  if(reward>serial){cheer=1.2;serial=reward;}cheer=Math.max(0,cheer-dt);last=t;
  pose.forEach((a,i)=>current[i]+=Math.atan2(Math.sin(a-current[i]),Math.cos(a-current[i]))*(motion?1-Math.exp(-dt*12):1));
  const dirs=shapeDirections(current);root.setLocalPosition(5.55,-3.05,0);
  bones.forEach((bone,i)=>{from.set(...(i<4?[i<2?-1:1,0,0]:[0,-1,0]) as [number,number,number]);to.set(...dirs[i]);bone.setRotation(q.setFromDirections(from,to));});feet.forEach(f=>f.setRotation(Quat.IDENTITY));
  const bottom=Math.min(...feet.map(f=>f.getPosition().y));root.setLocalPosition(5.55,-3.05+(-3.05-bottom),0);
  const k=cheer/1.2;rewardRing.setLocalScale(1.1+(1-k)*.5,.16+(1-k)*.08,1);fade(rewardRing,motion?k*.75:0);motes.forEach((e,i)=>{if(show(e,motion&&cheer>0)){const a=i/10*Math.PI*2;e.setLocalPosition(5.55+Math.cos(a)*(1.25+(1-k)*.6),-2.85+(1-k)*1.5+Math.sin(a)*.3,.1);fade(e,k*.85);}});if(head)head.setLocalEulerAngles(0,0,motion?k*Math.sin(t*10)*5:0);if(smile)smile.setLocalScale(1+k*.1,1+k*.25,1);eyes.forEach(e=>{if(e)e.setLocalScale(1,motion&&(t+20)%4<.13?.15:1,1);});
  if(earring)earring.setLocalEulerAngles(0,0,motion?Math.sin(t*3.1-.6)*(6+k*14):0);
 },state(){return {character:id,mesh:'skinned-3d',serial,time:last,angles:[...current],bones:bones.map(b=>b.getRotation().toString())};}};
}