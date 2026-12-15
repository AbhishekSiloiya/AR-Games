import {shapeSeat,stepShape,type ShapePhase,type ShapeSeat} from './shapeup-rules.ts';
import {shapeUpRules,type ShapeUpDifficulty} from './shapeup-settings.ts';

export type PoseCategory='animal'|'plant'|'object';
export type PoseReference={emoji:string;category:PoseCategory;cue:string};

const D=Math.PI/180,LEGS=[-95,-90,-85,-90];
export const SHAPE_POSES:[string,number[]][]=([
 ['Eagle Soar',[180,180,0,0,...LEGS]],['Oak Tree',[135,135,45,45,...LEGS]],
 ['Gold Trophy',[180,90,0,90,...LEGS]],['Space Rocket',[100,95,80,85,...LEGS]],
 ['Leaning Palm',[100,95,0,0,...LEGS]],['Corner Flag',[180,180,80,85,...LEGS]],
 ['Starfish',[150,150,30,30,-120,-115,-60,-65]],['Paper Plane',[135,135,-45,-45,...LEGS]],
] as [string,number[]][]).map(([name,pose])=>[name,pose.map(a=>a*D)]);
export type ShapePose=[string,number[]];
const pose=(name:string,angles:number[]):ShapePose=>[name,angles.map(a=>a*D)];
const straight=[-95,-90,-85,-90],wide=[-115,-105,-65,-75];
const SHAPE_STAGES=[
 {name:'Find your flow',focus:'Backyard zoo & sunny objects · wide clear shapes',poses:SHAPE_POSES},
 {name:'Bend the beat',focus:'Creatures & plants · bend elbows into character',poses:[
  pose('Saguaro Cactus',[165,90,15,90,...straight]),pose('Snapper Turtle',[225,35,-45,145,...straight]),
  pose('T-Rex Claws',[140,145,-25,85,...straight]),pose('Boxing Glove',[205,95,45,35,...straight]),
  pose('Cheeky Crab',[215,95,-35,85,...straight]),pose('Double Tulip',[175,105,5,75,...straight]),
  pose('Giraffe Neck',[115,100,0,95,...straight]),pose('Sunflower',[140,85,40,95,...straight])]},
 {name:'Break the symmetry',focus:'Wild zoo & quirky objects · mix both sides',poses:[
  pose('Flamingo Wing',[130,110,-25,-15,...wide]),pose('Grand Piano',[205,195,50,70,...wide]),
  pose('Teapot Spout',[145,145,25,165,...wide]),pose('Toucan Beak',[155,15,35,35,...wide]),
  pose('Watering Can',[145,130,-20,-10,...wide]),pose('Sailing Yacht',[190,185,65,90,...wide]),
  pose('Electric Guitar',[130,80,65,105,...wide]),pose('Toy Robot',[160,100,25,55,...wide])]},
 {name:'Shift your stance',focus:'Action animals & gear · widen the base',poses:[
  pose('Surfboard Ride',[155,135,10,25,-120,-90,-70,-90]),pose('Swan Dive',[175,160,40,70,-110,-90,-60,-90]),
  pose('Crane Bird',[150,105,30,75,-125,-95,-55,-85]),pose('Archery Bow',[180,180,10,165,-120,-95,-70,-90]),
  pose('Frog Hop',[170,15,-5,0,-110,-90,-60,-85]),pose('Praying Mantis',[150,55,25,70,-120,-90,-60,-90]),
  pose('Goalkeeper',[165,90,15,10,-125,-95,-70,-85]),pose('Giant Lobster',[165,170,15,90,-110,-95,-55,-85])]},
 {name:'Own the pose',focus:'Showstoppers · wild fauna, flora & relics',poses:[
  pose('Crown Jewel',[135,75,60,110,-120,-90,-65,-90]),pose('Peacock Fan',[165,155,0,30,-125,-95,-75,-90]),
  pose('Kangaroo Hop',[145,105,15,85,-105,-90,-55,-85]),pose('Venus Flytrap',[130,150,-15,40,-120,-90,-60,-90]),
  pose('Scorpion Tail',[195,145,50,80,-115,-95,-55,-85]),pose('Windmill Blade',[125,90,10,-10,-125,-90,-70,-90]),
  pose('Trident Spear',[170,190,55,90,-110,-90,-55,-90]),pose('Lion Roar',[155,95,25,85,-125,-90,-55,-90])]}
];

export const SHAPE_REFERENCES:Record<string,PoseReference>={
 'Eagle Soar':{emoji:'🦅',category:'animal',cue:'Spread both wings straight out wide'},
 'Oak Tree':{emoji:'🌳',category:'plant',cue:'Reach tall branches overhead into a wide Y'},
 'Gold Trophy':{emoji:'🏆',category:'object',cue:'Bend elbows straight up like twin cup handles'},
 'Space Rocket':{emoji:'🚀',category:'object',cue:'Stretch both arms high to a narrow tip'},
 'Leaning Palm':{emoji:'🌴',category:'plant',cue:'One frond high toward sun, one stretched flat'},
 'Corner Flag':{emoji:'🚩',category:'object',cue:'Left arm stretched flat, right waving tall'},
 'Starfish':{emoji:'⭐',category:'animal',cue:'Open wide arms & wide legs like a sea star'},
 'Paper Plane':{emoji:'✈️',category:'object',cue:'Angle both swept wings sharply downward'},
 'Saguaro Cactus':{emoji:'🌵',category:'plant',cue:'Hold right cactus elbow up, left out low'},
 'Snapper Turtle':{emoji:'🐢',category:'animal',cue:'Tuck elbows across to guard your shell'},
 'T-Rex Claws':{emoji:'🦖',category:'animal',cue:'Bend left claw down, snap right claw high'},
 'Boxing Glove':{emoji:'🥊',category:'object',cue:'Extend left glove long, keep right near chin'},
 'Cheeky Crab':{emoji:'🦀',category:'animal',cue:'Pinch elbows bent like snapping crab claws'},
 'Double Tulip':{emoji:'🌷',category:'plant',cue:'Cup arms upward like blooming petals'},
 'Giraffe Neck':{emoji:'🦒',category:'animal',cue:'Stretch left neck tall, bend right jaw arm'},
 'Sunflower':{emoji:'🌻',category:'plant',cue:'Curve wide arms upward around a sunny bloom'},
 'Flamingo Wing':{emoji:'🦩',category:'animal',cue:'Lift curved left wing, sweep right wing wide'},
 'Grand Piano':{emoji:'🎹',category:'object',cue:'Hold arms poised out wide over the keys'},
 'Teapot Spout':{emoji:'☕',category:'object',cue:'Curve left handle high, tip right pouring spout'},
 'Toucan Beak':{emoji:'🦜',category:'animal',cue:'Sweep left wing angled high, fold right flat'},
 'Watering Can':{emoji:'🪴',category:'plant',cue:'Lift top handle up, tilt watering spout down'},
 'Sailing Yacht':{emoji:'⛵',category:'object',cue:'Hoist left boom straight, lift right tall mast'},
 'Electric Guitar':{emoji:'🎸',category:'object',cue:'Left hand on fretboard, right arm strumming'},
 'Toy Robot':{emoji:'🤖',category:'object',cue:'Snap mechanical arms into crisp bends'},
 'Surfboard Ride':{emoji:'🏄',category:'object',cue:'Widen surf knees and balance arms across deck'},
 'Swan Dive':{emoji:'🦢',category:'animal',cue:'Sweep long wings cleanly over a bent stance'},
 'Crane Bird':{emoji:'🪶',category:'animal',cue:'Open wide crane feathers over bent knees'},
 'Archery Bow':{emoji:'🏹',category:'object',cue:'Draw string back across shoulder, hold stance'},
 'Frog Hop':{emoji:'🐸',category:'animal',cue:'Open knees wide and spring arms ready to leap'},
 'Praying Mantis':{emoji:'🦗',category:'animal',cue:'Fold forelimbs sharply above wide foot stance'},
 'Goalkeeper':{emoji:'🧤',category:'object',cue:'Reach wide left and crouch low for the save'},
 'Giant Lobster':{emoji:'🦞',category:'animal',cue:'Lift big lobster claws above a heavy stance'},
 'Crown Jewel':{emoji:'👑',category:'object',cue:'Frame both bent arms overhead like a crown'},
 'Peacock Fan':{emoji:'🦚',category:'animal',cue:'Spread tall left feathers & wide tail stance'},
 'Kangaroo Hop':{emoji:'🦘',category:'animal',cue:'Tuck paws close while knees spring sideways'},
 'Venus Flytrap':{emoji:'🌿',category:'plant',cue:'Spread wide snapping leaf jaws left & right'},
 'Scorpion Tail':{emoji:'🦂',category:'animal',cue:'Arch high stinger tail above a wide pincer'},
 'Windmill Blade':{emoji:'🎡',category:'object',cue:'Angle opposite blades diagonally at full span'},
 'Trident Spear':{emoji:'🔱',category:'object',cue:'Hoist right sea trident high with wide base'},
 'Lion Roar':{emoji:'🦁',category:'animal',cue:'Frame fierce lion mane with a wide roar stance'},
};

export function shapePoseMeta(name:string):PoseReference{
 return SHAPE_REFERENCES[name]??{emoji:'✨',category:'object',cue:'Match the coach and fill your outline'};
}

export function shapeStage(stage:number){return SHAPE_STAGES[Math.max(0,Math.min(4,Math.round(stage)-1))]??SHAPE_STAGES[0];}
export const SHAPE_STAND=[-100,-95,-80,-85,...LEGS].map(a=>a*D);
export type ShapeSample={quality:number;valid:boolean;aligned:boolean};
export type ShapeQuest={stage:number;n:number;time:number;phase:ShapePhase;index:number;remaining:number;phaseAt:number;matchSeconds:number;resultSeconds:number;restSeconds:number;stageName:string;focus:string;poses:ShapePose[];seats:ShapeSeat[];held:number[];quality:number[];done:boolean;serial:number;difficulty:ShapeUpDifficulty;armTolDeg:number;legTolDeg:number;lockHold:number;minQuality:number;showGuides:boolean;duelSpeedRace:boolean;duelFirstSeat:number;duelBonus:number[];hurryTriggered:boolean};

export function newShapeQuest(stage:number,n:number,opts:{difficulty?:ShapeUpDifficulty;duelSpeedRace?:boolean}={}):ShapeQuest{
 const content=shapeStage(stage),difficulty=opts.difficulty??'sport',rules=shapeUpRules(difficulty);
 const matchSeconds=Math.max(4.4,7.5/(1+(stage-1)*.14)*rules.timeScale);
 return {stage,n,time:-3,phase:'countdown',index:0,remaining:3,phaseAt:0,matchSeconds,resultSeconds:stage<=2?.8:.7,restSeconds:stage<=2?.45:.35,stageName:content.name,focus:content.focus,poses:content.poses,seats:Array.from({length:n},()=>({...shapeSeat(),index:0})),held:Array(n).fill(0),quality:Array(n).fill(0),done:false,serial:0,difficulty,armTolDeg:rules.armTolDeg,legTolDeg:rules.legTolDeg,lockHold:rules.lockHold,minQuality:rules.minQuality,showGuides:rules.showGuides,duelSpeedRace:n===2&&!!opts.duelSpeedRace,duelFirstSeat:-1,duelBonus:Array(n).fill(0),hurryTriggered:false};
}

export function resetShapeHold(g:ShapeQuest){g.held.fill(0);}
export function stepShapeQuest(g:ShapeQuest,rawDt:number,t:number,samples:ShapeSample[]){
 if(g.done)return;const gap=t-g.time;g.time=t;if(t<0){g.remaining=-t;return;}
 if(gap>.15)resetShapeHold(g);
 const dt=Math.max(0,Math.min(.1,rawDt));
 if(g.phase==='countdown'){g.phase='match';g.phaseAt=0;}
 if(g.phase==='result'&&t-g.phaseAt>=g.resultSeconds){if(g.index===g.poses.length-1){g.phase='done';g.done=true;g.remaining=0;return;}g.phase='rest';g.phaseAt+=g.resultSeconds;}
 if(g.phase==='rest'&&t-g.phaseAt>=g.restSeconds){g.phase='match';g.phaseAt+=g.restSeconds;g.index++;resetShapeHold(g);g.duelFirstSeat=-1;g.hurryTriggered=false;g.seats=g.seats.map(s=>stepShape(s,g.index,'match',0,false,t,g.matchSeconds).state);}
 g.remaining=Math.max(0,(g.phase==='match'?g.matchSeconds:g.phase==='result'?g.resultSeconds:g.restSeconds)-(t-g.phaseAt));
 if(g.phase!=='match')return;
 g.seats.forEach((seat,p)=>{
  if(seat.judged)return;const s=samples[p],valid=!!s?.valid,quality=valid&&Number.isFinite(s.quality)?Math.max(0,Math.min(100,s.quality)):0;g.quality[p]=quality;
  g.held[p]=valid&&s.aligned&&quality>=g.minQuality?g.held[p]+dt:0;
  if(g.held[p]+1e-7>=g.lockHold){
   const earned={...seat,locked:true,best:quality};g.seats[p]=stepShape(earned,g.index,'result',quality,true,t,0).state;g.serial++;
   if(g.duelSpeedRace&&g.duelFirstSeat<0&&!g.seats.every(q=>q.judged)){
    g.duelFirstSeat=p;g.duelBonus[p]+=25;
    if(g.remaining>2.8){g.phaseAt=t-(g.matchSeconds-2.8);g.remaining=2.8;g.hurryTriggered=true;}
   }
  }
  else if(g.remaining<=0){const attempt={...seat,best:quality};g.seats[p]=stepShape(attempt,g.index,'result',quality,valid,t,0).state;}
 });
 if(g.seats.every(s=>s.judged)){g.phase='result';g.phaseAt=t;g.remaining=g.resultSeconds;}
}
export function shapeGuidance(mine:number[],target:number[],armTolDeg=35,legTolDeg=40){
 const errors=target.map((a,i)=>Number.isFinite(mine[i])?Math.abs(Math.atan2(Math.sin(mine[i]-a),Math.cos(mine[i]-a)))/D:180);
 const groups=[Math.max(...errors.slice(0,2)),Math.max(...errors.slice(2,4)),Math.max(...errors.slice(4))];
 const matched=groups.map((e,i)=>e<=(i===2?legTolDeg:armTolDeg));const weighted=errors.reduce((a,e,i)=>a+e*(i<4?2:1),0)/12;
 const worst=groups.indexOf(Math.max(...groups));
 return {quality:Math.round(Math.max(0,Math.min(100,(50-weighted)*2.5))),groups:matched,aligned:matched.every(Boolean),hint:matched.every(Boolean)?'Hold it…':['Match the arm on the left','Match the arm on the right','Match your legs'][worst]};
}
export const shapeDirections=(angles:number[])=>angles.map(a=>[Math.cos(a),Math.sin(a),0] as [number,number,number]);
