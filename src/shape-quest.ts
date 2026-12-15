import {shapeSeat,stepShape,type ShapePhase,type ShapeSeat} from './shapeup-rules.ts';
const D=Math.PI/180,LEGS=[-95,-90,-85,-90];
export const SHAPE_POSES:[string,number[]][]=([
 ['T-Pose Wings',[180,180,0,0,...LEGS]],['Touchdown!',[135,135,45,45,...LEGS]],
 ['Strongman Flex',[180,90,0,90,...LEGS]],['Reach Skyward',[100,95,80,85,...LEGS]],
 ['Left Wing High',[100,95,0,0,...LEGS]],['Right Wing High',[180,180,80,85,...LEGS]],
 ['Super Star',[150,150,30,30,-120,-115,-60,-65]],['Power X',[135,135,-45,-45,...LEGS]],
] as [string,number[]][]).map(([name,pose])=>[name,pose.map(a=>a*D)]);
export type ShapePose=[string,number[]];
const pose=(name:string,angles:number[]):ShapePose=>[name,angles.map(a=>a*D)];
const straight=[-95,-90,-85,-90],wide=[-115,-105,-65,-75];
const SHAPE_STAGES=[
 {name:'Find your flow',focus:'Arcade classics · big easy shapes',poses:SHAPE_POSES},
 {name:'Bend the beat',focus:'Hero stances · flex those elbows',poses:[
  pose('Flex & Frame',[165,90,15,90,...straight]),pose('Shield Cross',[225,35,-45,145,...straight]),
  pose('Left Uppercut',[140,145,-25,85,...straight]),pose('Right Uppercut',[205,95,45,35,...straight]),
  pose('Boxer Guard',[215,95,-35,85,...straight]),pose('Champion Brackets',[175,105,5,75,...straight]),
  pose('Bow & Arrow',[115,100,0,95,...straight]),pose('Victory Frame',[140,85,40,95,...straight])]},
 {name:'Break the symmetry',focus:'Dance groove · remix both arms',poses:[
  pose('Disco Point Left',[130,110,-25,-15,...wide]),pose('Disco Point Right',[205,195,50,70,...wide]),
  pose('Dab Left',[145,145,25,165,...wide]),pose('Dab Right',[155,15,35,35,...wide]),
  pose('Airplane Left',[145,130,-20,-10,...wide]),pose('Airplane Right',[190,185,65,90,...wide]),
  pose('Rockstar V',[130,80,65,105,...wide]),pose('Robot Switch',[160,100,25,55,...wide])]},
 {name:'Shift your stance',focus:'Sport & martial · widen the base',poses:[
  pose('Surfer Left',[155,135,10,25,-120,-90,-70,-90]),pose('Surfer Right',[175,160,40,70,-110,-90,-60,-90]),
  pose('Crane Wings',[150,105,30,75,-125,-95,-55,-85]),pose('Archer Aim Left',[180,180,10,165,-120,-95,-70,-90]),
  pose('Archer Aim Right',[170,15,-5,0,-110,-90,-60,-85]),pose('Karate Chop',[150,55,25,70,-120,-90,-60,-90]),
  pose('Goalie Reach L',[165,90,15,10,-125,-95,-70,-85]),pose('Goalie Reach R',[165,170,15,90,-110,-95,-55,-85])]},
 {name:'Own the pose',focus:'Mascot finale · pro combos',poses:[
  pose('Crown Salute',[135,75,60,110,-120,-90,-65,-90]),pose('Kip Dash Left',[165,155,0,30,-125,-95,-75,-90]),
  pose('Kip Dash Right',[145,105,15,85,-105,-90,-55,-85]),pose('Ninja Guard',[130,150,-15,40,-120,-90,-60,-90]),
  pose('Sway Encore',[195,145,50,80,-115,-95,-55,-85]),pose('Thunder Bolt L',[125,90,10,-10,-125,-90,-70,-90]),
  pose('Thunder Bolt R',[170,190,55,90,-110,-90,-55,-90]),pose('Rizzquake Stomp',[155,95,25,85,-125,-90,-55,-90])]}
];
export function shapeStage(stage:number){return SHAPE_STAGES[Math.max(0,Math.min(4,Math.round(stage)-1))]??SHAPE_STAGES[0];}
export const SHAPE_STAND=[-100,-95,-80,-85,...LEGS].map(a=>a*D);
export type ShapeSample={quality:number;valid:boolean;aligned:boolean};
export type ShapeQuest={stage:number;n:number;time:number;phase:ShapePhase;index:number;remaining:number;phaseAt:number;matchSeconds:number;resultSeconds:number;restSeconds:number;stageName:string;focus:string;poses:ShapePose[];seats:ShapeSeat[];held:number[];quality:number[];done:boolean;serial:number};
export function newShapeQuest(stage:number,n:number):ShapeQuest{const content=shapeStage(stage);return {stage,n,time:-3,phase:'countdown',index:0,remaining:3,phaseAt:0,matchSeconds:Math.max(5.4,7.5/(1+(stage-1)*.14)),resultSeconds:stage<=2?.8:.7,restSeconds:stage<=2?.45:.35,stageName:content.name,focus:content.focus,poses:content.poses,seats:Array.from({length:n},()=>({...shapeSeat(),index:0})),held:Array(n).fill(0),quality:Array(n).fill(0),done:false,serial:0};}
export function resetShapeHold(g:ShapeQuest){g.held.fill(0);}
export function stepShapeQuest(g:ShapeQuest,rawDt:number,t:number,samples:ShapeSample[]){
 if(g.done)return;const gap=t-g.time;g.time=t;if(t<0){g.remaining=-t;return;}
 if(gap>.15)resetShapeHold(g);
 const dt=Math.max(0,Math.min(.1,rawDt));
 if(g.phase==='countdown'){g.phase='match';g.phaseAt=0;}
 if(g.phase==='result'&&t-g.phaseAt>=g.resultSeconds){if(g.index===g.poses.length-1){g.phase='done';g.done=true;g.remaining=0;return;}g.phase='rest';g.phaseAt+=g.resultSeconds;}
 if(g.phase==='rest'&&t-g.phaseAt>=g.restSeconds){g.phase='match';g.phaseAt+=g.restSeconds;g.index++;resetShapeHold(g);g.seats=g.seats.map(s=>stepShape(s,g.index,'match',0,false,t,g.matchSeconds).state);}
 g.remaining=Math.max(0,(g.phase==='match'?g.matchSeconds:g.phase==='result'?g.resultSeconds:g.restSeconds)-(t-g.phaseAt));
 if(g.phase!=='match')return;
 g.seats.forEach((seat,p)=>{
  if(seat.judged)return;const s=samples[p],valid=!!s?.valid,quality=valid&&Number.isFinite(s.quality)?Math.max(0,Math.min(100,s.quality)):0;g.quality[p]=quality;
  g.held[p]=valid&&s.aligned&&quality>=80?g.held[p]+dt:0;
  if(g.held[p]+1e-7>=.45){const earned={...seat,locked:true,best:quality};g.seats[p]=stepShape(earned,g.index,'result',quality,true,t,0).state;g.serial++;}
  else if(g.remaining<=0){const attempt={...seat,best:quality};g.seats[p]=stepShape(attempt,g.index,'result',quality,valid,t,0).state;}
 });
 if(g.seats.every(s=>s.judged)){g.phase='result';g.phaseAt=t;g.remaining=g.resultSeconds;}
}
export function shapeGuidance(mine:number[],target:number[]){
 const errors=target.map((a,i)=>Number.isFinite(mine[i])?Math.abs(Math.atan2(Math.sin(mine[i]-a),Math.cos(mine[i]-a)))/D:180);
 const groups=[Math.max(...errors.slice(0,2)),Math.max(...errors.slice(2,4)),Math.max(...errors.slice(4))];
 const matched=groups.map((e,i)=>e<=(i===2?40:35));const weighted=errors.reduce((a,e,i)=>a+e*(i<4?2:1),0)/12;
 const worst=groups.indexOf(Math.max(...groups));
 return {quality:Math.round(Math.max(0,Math.min(100,(50-weighted)*2.5))),groups:matched,aligned:matched.every(Boolean),hint:matched.every(Boolean)?'Hold it…':['Match the arm on the left','Match the arm on the right','Match your legs'][worst]};
}
export const shapeDirections=(angles:number[])=>angles.map(a=>[Math.cos(a),Math.sin(a),0] as [number,number,number]);
