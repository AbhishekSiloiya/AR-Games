import assert from 'node:assert/strict';
const rules=await import('./menu-selection.ts').catch(()=>null);
assert.ok(rules,'right-hand menu selection needs a deliberate hold rule');
const {newMenuHold,stepMenuHold,menuHandPoint,menuScrollVelocity,menuScrollRailSize,railRatioFromX,saveMenuSettings,menuSettings}=rules;
const good={x:.2,y:.4,seen:true,t:1000};
assert.equal(menuHandPoint({present:true,hands:[good,{...good,seen:false}]},1100,1000,600),null,'left hand cannot substitute for a hidden right hand');
assert.deepEqual(menuHandPoint({present:true,hands:[{...good,y:1},good]},1100,1000,600),{x:600,y:180},'higher left hand cannot take over');
assert.equal(menuHandPoint({present:true,hands:[good,good]},1500,1000,600),null,'stale hand cannot select');
assert.equal(menuScrollVelocity({x:500,y:450},{top:0,bottom:900},true,true),0,'center screen stays still for card aim');
assert.ok(menuScrollVelocity({x:500,y:20},{top:0,bottom:900},true,true)<=-400,'top edge scrolls smoothly up');
assert.ok(menuScrollVelocity({x:500,y:885},{top:0,bottom:900},true,true)>=400,'bottom edge scrolls smoothly down');
assert.equal(menuScrollVelocity({x:500,y:20},{top:0,bottom:900},false,true),0,'top edge does not fire when already at top');
assert.equal(menuScrollVelocity({x:500,y:885},{top:0,bottom:900},true,false),0,'bottom edge does not fire when already at bottom');
assert.ok(menuScrollRailSize(900)>=48&&menuScrollRailSize(900)<=92,'scroll rail stays proportional');
const a={},b={};let s=newMenuHold<object>();
const frame=(target:object|null,point:{x:number;y:number}|null,ms=50)=>stepMenuHold(s,target,point,ms);
frame(a,{x:100,y:100});for(let i=0;i<29;i++)assert.equal(frame(a,{x:100+(i%2)*4,y:100}).activate,null);
assert.equal(frame(a,{x:100,y:100}).activate,a,'1.5 seconds of steady aim selects');
for(let i=0;i<100;i++)assert.equal(frame(a,{x:101,y:100}).activate,null,'held selection cannot repeat');
for(let i=0;i<100;i++)assert.equal(frame(b,{x:102,y:100}).activate,null,'new screen under a stationary hand cannot chain-select');
frame(b,{x:200,y:100});for(let i=0;i<30;i++)frame(b,{x:200,y:100});assert.equal(s.fired,true,'moving away enables a new choice');
s=newMenuHold();frame(a,{x:0,y:0});for(let i=0;i<20;i++)frame(a,{x:0,y:0});frame(b,{x:0,y:0});assert.equal(s.elapsed,0,'switching option starts over');frame(b,{x:50,y:0});assert.equal(s.elapsed,0,'sweeping across a large card starts over');
for(let i=0;i<20;i++)frame(b,{x:50,y:0});frame(null,null);assert.equal(s.elapsed,0,'lost tracking cancels progress');assert.equal(s.target,null);
frame(a,{x:10,y:10},5000);assert.equal(s.fired,false,'a background-tab frame cannot jump the hold timer');
console.log('PASS right hand only, fresh samples, 1.5-second hold, tremor tolerance, movement/loss cancellation and one-shot release');

// Wide reach maps comfortable arm bounds cleanly to every screen edge & bottom rail.
const leftEdge=menuHandPoint({present:true,hands:[good,{x:-0.66,y:0,seen:true,t:1000}]},1100,1000,600,'wide');
const rightEdge=menuHandPoint({present:true,hands:[good,{x:0.66,y:0,seen:true,t:1000}]},1100,1000,600,'wide');
const bottomEdge=menuHandPoint({present:true,hands:[good,{x:0,y:-0.54,seen:true,t:1000}]},1100,1000,600,'wide');
assert.equal(leftEdge?.x,0,'wide reach hits left edge comfortably');
assert.equal(rightEdge?.x,999,'wide reach hits right edge comfortably');
assert.equal(bottomEdge?.y,599,'wide reach hits bottom grab rail comfortably');

// Rail edge snapping locks cleanly to 0% and 100% when aiming near the ends.
assert.equal(railRatioFromX(10,0,500,0.05),0);
assert.equal(railRatioFromX(490,0,500,0.05),1);
assert.ok(Math.abs(railRatioFromX(250,0,500,0.05)-0.5)<0.001);

// Configurable hover hold time (e.g. 600ms fast setting) triggers cleanly in 12 frames.
const fast=newMenuHold<object>();
stepMenuHold(fast,a,{x:100,y:100},50,600);
for(let i=0;i<11;i++)assert.equal(stepMenuHold(fast,a,{x:100,y:100},50,600).activate,null);
assert.equal(stepMenuHold(fast,a,{x:100,y:100},50,600).activate,a,'600ms hold preset activates on time');
const saved=saveMenuSettings({holdMs:900,reach:'wide'});
assert.equal(saved.holdMs,900);
assert.equal(menuSettings().holdMs,900);
assert.equal(menuSettings().reach,'wide');
console.log('PASS wide edge reach, rail edge snapping, 600ms-1500ms hold presets & saved menu settings');
