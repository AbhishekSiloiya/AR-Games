import assert from 'node:assert/strict';
import { calibrateRacket, findRacket, type RacketFrame } from './racket-vision.ts';
import { freshRacket, racketInput } from './racket-input.ts';
function image(shapes: Array<{ x: number; y: number; rx: number; ry: number; color?: number[]; rectangle?: boolean }>): RacketFrame {
  const width = 320, height = 180, pixels = new Uint8ClampedArray(width * height * 4);
  for (let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const shape=shapes.find(s=>s.rectangle ? Math.abs(x-s.x)<=s.rx && Math.abs(y-s.y)<=s.ry : ((x-s.x)/s.rx)**2+((y-s.y)/s.ry)**2<=1);
    const rgb=shape?.color ?? (shape ? [220,35,50] : [60,72,90]);
    pixels.set([...rgb,255],(y*width+x)*4);
  }
  return { pixels, width, height };
}
const face={ x:160,y:81,rx:15,ry:18 }, wrist={x:.5,y:.59};
const profile=calibrateRacket(image([face]),wrist,.16).profile;
assert.ok(profile, 'colored face calibrates inside target near hand');
const found=findRacket(image([face]),profile.hue,wrist,profile);
assert.ok(found && Math.abs(found.x-.5)<.01);
assert.equal(calibrateRacket(image([{...face,rx:35,ry:30,color:[51,92,103]}]),wrist,.16).profile,null,'muted clothing must not calibrate');
assert.equal(calibrateRacket(image([]),wrist,.16).profile,null,'no-racket background rejected');
assert.equal(calibrateRacket(image([{...face,color:[20,20,20]}]),wrist,.16).profile,null,'black face is explicitly unsupported');
assert.equal(findRacket(image([face]),profile.hue,null,profile),null,'missing selected hand rejects object');
assert.equal(findRacket(image([face]),profile.hue,{x:.05,y:.9},profile),null,'unheld distant object rejected');
assert.equal(findRacket(image([{...face,rectangle:true}]),profile.hue,wrist,profile),null,'rectangular color patch rejected');
assert.equal(findRacket(image([{...face,rx:2}]),profile.hue,wrist,profile),null,'edge-on face rejected');
assert.equal(findRacket(image([{...face,rx:100,ry:65}]),profile.hue,wrist,profile),null,'large shirt/region rejected');
assert.equal(findRacket(image([{...face,x:140,rx:10,ry:13},{...face,x:180,rx:10,ry:13}]),profile.hue,wrist,profile),null,'two plausible faces are ambiguous');
assert.ok(calibrateRacket(image([{...face,color:[25,70,230]}]),wrist,.16).profile,'blue face calibrates without a model or marker');
// Reproduce a laptop view with the blade slightly offset from the oval and the grip below it.
const closeBlade = image([{ x: 152, y: 82, rx: 25, ry: 27, color: [246, 78, 54] }]);
const gripWrist = { x: .395, y: .69 };
assert.ok(calibrateRacket(closeBlade, gripWrist, .27).profile, 'a near-camera face covering the oval can lock with a wrist below the handle');
assert.equal(calibrateRacket(closeBlade, null, .27).issue, 'wrist', 'a visible blade has distinct missing wrist guidance');
assert.equal(calibrateRacket(closeBlade, { x: .1, y: .85 }, .27).issue, 'grip', 'a distant selected wrist has distinct grip guidance');
assert.equal(calibrateRacket(image([{ ...face, rx: 70, ry: 45 }]), wrist, .16).issue, 'shape', 'an oversized patch is still rejected');
const input=racketInput();
const observation={...found!,sequence:1,capturedAt:1000,receivedAt:1010};
assert.ok(freshRacket(observation,1020));
assert.equal(freshRacket({...observation,confidence:.2},1020),false);
assert.equal(freshRacket(observation,1300),false,'stale capture rejected');
assert.equal(freshRacket({...observation,capturedAt:9000},1020),false,'future clock rejected');
assert.equal(input.read(observation,profile,true,1020).hand.vx,0,'first lock never creates a swing');
const moved=input.read({...observation,x:.46,sequence:2,capturedAt:1050,receivedAt:1060},profile,true,1070);
assert.ok(moved.hand.x>0 && moved.hand.vx>0,'camera-left maps once into mirrored screen-right');
const repeated=input.read({...observation,x:.46,sequence:2,capturedAt:1050,receivedAt:1060},profile,true,1075);
assert.equal(repeated.fresh,false);assert.equal(repeated.hand.vx,0,'duplicate cannot sustain a swing');
assert.equal(input.read(null,profile,false,1100).valid,false,'loss has no wrist fallback');
assert.equal(input.read({...observation,x:.65,sequence:3,capturedAt:1150,receivedAt:1160},profile,true,1170).hand.vx,0,'reacquisition rebases velocity');
console.log('PASS racket pixels, calibration, ambiguity, held-object association, freshness, mirroring, dedupe and no phantom reacquisition swing.');
