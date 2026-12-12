import {Quat, Vec3, type Entity} from 'playcanvas';
import {color, fade, flat, node, shapes, show, type Scene} from './engine.ts';
import {loadCastMesh} from './character-actor.ts';
import {solveArm, type V3} from './jab-kinematics.ts';
import {swayPose} from './sway-performance.ts';

const point = (v:Vec3):V3 => [v.x,v.y,v.z];

export async function freezeSway(scene:Scene, players:number) {
  let disposed=false;
  scene.cleanup(()=>{disposed=true;});
  const {model}=await loadCastMesh('sway',false);
  if(disposed){model.destroy();return null;}

  const x=players===1?5.3:0;
  const y=-3.64;
  const z=.32;
  const scale=players===1?.92:.68;
  const anchor=node(scene.root,undefined,undefined,[x,y,z]);
  anchor.name='freeze-sway';anchor.setLocalScale(scale,scale,scale);anchor.addChild(model);
  const key=node(scene.root,undefined,undefined,[x-.65,y+3.5*scale,z+2.3]);
  key.addComponent('light',{type:'omni',color:color('#ffddc8'),intensity:1.05,range:5.5,castShadows:false});
  const find=(name:string)=>model.findByName(name) as Entity;
  const pelvis=find('Pelvis'),spine=find('Spine'),head=find('Head'),smile=find('Smile'),hoop=find('Earring.L');
  const upperArms=['L','R'].map(side=>find('UpperArm.'+side));
  const forearms=['L','R'].map(side=>find('LowerArm.'+side));
  const brows=['L','R'].map(side=>find('Brow.'+side));
  const eyes=['L','R'].map(side=>find('Eye.'+side));
  const legs=['L','R'].map(side=>{
    const thigh=find('Thigh.'+side),shin=find('Shin.'+side),foot=find('Foot.'+side);
    return {thigh,shin,foot,shinAxis:shin.getLocalPosition().clone().normalize(),footAxis:foot.getLocalPosition().clone().normalize(),
      thighLength:shin.getLocalPosition().length()*scale,shinLength:foot.getLocalPosition().length()*scale,ankle:foot.getPosition().y};
  });
  const accentBrow=brows[1].getLocalPosition().clone();
  const shadow=node(scene.root,shapes.circle(.86,32),flat('#19102B',{opacity:.33}),[x,y,z-.03]);
  shadow.name='freeze-sway-shadow';
  shadow.setLocalScale(scale,.23*scale,1);
  const ring=node(scene.root,shapes.ring(.75,.82,40),flat('#F6A797',{opacity:0}),[x,y+.035,z+.9]);
  const rim=node(scene.root,shapes.ring(.88,.91,40),flat('#D7AAFA',{opacity:0}),[x,y+.035,z+.89]);
  ring.enabled=false;rim.enabled=false;
  const from=new Vec3(),to=new Vec3(),q=new Quat(),shoe=new Quat();
  let lastPose=swayPose({phase:'countdown',elapsed:0,danceTime:0,bpm:126,motion:false,earned:false,musicOn:false});
  let rewardCount=0;

  const aim=(bone:Entity,axis:Vec3,a:V3,b:V3)=>{
    from.copy(axis);to.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    bone.setRotation(q.setFromDirections(from,to));
  };

  return {
    afterbeat(){rewardCount++;},
    update(frame:Parameters<typeof swayPose>[0], rewardAge:number, flair:boolean) {
      const pose=lastPose=swayPose(frame);
      pelvis.setLocalPosition(...pose.hip);pelvis.setLocalEulerAngles(0,pose.yaw,0);
      spine.setLocalEulerAngles(0,pose.glance*.30,pose.sway);
      head.setLocalEulerAngles(0,pose.glance,pose.head);
      smile.setLocalScale(1+pose.smile*.12,1+pose.smile*.25,1);
      brows[1].setLocalPosition(accentBrow.x,accentBrow.y+pose.smile*.09,accentBrow.z);
      const cheek=frame.phase==='countdown'?Math.min(.28,pose.smile):0;
      eyes[0].setLocalScale(1,1-cheek,1);
      eyes[1].setLocalScale(1,1+pose.smile*.08,1);
      hoop.setLocalEulerAngles(0,0,pose.hoop);
      upperArms.forEach((bone,i)=>bone.setLocalEulerAngles(0,i===0?12:-12,pose.arms[i]));
      forearms.forEach((bone,i)=>bone.setLocalEulerAngles(0,i===0?-15:15,pose.elbows[i]));
      legs.forEach(({thigh,shin,foot,shinAxis,footAxis,thighLength,shinLength,ankle},i)=>{
        const [dx,lift,dz]=pose.feet[i];
        const start=point(thigh.getPosition());
        const end:V3=[x+dx*scale,ankle+lift*scale,z+dz*scale];
        const solved=solveArm(start,end,thighLength,shinLength,i===0?-1:1,[0,0,1]);
        aim(thigh,shinAxis,start,solved.elbow);aim(shin,footAxis,solved.elbow,solved.hand);
        foot.setRotation(shoe.setFromEulerAngles(lift*24,pose.yaw*.35,0));
      });
      const active=flair&&rewardAge>=0&&rewardAge<.75;
      if(show(ring,active)&&show(rim,active)){
        const t=rewardAge/.75,size=scale*(frame.motion?1+t*.53:1.15);
        ring.setLocalScale(size,.2*size,1);rim.setLocalScale(size,.2*size,1);
        fade(ring,(1-t)*.66);fade(rim,(1-t)*.44);
      }else rim.enabled=false;
    },
    clear(){ring.enabled=false;rim.enabled=false;},
    snapshot(){return {character:'sway',rewardCount,pose:lastPose,feet:legs.map(leg=>point(leg.foot.getPosition())),floor:y,ring:ring.enabled};},
  };
}

