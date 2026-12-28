// Pure, testable world-space motion geometry. No game rules or rendering side effects.
export type Point3 = { x:number; y:number; z:number };
const add=(a:Point3,b:Point3):Point3=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const sub=(a:Point3,b:Point3):Point3=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const mul=(a:Point3,k:number):Point3=>({x:a.x*k,y:a.y*k,z:a.z*k});
const dot=(a:Point3,b:Point3)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const length=(a:Point3)=>Math.hypot(a.x,a.y,a.z);
const unit=(a:Point3,fallback:Point3={x:0,y:0,z:-1}):Point3=>length(a)>1e-6?mul(a,1/length(a)):fallback;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

/** A camera-relative hand can cross the body on either side; no artificial dominant-side clamp. */
export function liveWristTarget(root:Point3,hx:number,hy:number,forward:number,depth=0):Point3 {
  return { x:root.x+clamp(hx,-1.35,1.35)*0.83,
    y:root.y+1.23+clamp(hy,-1.25,1.35)*0.68,
    z:root.z+forward*(0.42+clamp(depth,-1,1)*0.20) };
}

/** Analytic two-bone IK: preserve both limb lengths and use a stable elbow pole. */
export function solveLimb(origin:Point3,target:Point3,upper:number,lower:number,pole:Point3) {
  const ray=unit(sub(target,origin));
  const max=Math.max(0.001,upper+lower-0.001);
  const min=Math.min(max,Math.abs(upper-lower)+0.001);
  const distance=clamp(length(sub(target,origin)),min,max);
  const end=add(origin,mul(ray,distance));
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  let perp=sub(pole,mul(ray,dot(pole,ray)));
  if(length(perp)<1e-4){const safe=Math.abs(ray.y)<0.9?{x:0,y:1,z:0}:{x:1,y:0,z:0};perp=sub(safe,mul(ray,dot(safe,ray)));}
  const elbow=add(add(origin,mul(ray,along)),mul(unit(perp),height));
  return {elbow,end};
}

/** Racket direction is continuous as the tracked hand crosses centre. */
export function liveRacketAxis(hx:number,hy:number,forward:number):Point3 {
  return unit({x:clamp(hx,-1.35,1.35)*0.95,y:0.44+clamp(hy,-1.25,1.35)*0.82,z:forward*0.35});
}

export type PlanarMotion={x:number;z:number;vx:number;vz:number};
/** Acceleration-limited 2D positioning, no hand-driven lateral translation. */
export function moveAthlete(p:PlanarMotion,x:number,z:number,dt:number,maxSpeed:number,accel=30):PlanarMotion {
  if(dt<=0)return p;
  const dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz);
  const speed=Math.min(maxSpeed,Math.sqrt(2*accel*dist),dist*9);
  const goalX=dist>1e-5?dx/dist*speed:0,goalZ=dist>1e-5?dz/dist*speed:0;
  const dvx=goalX-p.vx,dvz=goalZ-p.vz;
  const f=Math.min(1,accel*dt/Math.max(1e-6,Math.hypot(dvx,dvz)));
  const vx=p.vx+dvx*f,vz=p.vz+dvz*f;
  return {x:p.x+vx*dt,z:p.z+vz*dt,vx,vz};
}
