import {node,flat,shapes,type Scene} from './engine.ts';
import {loadCastMesh} from './character-actor.ts';
import {keeperLayout,type KeeperSeat} from './goalie-rules.ts';
export async function goalieStriker(scene:Scene,p:number,n:number,castId?:string){
 let disposed=false;scene.cleanup(()=>{disposed=true;});
 const {id,model}=await loadCastMesh(castId,true);if(disposed){model.destroy();return null;}
 const l=keeperLayout(n,p),scale=n===1?1.5:1.12,root=node(scene.root);root.name=id==='rizzquake'?`goalie-rizzquake-${p}`:`goalie-${id}-${p}`;root.setLocalPosition(l.cx-.18,-3.25,-14.5);root.setLocalScale(scale,scale,scale);root.addChild(model);
 const find=(name:string)=>model.findByName(name)!,spine=find('Spine'),head=find('Head'),pelvis=find('Pelvis'),smile=find('Smile'),eyes=['L','R'].map(s=>find('Eye.'+s));
 const arms=['L','R'].map(s=>[find('UpperArm.'+s),find('LowerArm.'+s)]),thigh=find('Thigh.R'),shin=find('Shin.R'),foot=find('Foot.R'),earring=model.findByName('Earring.L');
 const pelvisBaseY=pelvis.getLocalPosition().y;
 const shadow=node(scene.root,shapes.circle(1,48),flat('#143f2e',{opacity:.18}),[l.cx,-3.19,-14.2]);shadow.setLocalEulerAngles(-90,0,0);shadow.setLocalScale(1.3,.7,1);
 let kick=0,lastTime=0;
 return {model,root,kick(){kick=.6;},update(s:KeeperSeat,t:number,dt:number,motion:boolean){
  kick=Math.max(0,kick-dt);const launch=s.phase==='windup'?Math.max(0,Math.min(1,(s.age-.65)/.2)):0,wind=s.phase==='windup'?Math.min(1,s.age/.65)*(1-launch):0,follow=s.phase==='windup'?launch:kick/.6,save=s.phase==='saved'?Math.max(0,1-s.age):0,celebrate=motion&&s.saves>0&&(t>=60||s.phase==='saved'&&s.streak%5===0)?1:0,miss=s.phase==='miss'?Math.max(0,1-s.age):0;
  lastTime=t;pelvis.setLocalPosition(-wind*.08,pelvisBaseY,0);spine.setLocalEulerAngles(wind*9-follow*8,wind*-8,save*4);head.setLocalEulerAngles(-wind*5+miss*-8,Math.max(-9,Math.min(9,(s.tx-l.cx)*2)),save*-7);smile.setLocalScale(1+miss*.08,1+miss*.25,1);
  if(earring)earring.setLocalEulerAngles(0,0,motion?Math.sin(t*3.1-.6)*(5+celebrate*12):0);
  arms.forEach(([upper,lower],i)=>{upper.setLocalEulerAngles(wind*(i?14:-10),0,(i?-1:1)*(55-save*13+miss*12-celebrate*42));lower.setLocalEulerAngles(0,wind*(i?-16:16),(i?1:-1)*(22+celebrate*55));});
  thigh.setLocalEulerAngles(wind*32-follow*62,0,0);shin.setLocalEulerAngles(-wind*30+follow*20,0,0);foot.setLocalEulerAngles(-follow*10,0,0);
  const blink=motion&&(t+20)%4<.15?.14:1;eyes.forEach(e=>e.setLocalScale(1,blink,1));if(motion)root.setLocalEulerAngles(0,Math.sin(t*.7)*.7,0);
 },state(){return {time:lastTime,mesh:'skinned-3d',character:id,leg:thigh.getLocalEulerAngles().toString(),arm:arms[0][0].getLocalRotation().toString()};}};
}
