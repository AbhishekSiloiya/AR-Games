import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {installStubs,installPoseFixture} from './racket-camera-fixture.mjs';
const macDriver='/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs';
let chromium,executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
try{({chromium}=await import(process.env.PLAYWRIGHT_MODULE_PATH??'playwright'));}
catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!existsSync(macDriver))throw e;({chromium}=await import(macDriver));executablePath??='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';}
const base=process.env.RACKET_GAMES_URL??'http://127.0.0.1:4190';
const out='output/playwright/lawn-tennis-motion';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream']});
try{
 for(const hand of ['right','left']){
   const page=await browser.newPage({viewport:{width:1280,height:720}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await installStubs(page);
   // Delay the fixture camera permission promise only, so loading is observed before the game starts.
   await page.addInitScript(()=>{
     const native=navigator.mediaDevices.getUserMedia;
     navigator.mediaDevices.getUserMedia=async(...args)=>{await new Promise(r=>setTimeout(r,400));return native(...args);};
   });
   await page.goto(base+'/racket-games/tennis.html');
   await page.getByRole('button',{name:hand==='right'?'Right':'Left',exact:true}).click();
   const footwork=hand==='right'?'assisted':'body-led';
   await page.getByRole('button',{name:hand==='right'?'Assisted':'Body-led',exact:true}).click();
   const start=Date.now();
   await page.getByRole('button',{name:'Play selected match',exact:true}).click();
   await page.getByText('Connecting your camera',{exact:true}).waitFor({timeout:3000});
   await page.screenshot({path:out+'/'+hand+'-01-camera-loading.png'});
   await installPoseFixture(page);
   await page.locator('.lt-hud').waitFor({timeout:20000});
   await page.waitForFunction(()=>!window.__tennis.snapshot().recovering&&!!window.__tennis.snapshot().racketHeads[0]);
   await page.locator('.lt-loading').waitFor({state:'hidden'});
   const readyMs=Date.now()-start;
   assert.equal(await page.evaluate(()=>window.__tennis.snapshot().footwork),footwork);
   // Capture the actual rendered racket/hand on the same held stance, no state writes.
   // Hold each position long enough to get multiple genuine camera fixture frames.
   const settle=async(x,y=0)=>{
     await page.evaluate(({hand,x,y})=>{const h=window.__ttFixture[hand];h.x=x;h.y=y;h.raised=false;window.__ttPushPose();},{hand,x,y});
     await page.waitForTimeout(420);
     return page.evaluate(()=>{const s=window.__tennis.snapshot();return {relativeX:s.avatarMotion.head.x-s.avatarMotion.root.x,gripX:s.avatarMotion.grip.x-s.avatarMotion.root.x,y:s.avatarMotion.head.y,heroX:s.hero.x,heroZ:s.hero.z,phase:s.phase,pose:s.avatarMotion,head:s.racketHeads[0]};});
   };
   const right=await settle(.95,.3);
   await page.screenshot({path:out+'/'+hand+'-02-racket-right.png'});
   const left=await settle(-.95,.3);
   await page.screenshot({path:out+'/'+hand+'-03-racket-left.png'});
   assert.ok(right.relativeX>.35&&left.relativeX<-.35,JSON.stringify({hand,right,left}));
   assert.ok(right.gripX>.025&&left.gripX<-.025,JSON.stringify({hand,right,left}));
   assert.ok(right.relativeX-left.relativeX>1.05,JSON.stringify({hand,right,left}));
   // Moving only a wrist does not produce full court body translation, even during live rally.
   assert.ok(Math.abs(right.heroX-left.heroX)<3.2,JSON.stringify({hand,right,left}));
   const low=await settle(0,-.8);const high=await settle(0,1.1);
   assert.ok(high.y>low.y+.35,'overhead wrist actually raises racket');
   await page.screenshot({path:out+'/'+hand+'-04-overhead.png'});
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({hand,readyMs,crossCourtTravel:Math.round((right.relativeX-left.relativeX)*100)/100,rightGrip:Math.round(right.gripX*100)/100,leftGrip:Math.round(left.gripX*100)/100,overheadY:Math.round(high.y*100)/100}));
   await page.close();
 }
 console.log('PASS real rendered avatar: both handedness settings cross body, grip crosses torso, overhead control, explicit loading and no browser errors (synthetic camera stream).');
}finally{await browser.close();}
