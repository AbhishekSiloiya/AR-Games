export function freezePoint(q:number[]|undefined,aspect:number):{x:number;y:number}|null{
  if(!q||q.length<3||!q.slice(0,3).every(Number.isFinite)||q[2]<.35||!Number.isFinite(aspect)||aspect<=0)return null;
  const unit=Math.min(9,16/aspect);
  return {x:(q[0]-.5)*aspect*unit,y:(.5-q[1])*unit};
}
export function freezeGlove(body:number[][],aspect:number,hand:number):{x:number;y:number;scale:number;angle:number}|null{
  const wrist=freezePoint(body[15+hand],aspect),elbow=freezePoint(body[13+hand],aspect),a=freezePoint(body[11],aspect),b=freezePoint(body[12],aspect);
  if(!wrist||!elbow||!a||!b)return null;
  return {...wrist,scale:Math.max(.22,Math.min(1.4,Math.hypot(a.x-b.x,a.y-b.y)*.72)),angle:Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x)*180/Math.PI-90};
}
export function freezeHat(body:number[][],aspect:number){
  const head=freezePoint(body[0],aspect),a=freezePoint(body[11],aspect),b=freezePoint(body[12],aspect);
  if(!head||!a||!b||body[0][2]<.55)return null;
  const width=Math.hypot(a.x-b.x,a.y-b.y),scale=Math.max(.25,Math.min(1.25,width*.55));
  let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  const l=freezePoint(body[7],aspect),r=freezePoint(body[8],aspect);
  if(l&&r&&Math.hypot(r.x-l.x,r.y-l.y)>width*.15&&Math.abs((l.y+r.y)/2-head.y)<width*.25)angle=Math.atan2(r.y-l.y,r.x-l.x)*180/Math.PI;
  if(angle>90)angle-=180;if(angle< -90)angle+=180;
  return {x:head.x,y:head.y+width*.21,scale,angle:Math.max(-30,Math.min(30,angle))};
}
